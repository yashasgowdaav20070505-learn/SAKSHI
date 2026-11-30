import type {
  JobReconciliation,
  LedgerDatabase,
  MissingLinkAlert,
} from '../types/ledger';
import { formatINR } from '../i18n/translations';

const REFERENCE_DATE = '2026-11-28';
const OVERDUE_BALANCE_DAYS_THRESHOLD = 14;

function daysBetweenISO(dateA: string, dateB: string): number {
  const tA = Date.parse(`${dateA.slice(0, 10)}T00:00:00Z`);
  const tB = Date.parse(`${dateB.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(tA) || Number.isNaN(tB)) return Number.POSITIVE_INFINITY;
  return Math.abs(tA - tB) / 86400000;
}

/**
 * Signed integer days elapsed from earlierDate to referenceDate (0 if same day or future).
 */
export function daysElapsedSince(earlierDate: string, referenceDate: string = REFERENCE_DATE): number {
  const tPast = Date.parse(`${earlierDate.slice(0, 10)}T00:00:00Z`);
  const tRef = Date.parse(`${referenceDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(tPast) || Number.isNaN(tRef)) return 0;
  return Math.max(0, Math.floor((tRef - tPast) / 86400000));
}

function makePairKey(table: string, idA: string, idB: string): string {
  const [first, second] = [idA, idB].sort();
  return `${table}:${first}:${second}`;
}

/**
 * Proactive Alert & Missing-Link Detection Engine (strictly scans confirmed, non-superseded records):
 * 1. Proactive Overdue Payment Alerts:
 *    - Any confirmed unfulfilled payment promise whose expected_date has passed without a matching confirmed payment (with exact amount & days elapsed)
 *    - Any job with a confirmed unpaid balance (B > 0, E > 0) older than 14 days (with exact overdue amount & days elapsed)
 * 2. Missing Wage Agreement: Confirmed work events with no linked confirmed wage_agreement (never auto-infers rates from another job)
 * 3. Agreement With 0 Workdays: Confirmed wage agreements with 0 recorded confirmed workdays
 * 4. Unlinked Payments/Advances: Confirmed payments or advances not linked to any existing job
 * 5. Duplicate Detection: Potential duplicate confirmed entries (same employer, same amount/duration, date within 24 hours) across work_events, payments, advances, and deductions
 */
export function detectMissingLinks(
  db: LedgerDatabase,
  jobRecs: JobReconciliation[],
  referenceDate: string = REFERENCE_DATE
): MissingLinkAlert[] {
  const alerts: MissingLinkAlert[] = [];
  const validJobIds = new Set(db.jobs.map((j) => j.id));
  const dismissedPairs = new Set(db.dismissed_duplicate_pairs || []);

  const getEmployerName = (empId: string) =>
    db.employers.find((e) => e.id === empId)?.name || 'Employer';
  const getJobTitle = (jobId?: string) =>
    jobId ? db.jobs.find((j) => j.id === jobId)?.title : undefined;

  // PROACTIVE ALERT 1A: Confirmed unfulfilled payment promises missing expected_date OR past expected_date without matching payment
  for (const prom of db.promises) {
    if (prom.status !== 'confirmed' || prom.fulfilled) continue;
    const expectedDate = prom.expected_date ?? prom.due_date ?? null;

    // Check if confirmed payment(s) strictly after the promise (later date, or same day with later timestamp) cover promised_amount
    const matchingPaymentTotal = db.payments
      .filter((p) => {
        if (p.status !== 'confirmed' || p.superseded_by_id) return false;
        if (p.employer_id !== prom.employer_id) return false;
        if (prom.job_id && p.job_id !== prom.job_id) return false;
        if (p.payment_date > prom.promised_date) return true;
        if (p.payment_date === prom.promised_date && p.created_at > prom.created_at) return true;
        return false;
      })
      .reduce((sum, p) => sum + p.amount, 0);
    if (matchingPaymentTotal >= prom.promised_amount) continue;

    const missingDate = !expectedDate;
    const daysOverdue = expectedDate ? daysElapsedSince(expectedDate, referenceDate) : 0;
    const isOverdue = !!expectedDate && daysOverdue > 0;

    if (missingDate || isOverdue) {
      alerts.push({
        id: `ml_rule4_${prom.id}`,
        type: 'promise_missing_or_overdue',
        severity: isOverdue ? 'high' : 'medium',
        employer_id: prom.employer_id,
        employer_name: getEmployerName(prom.employer_id),
        job_id: prom.job_id,
        job_title: getJobTitle(prom.job_id) || 'General Work',
        amount: prom.promised_amount,
        expected_date: expectedDate,
        is_overdue: isOverdue,
        days_overdue: isOverdue ? daysOverdue : undefined,
        record_id: prom.id,
        record_date: prom.promised_date,
        target_table: 'promises',
      });
    }
  }

  // PROACTIVE ALERT 1B: Any job with a confirmed unpaid balance (B > 0) older than 14 days
  for (const jr of jobRecs) {
    if (jr.hasMissingWageRate || jr.expectedWage <= 0 || jr.calculatedRecordedBalance <= 0) {
      continue;
    }

    const jobWorkDates = db.work_events
      .filter((w) => w.job_id === jr.job.id && w.status === 'confirmed' && !w.superseded_by_id)
      .map((w) => w.event_date)
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));

    const anchorDate = jobWorkDates[0] || jr.job.end_date || jr.job.start_date;
    if (!anchorDate) continue;

    const elapsedDays = daysElapsedSince(anchorDate, referenceDate);
    if (elapsedDays > OVERDUE_BALANCE_DAYS_THRESHOLD) {
      alerts.push({
        id: `ml_overdue_job_${jr.job.id}`,
        type: 'overdue_unpaid_balance',
        severity: 'high',
        employer_id: jr.employer.id,
        employer_name: jr.employer.name,
        job_id: jr.job.id,
        job_title: jr.job.title,
        amount: jr.calculatedRecordedBalance,
        last_activity_date: anchorDate,
        is_overdue: true,
        days_overdue: elapsedDays,
        target_table: 'payments',
      });
    }
  }

  // RULE 2: Confirmed work events with no linked confirmed wage_agreement (never auto-infers rates from another job)
  for (const jr of jobRecs) {
    if (jr.confirmedWorkdays > 0 && !jr.activeAgreement) {
      alerts.push({
        id: `ml_rule1_${jr.job.id}`,
        type: 'work_without_wage_agreement',
        severity: 'high',
        employer_id: jr.employer.id,
        employer_name: jr.employer.name,
        job_id: jr.job.id,
        job_title: jr.job.title,
        workdays_count: jr.confirmedWorkdays,
        target_table: 'wage_agreements',
      });
    }
  }

  // RULE 3: Confirmed payments or advances not linked to any existing job
  for (const pay of db.payments) {
    if (pay.status !== 'confirmed' || pay.superseded_by_id) continue;
    if (!pay.job_id || !validJobIds.has(pay.job_id)) {
      alerts.push({
        id: `ml_rule3_pay_${pay.id}`,
        type: 'unlinked_payment_or_advance',
        severity: 'high',
        employer_id: pay.employer_id,
        employer_name: getEmployerName(pay.employer_id),
        amount: pay.amount,
        record_id: pay.id,
        record_date: pay.payment_date,
        record_summary: `Payment ${formatINR(pay.amount)} (${pay.method.toUpperCase()}) on ${pay.payment_date}`,
        target_table: 'payments',
      });
    }
  }

  for (const adv of db.advances) {
    if (adv.status !== 'confirmed' || adv.superseded_by_id) continue;
    if (!adv.job_id || !validJobIds.has(adv.job_id)) {
      alerts.push({
        id: `ml_rule3_adv_${adv.id}`,
        type: 'unlinked_payment_or_advance',
        severity: 'high',
        employer_id: adv.employer_id,
        employer_name: getEmployerName(adv.employer_id),
        amount: adv.amount,
        record_id: adv.id,
        record_date: adv.advance_date,
        record_summary: `Advance ${formatINR(adv.amount)} on ${adv.advance_date}`,
        target_table: 'advances',
      });
    }
  }

  // RULE 4: Confirmed wage agreements with 0 recorded confirmed workdays
  const seenZeroDayJobs = new Set<string>();
  for (const wa of db.wage_agreements) {
    if (wa.status !== 'confirmed' || wa.superseded_by_id || wa.rate_amount <= 0) continue;
    if (seenZeroDayJobs.has(wa.job_id)) continue;

    const jobRec = jobRecs.find((jr) => jr.job.id === wa.job_id);
    const workdays = jobRec?.confirmedWorkdays ?? 0;
    if (workdays === 0) {
      seenZeroDayJobs.add(wa.job_id);
      alerts.push({
        id: `ml_rule2_${wa.id}`,
        type: 'agreement_without_workdays',
        severity: 'medium',
        employer_id: wa.employer_id,
        employer_name: getEmployerName(wa.employer_id),
        job_id: wa.job_id,
        job_title: getJobTitle(wa.job_id) || 'Job',
        rate_amount: wa.rate_amount,
        rate_unit: wa.rate_unit,
        record_id: wa.id,
        target_table: 'work_events',
      });
    }
  }

  // RULE 5: Potential duplicate confirmed events (same employer, same amount/duration, date within 24 hours)
  // 5A. Work events
  const confirmedWork = db.work_events.filter(
    (w) => w.status === 'confirmed' && !w.superseded_by_id
  );
  for (let i = 0; i < confirmedWork.length; i++) {
    for (let j = i + 1; j < confirmedWork.length; j++) {
      const a = confirmedWork[i];
      const b = confirmedWork[j];
      if (
        a.employer_id === b.employer_id &&
        a.duration === b.duration &&
        a.unit === b.unit &&
        daysBetweenISO(a.event_date, b.event_date) <= 1
      ) {
        const pairKey = makePairKey('work_events', a.id, b.id);
        if (dismissedPairs.has(pairKey)) continue;
        alerts.push({
          id: `ml_rule5_${pairKey}`,
          type: 'potential_duplicate',
          severity: 'medium',
          employer_id: a.employer_id,
          employer_name: getEmployerName(a.employer_id),
          job_id: a.job_id,
          job_title: getJobTitle(a.job_id) || 'Work Event',
          workdays_count: a.duration,
          record_id: a.id,
          secondary_record_id: b.id,
          duplicate_pair_key: pairKey,
          record_date: a.event_date,
          secondary_record_date: b.event_date,
          record_summary: `${a.duration} ${a.unit} on ${a.event_date}${a.notes ? ` — ${a.notes}` : ''}`,
          secondary_record_summary: `${b.duration} ${b.unit} on ${b.event_date}${b.notes ? ` — ${b.notes}` : ''}`,
          target_table: 'work_events',
        });
      }
    }
  }

  // 5B. Payments
  const confirmedPayments = db.payments.filter(
    (p) => p.status === 'confirmed' && !p.superseded_by_id
  );
  for (let i = 0; i < confirmedPayments.length; i++) {
    for (let j = i + 1; j < confirmedPayments.length; j++) {
      const a = confirmedPayments[i];
      const b = confirmedPayments[j];
      if (
        a.employer_id === b.employer_id &&
        a.amount === b.amount &&
        daysBetweenISO(a.payment_date, b.payment_date) <= 1
      ) {
        const pairKey = makePairKey('payments', a.id, b.id);
        if (dismissedPairs.has(pairKey)) continue;
        alerts.push({
          id: `ml_rule5_${pairKey}`,
          type: 'potential_duplicate',
          severity: 'medium',
          employer_id: a.employer_id,
          employer_name: getEmployerName(a.employer_id),
          job_id: a.job_id,
          job_title: getJobTitle(a.job_id) || 'Payment',
          amount: a.amount,
          record_id: a.id,
          secondary_record_id: b.id,
          duplicate_pair_key: pairKey,
          record_date: a.payment_date,
          secondary_record_date: b.payment_date,
          record_summary: `Payment ${formatINR(a.amount)} (${a.method.toUpperCase()}) on ${a.payment_date}`,
          secondary_record_summary: `Payment ${formatINR(b.amount)} (${b.method.toUpperCase()}) on ${b.payment_date}`,
          target_table: 'payments',
        });
      }
    }
  }

  // 5C. Advances
  const confirmedAdvances = db.advances.filter(
    (a) => a.status === 'confirmed' && !a.superseded_by_id
  );
  for (let i = 0; i < confirmedAdvances.length; i++) {
    for (let j = i + 1; j < confirmedAdvances.length; j++) {
      const a = confirmedAdvances[i];
      const b = confirmedAdvances[j];
      if (
        a.employer_id === b.employer_id &&
        a.amount === b.amount &&
        daysBetweenISO(a.advance_date, b.advance_date) <= 1
      ) {
        const pairKey = makePairKey('advances', a.id, b.id);
        if (dismissedPairs.has(pairKey)) continue;
        alerts.push({
          id: `ml_rule5_${pairKey}`,
          type: 'potential_duplicate',
          severity: 'medium',
          employer_id: a.employer_id,
          employer_name: getEmployerName(a.employer_id),
          job_id: a.job_id,
          job_title: getJobTitle(a.job_id) || 'Advance',
          amount: a.amount,
          record_id: a.id,
          secondary_record_id: b.id,
          duplicate_pair_key: pairKey,
          record_date: a.advance_date,
          secondary_record_date: b.advance_date,
          record_summary: `Advance ${formatINR(a.amount)} on ${a.advance_date}`,
          secondary_record_summary: `Advance ${formatINR(b.amount)} on ${b.advance_date}`,
          target_table: 'advances',
        });
      }
    }
  }

  // 5D. Deductions
  const confirmedDeductions = db.deductions.filter(
    (d) => d.status === 'confirmed' && !d.superseded_by_id
  );
  for (let i = 0; i < confirmedDeductions.length; i++) {
    for (let j = i + 1; j < confirmedDeductions.length; j++) {
      const a = confirmedDeductions[i];
      const b = confirmedDeductions[j];
      if (
        a.employer_id === b.employer_id &&
        a.amount === b.amount &&
        daysBetweenISO(a.deduction_date, b.deduction_date) <= 1
      ) {
        const pairKey = makePairKey('deductions', a.id, b.id);
        if (dismissedPairs.has(pairKey)) continue;
        alerts.push({
          id: `ml_rule5_${pairKey}`,
          type: 'potential_duplicate',
          severity: 'medium',
          employer_id: a.employer_id,
          employer_name: getEmployerName(a.employer_id),
          job_id: a.job_id,
          job_title: getJobTitle(a.job_id) || 'Deduction',
          amount: a.amount,
          record_id: a.id,
          secondary_record_id: b.id,
          duplicate_pair_key: pairKey,
          record_date: a.deduction_date,
          secondary_record_date: b.deduction_date,
          record_summary: `Deduction ${formatINR(a.amount)} on ${a.deduction_date}${a.reason ? ` — ${a.reason}` : ''}`,
          secondary_record_summary: `Deduction ${formatINR(b.amount)} on ${b.deduction_date}${b.reason ? ` — ${b.reason}` : ''}`,
          target_table: 'deductions',
        });
      }
    }
  }

  // Sort by operational urgency: Overdue payment alerts first, then high-severity missing links, then medium
  const priorityScore = (a: MissingLinkAlert): number => {
    if (a.type === 'overdue_unpaid_balance') return 0;
    if (a.type === 'promise_missing_or_overdue' && a.is_overdue) return 1;
    if (a.type === 'work_without_wage_agreement') return 2;
    if (a.type === 'unlinked_payment_or_advance') return 3;
    if (a.type === 'potential_duplicate') return 4;
    if (a.type === 'promise_missing_or_overdue') return 5;
    return 6;
  };

  return alerts.sort((a, b) => {
    const pDiff = priorityScore(a) - priorityScore(b);
    if (pDiff !== 0) return pDiff;
    return (b.days_overdue ?? 0) - (a.days_overdue ?? 0);
  });
}
