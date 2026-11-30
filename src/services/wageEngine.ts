import type {
  EmployerReconciliation,
  JobReconciliation,
  LedgerDatabase,
  ReconciliationStatus,
  WageAgreement,
  WorkEvent,
} from '../types/ledger';

export const CALCULATED_BALANCE_LABEL = 'Calculated Recorded Balance (Worker-Reported)';

export const STATUS_DISPLAY_LABELS: Record<ReconciliationStatus, string> = {
  missing_wage_info: 'Missing Wage Information',
  fully_reconciled: 'Fully Reconciled',
  partially_reconciled: 'Partially Reconciled',
  unreconciled_pending: 'Unreconciled — Payment Pending',
  needs_worker_review: 'Needs Worker Review',
};

/**
 * Normalizes a work event duration into equivalent workdays for consistent reporting.
 */
export function normalizeWorkEventToDays(ev: WorkEvent): number {
  if (ev.unit === 'half_days') return Number((ev.duration * 0.5).toFixed(2));
  if (ev.unit === 'hours') return Number((ev.duration / 8).toFixed(2));
  return Number(ev.duration.toFixed(2));
}

/**
 * Resolves the active confirmed wage agreement for a specific job on an event date.
 * STRICT RULE: Never falls back to another job's wage agreement.
 */
export function findActiveAgreementForEvent(
  jobAgreements: WageAgreement[],
  eventDate: string
): WageAgreement | undefined {
  if (jobAgreements.length === 0) return undefined;
  // Agreements sorted newest effective_from first
  const sorted = [...jobAgreements].sort((a, b) => {
    const cmp = b.effective_from.localeCompare(a.effective_from);
    return cmp !== 0 ? cmp : b.created_at.localeCompare(a.created_at);
  });
  const onOrBefore = sorted.find((wa) => wa.effective_from <= eventDate);
  // If worker resolved a missing rate today for an earlier shift on the same job, apply latest confirmed agreement for that job
  return onOrBefore || sorted[0];
}

/**
 * Computes W_i * R_i deterministically for a single confirmed work event and its active job wage agreement.
 */
export function computeWorkEventExpectedWage(ev: WorkEvent, agreement: WageAgreement): number {
  if (agreement.rate_unit === 'per_day') {
    return normalizeWorkEventToDays(ev) * agreement.rate_amount;
  }
  if (agreement.rate_unit === 'per_hour') {
    const hours = ev.unit === 'hours' ? ev.duration : normalizeWorkEventToDays(ev) * 8;
    return hours * agreement.rate_amount;
  }
  if (agreement.rate_unit === 'per_unit') {
    return ev.duration * agreement.rate_amount;
  }
  if (agreement.rate_unit === 'per_month') {
    return (normalizeWorkEventToDays(ev) / 26) * agreement.rate_amount;
  }
  // Fixed rate is handled at job level
  return 0;
}

/**
 * Deterministic 5-state Reconciliation Status Classifier:
 * - If E === 0 and workdays > 0 -> "Missing Wage Information"
 * - If B < 0 -> "Needs Worker Review (Overpayment / Missing Workdays)"
 * - If E > 0 and B === 0 -> "Fully Reconciled"
 * - If E > 0 and B > 0 and (P + A) > 0 -> "Partially Reconciled"
 * - If E > 0 and (P + A) === 0 -> "Unreconciled — Payment Pending"
 */
export function classifyReconciliationStatus(params: {
  expectedWage: number;
  workdays: number;
  payments: number;
  advances: number;
  balance: number;
}): ReconciliationStatus {
  const { expectedWage: E, workdays, payments: P, advances: A, balance: B } = params;

  if (E === 0 && workdays > 0) {
    return 'missing_wage_info';
  }
  if (B < 0) {
    return 'needs_worker_review';
  }
  if (E > 0 && B === 0) {
    return 'fully_reconciled';
  }
  if (E > 0 && B > 0 && P + A > 0) {
    return 'partially_reconciled';
  }
  if (E > 0 && P + A === 0) {
    return 'unreconciled_pending';
  }
  // Zero workdays & zero expected wage & non-negative balance
  return 'unreconciled_pending';
}

/**
 * Strict deterministic financial math engine for all jobs and employers.
 * Only `confirmed`, non-superseded entries participate in E, P, A, D, and B = E - P - A - D.
 * Advances (A) are tracked strictly separately from Payments (P) so they are never subtracted twice.
 */
export function computeDeterministicWages(db: LedgerDatabase): {
  jobs: JobReconciliation[];
  employers: EmployerReconciliation[];
  totals: {
    totalWorkdays: number;
    activeJobsCount: number;
    completedJobsCount: number;
    totalJobsCount: number;
    totalExpectedWage: number;
    totalPayments: number;
    totalAdvances: number;
    totalDeductions: number;
    calculatedRecordedBalance: number;
    hasMissingWageInfo: boolean;
  };
} {
  const validJobIds = new Set(db.jobs.map((j) => j.id));
  const jobRecs: JobReconciliation[] = [];

  for (const job of db.jobs) {
    const employer = db.employers.find((e) => e.id === job.employer_id);
    if (!employer) continue;
    const worksite = db.worksites.find((w) => w.id === job.worksite_id);

    // Strictly confirmed, non-superseded wage agreements with positive rate linked to THIS job only
    const confirmedAgreements = db.wage_agreements
      .filter(
        (wa) =>
          wa.job_id === job.id &&
          wa.status === 'confirmed' &&
          !wa.superseded_by_id &&
          wa.rate_amount > 0
      )
      .sort((a, b) => {
        const cmp = b.effective_from.localeCompare(a.effective_from);
        return cmp !== 0 ? cmp : b.created_at.localeCompare(a.created_at);
      });
    const activeAgreement = confirmedAgreements[0];

    // Active (non-superseded) work events linked to THIS job
    const jobWorkEvents = db.work_events.filter(
      (we) => we.job_id === job.id && we.status !== 'corrected' && !we.superseded_by_id
    );
    const confirmedWorkEvents = jobWorkEvents.filter((we) => we.status === 'confirmed');
    const unconfirmedWorkEvents = jobWorkEvents.filter(
      (we) => we.status === 'awaiting_confirmation'
    );

    const confirmedWorkdays = Number(
      confirmedWorkEvents.reduce((sum, ev) => sum + normalizeWorkEventToDays(ev), 0).toFixed(2)
    );
    const unconfirmedWorkdays = Number(
      unconfirmedWorkEvents.reduce((sum, ev) => sum + normalizeWorkEventToDays(ev), 0).toFixed(2)
    );

    // E = sum(W_i * R_i) for confirmed work events using active confirmed agreement
    let E = 0;
    if (confirmedAgreements.length > 0 && confirmedWorkEvents.length > 0) {
      if (activeAgreement?.rate_unit === 'fixed') {
        E = Math.round(activeAgreement.rate_amount);
      } else {
        const rawSum = confirmedWorkEvents.reduce((sum, ev) => {
          const ag = findActiveAgreementForEvent(confirmedAgreements, ev.event_date);
          if (!ag) return sum;
          return sum + computeWorkEventExpectedWage(ev, ag);
        }, 0);
        E = Math.round(rawSum);
      }
    }

    // P = sum of confirmed payments linked to this job (never includes advances)
    const confirmedPayments = db.payments.filter(
      (p) => p.job_id === job.id && p.status === 'confirmed' && !p.superseded_by_id
    );
    const pendingPayments = db.payments.filter(
      (p) => p.job_id === job.id && p.status === 'awaiting_confirmation'
    );
    const P = Math.round(confirmedPayments.reduce((sum, p) => sum + p.amount, 0));

    // A = sum of confirmed advances linked to this job (tracked separately from P)
    const confirmedAdvances = db.advances.filter(
      (a) => a.job_id === job.id && a.status === 'confirmed' && !a.superseded_by_id
    );
    const A = Math.round(confirmedAdvances.reduce((sum, a) => sum + a.amount, 0));

    // D = sum of confirmed deductions linked to this job
    const confirmedDeductions = db.deductions.filter(
      (d) => d.job_id === job.id && d.status === 'confirmed' && !d.superseded_by_id
    );
    const D = Math.round(confirmedDeductions.reduce((sum, d) => sum + d.amount, 0));
    const disputedDeductionItems = confirmedDeductions.filter((d) => d.disputed);
    const disputedDeductions = Math.round(
      disputedDeductionItems.reduce((sum, d) => sum + d.amount, 0)
    );

    // B = E - P - A - D
    const B = E - P - A - D;

    const jobPromises = db.promises.filter(
      (pr) => pr.job_id === job.id && !pr.fulfilled && pr.status === 'confirmed'
    );
    const unfulfilledPromises = Math.round(
      jobPromises.reduce((sum, pr) => sum + pr.promised_amount, 0)
    );

    const hasMissingWageRate = E === 0 && confirmedWorkdays > 0;
    const hasUnconfirmedItems = unconfirmedWorkEvents.length > 0 || pendingPayments.length > 0;
    const hasDisputedDeduction = disputedDeductionItems.length > 0;

    const status = classifyReconciliationStatus({
      expectedWage: E,
      workdays: confirmedWorkdays,
      payments: P,
      advances: A,
      balance: B,
    });

    jobRecs.push({
      job,
      employer,
      worksite,
      activeAgreement,
      confirmedWorkdays,
      unconfirmedWorkdays,
      expectedWage: E,
      totalPayments: P,
      totalAdvances: A,
      totalDeductions: D,
      disputedDeductions,
      calculatedRecordedBalance: B,
      unfulfilledPromises,
      status,
      statusLabel: STATUS_DISPLAY_LABELS[status],
      hasMissingWageRate,
      hasUnconfirmedItems,
      hasDisputedDeduction,
    });
  }

  // Employer-level deterministic rollups (including separate tracking of unlinked P/A)
  const employerRecs: EmployerReconciliation[] = db.employers.map((employer) => {
    const jobs = jobRecs.filter((jr) => jr.employer.id === employer.id);
    const totalWorkdays = Number(
      jobs.reduce((sum, j) => sum + j.confirmedWorkdays, 0).toFixed(2)
    );
    const totalExpectedWage = jobs.reduce((sum, j) => sum + j.expectedWage, 0);

    const unlinkedPayments = Math.round(
      db.payments
        .filter(
          (p) =>
            p.employer_id === employer.id &&
            p.status === 'confirmed' &&
            !p.superseded_by_id &&
            (!p.job_id || !validJobIds.has(p.job_id))
        )
        .reduce((s, p) => s + p.amount, 0)
    );

    const unlinkedAdvances = Math.round(
      db.advances
        .filter(
          (a) =>
            a.employer_id === employer.id &&
            a.status === 'confirmed' &&
            !a.superseded_by_id &&
            (!a.job_id || !validJobIds.has(a.job_id))
        )
        .reduce((s, a) => s + a.amount, 0)
    );

    const unlinkedDeductions = Math.round(
      db.deductions
        .filter(
          (d) =>
            d.employer_id === employer.id &&
            d.status === 'confirmed' &&
            !d.superseded_by_id &&
            (!d.job_id || !validJobIds.has(d.job_id))
        )
        .reduce((s, d) => s + d.amount, 0)
    );

    const totalPayments = jobs.reduce((sum, j) => sum + j.totalPayments, 0) + unlinkedPayments;
    const totalAdvances = jobs.reduce((sum, j) => sum + j.totalAdvances, 0) + unlinkedAdvances;
    const totalDeductions = jobs.reduce((sum, j) => sum + j.totalDeductions, 0) + unlinkedDeductions;
    const calculatedRecordedBalance =
      totalExpectedWage - totalPayments - totalAdvances - totalDeductions;

    const hasIncompleteWageInfo = jobs.some((j) => j.hasMissingWageRate);

    let status: ReconciliationStatus;
    if (hasIncompleteWageInfo) {
      status = 'missing_wage_info';
    } else {
      status = classifyReconciliationStatus({
        expectedWage: totalExpectedWage,
        workdays: totalWorkdays,
        payments: totalPayments,
        advances: totalAdvances,
        balance: calculatedRecordedBalance,
      });
    }

    return {
      employer,
      jobs,
      totalWorkdays,
      totalExpectedWage,
      hasIncompleteWageInfo,
      totalPayments,
      totalAdvances,
      totalDeductions,
      unlinkedPayments,
      unlinkedAdvances,
      calculatedRecordedBalance,
      status,
      statusLabel: STATUS_DISPLAY_LABELS[status],
    };
  });

  const totalWorkdays = Number(
    jobRecs.reduce((sum, j) => sum + j.confirmedWorkdays, 0).toFixed(2)
  );
  const totalExpectedWage = employerRecs.reduce((sum, e) => sum + e.totalExpectedWage, 0);
  const totalPayments = employerRecs.reduce((sum, e) => sum + e.totalPayments, 0);
  const totalAdvances = employerRecs.reduce((sum, e) => sum + e.totalAdvances, 0);
  const totalDeductions = employerRecs.reduce((sum, e) => sum + e.totalDeductions, 0);
  const calculatedRecordedBalance =
    totalExpectedWage - totalPayments - totalAdvances - totalDeductions;

  return {
    jobs: jobRecs,
    employers: employerRecs,
    totals: {
      totalWorkdays,
      activeJobsCount: db.jobs.filter((j) => j.status === 'active').length,
      completedJobsCount: db.jobs.filter((j) => j.status === 'completed').length,
      totalJobsCount: db.jobs.length,
      totalExpectedWage,
      totalPayments,
      totalAdvances,
      totalDeductions,
      calculatedRecordedBalance,
      hasMissingWageInfo: jobRecs.some((j) => j.hasMissingWageRate),
    },
  };
}
