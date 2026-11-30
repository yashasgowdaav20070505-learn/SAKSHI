import type { GlobalReconciliation, LedgerDatabase } from '../types/ledger';
import { computeDeterministicWages } from './wageEngine';
import { detectMissingLinks } from './missingLinks';

/**
 * Unified reconciliation facade composing the strict Deterministic Wage Intelligence Engine
 * (src/services/wageEngine.ts) and Missing-Link Detection Engine (src/services/missingLinks.ts).
 */
export function computeReconciliation(db: LedgerDatabase): GlobalReconciliation {
  const { jobs, employers, totals } = computeDeterministicWages(db);
  const missingLinks = detectMissingLinks(db, jobs);

  return {
    totalWorkdays: totals.totalWorkdays,
    activeJobsCount: totals.activeJobsCount,
    completedJobsCount: totals.completedJobsCount,
    totalJobsCount: totals.totalJobsCount,
    totalPayments: totals.totalPayments,
    totalAdvances: totals.totalAdvances,
    totalDeductions: totals.totalDeductions,
    totalExpectedWage: totals.totalExpectedWage,
    calculatedRecordedBalance: totals.calculatedRecordedBalance,
    hasMissingWageInfo: totals.hasMissingWageInfo,
    employers,
    jobs,
    missingLinks,
  };
}

/**
 * Builds a complete, read-only JSON snapshot of strictly CONFIRMED records
 * (employers, jobs, work events, payments, advances, deductions, promises,
 * and deterministic wage summaries) for Grounded Conversational Memory Retrieval.
 */
export function buildAssistantLedgerSnapshot(
  db: LedgerDatabase,
  rec: GlobalReconciliation
): Record<string, unknown> {
  const profile = db.profiles[0];
  const employerNameById = new Map(db.employers.map((e) => [e.id, e.name]));
  const worksiteNameById = new Map(db.worksites.map((w) => [w.id, w.name]));
  const jobTitleById = new Map(db.jobs.map((j) => [j.id, j.title]));

  const confirmedWorkEvents = db.work_events
    .filter((we) => we.status === 'confirmed' && !we.superseded_by_id)
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .map((we) => ({
      date: we.event_date,
      employer: employerNameById.get(we.employer_id) || 'Unknown Employer',
      job: jobTitleById.get(we.job_id) || 'Unlinked Job',
      worksite: we.worksite_id ? worksiteNameById.get(we.worksite_id) || '' : '',
      duration: we.duration,
      unit: we.unit,
      notes: we.notes || '',
    }));

  const confirmedPayments = db.payments
    .filter((p) => p.status === 'confirmed' && !p.superseded_by_id)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date))
    .map((p) => ({
      date: p.payment_date,
      employer: employerNameById.get(p.employer_id) || 'Unknown Employer',
      job: p.job_id ? jobTitleById.get(p.job_id) || 'Unlinked Job' : 'Unlinked Job',
      amount_inr: p.amount,
      method: p.method,
      notes: p.notes || '',
    }));

  const confirmedAdvances = db.advances
    .filter((a) => a.status === 'confirmed' && !a.superseded_by_id)
    .sort((a, b) => b.advance_date.localeCompare(a.advance_date))
    .map((a) => ({
      date: a.advance_date,
      employer: employerNameById.get(a.employer_id) || 'Unknown Employer',
      job: a.job_id ? jobTitleById.get(a.job_id) || 'Unlinked Job' : 'Unlinked Job',
      amount_inr: a.amount,
      notes: a.notes || '',
    }));

  const confirmedDeductions = db.deductions
    .filter((d) => d.status === 'confirmed' && !d.superseded_by_id)
    .sort((a, b) => b.deduction_date.localeCompare(a.deduction_date))
    .map((d) => ({
      date: d.deduction_date,
      employer: employerNameById.get(d.employer_id) || 'Unknown Employer',
      job: jobTitleById.get(d.job_id) || 'Unlinked Job',
      amount_inr: d.amount,
      reason: d.reason,
      disputed: d.disputed,
      notes: d.notes || '',
    }));

  const confirmedPromises = db.promises
    .filter((pr) => pr.status === 'confirmed')
    .sort((a, b) => b.promised_date.localeCompare(a.promised_date))
    .map((pr) => ({
      promised_date: pr.promised_date,
      expected_date: pr.expected_date ?? pr.due_date ?? null,
      employer: employerNameById.get(pr.employer_id) || 'Unknown Employer',
      job: pr.job_id ? jobTitleById.get(pr.job_id) || 'General Work' : 'General Work',
      promised_amount_inr: pr.promised_amount,
      fulfilled: pr.fulfilled,
      notes: pr.notes || '',
    }));

  const confirmedWageAgreements = db.wage_agreements
    .filter((wa) => wa.status === 'confirmed')
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
    .map((wa) => ({
      employer: employerNameById.get(wa.employer_id) || 'Unknown Employer',
      job: jobTitleById.get(wa.job_id) || 'Job',
      rate_amount_inr: wa.rate_amount,
      rate_unit: wa.rate_unit,
      effective_from: wa.effective_from,
      notes: wa.notes || '',
    }));

  return {
    confirmed_records_only: true,
    reference_current_date: '2026-11-28',
    formula: 'B = E - P - A - D (Advances A tracked strictly separate from Payments P)',
    profile: {
      display_name: profile?.display_name || 'Worker',
      primary_trade: profile?.primary_trade || '',
      preferred_language: profile?.preferred_language || 'en',
      home_location: profile?.home_location || '',
      phone: profile?.phone || '',
      email: profile?.email || '',
      emergency_contact_name: profile?.emergency_contact_name || '',
      emergency_contact_phone: profile?.emergency_contact_phone || '',
      preferred_currency: profile?.preferred_currency || 'INR',
    },
    worker: {
      name: profile?.display_name || 'Worker',
      trade: profile?.primary_trade || '',
    },
    employers: db.employers.map((emp) => ({
      name: emp.name,
      category: emp.category || '',
      phone: emp.phone || '',
      worksites: db.worksites
        .filter((w) => w.employer_id === emp.id)
        .map((w) => ({ name: w.name, location: w.location || '' })),
    })),
    jobs: rec.jobs.map((jr) => ({
      title: jr.job.title,
      employer: jr.employer.name,
      worksite: jr.worksite?.name || '',
      job_status: jr.job.status,
      start_date: jr.job.start_date,
      end_date: jr.job.end_date || null,
      agreed_wage_rate: jr.activeAgreement
        ? `₹${jr.activeAgreement.rate_amount} (${jr.activeAgreement.rate_unit})`
        : 'MISSING WAGE INFORMATION',
    })),
    confirmed_wage_agreements: confirmedWageAgreements,
    confirmed_work_events: confirmedWorkEvents,
    confirmed_payments: confirmedPayments,
    confirmed_advances: confirmedAdvances,
    confirmed_deductions: confirmedDeductions,
    confirmed_promises: confirmedPromises,
    deterministic_wage_summaries: {
      global_totals_inr: {
        total_confirmed_workdays: rec.totalWorkdays,
        active_jobs: rec.activeJobsCount,
        completed_jobs: rec.completedJobsCount,
        recorded_expected_wages_E_inr: rec.totalExpectedWage,
        recorded_payments_P_inr: rec.totalPayments,
        recorded_advances_A_inr: rec.totalAdvances,
        recorded_deductions_D_inr: rec.totalDeductions,
        calculated_recorded_balance_B_worker_reported_inr: rec.calculatedRecordedBalance,
        has_jobs_missing_wage_rate: rec.hasMissingWageInfo,
      },
      by_employer: rec.employers.map((er) => ({
        employer: er.employer.name,
        reconciliation_status: er.statusLabel,
        total_workdays: er.totalWorkdays,
        expected_wage_E_inr: er.totalExpectedWage,
        payments_P_inr: er.totalPayments,
        advances_A_inr: er.totalAdvances,
        deductions_D_inr: er.totalDeductions,
        unlinked_payments_inr: er.unlinkedPayments,
        unlinked_advances_inr: er.unlinkedAdvances,
        calculated_recorded_balance_B_inr: er.calculatedRecordedBalance,
        has_missing_wage_rate: er.hasIncompleteWageInfo,
      })),
      by_job: rec.jobs.map((jr) => ({
        employer: jr.employer.name,
        job: jr.job.title,
        worksite: jr.worksite?.name || '',
        reconciliation_status: jr.statusLabel,
        confirmed_workdays: jr.confirmedWorkdays,
        wage_rate: jr.activeAgreement
          ? `₹${jr.activeAgreement.rate_amount} (${jr.activeAgreement.rate_unit})`
          : 'MISSING WAGE INFORMATION',
        expected_wage_E_inr: jr.expectedWage,
        payments_P_inr: jr.totalPayments,
        advances_A_inr: jr.totalAdvances,
        deductions_D_inr: jr.totalDeductions,
        disputed_deductions_inr: jr.disputedDeductions,
        calculated_recorded_balance_B_inr: jr.calculatedRecordedBalance,
        unfulfilled_promises_inr: jr.unfulfilledPromises,
      })),
    },
    recent_corrections: db.corrections.slice(0, 8).map((c) => ({
      table: c.target_table,
      old_value: c.old_value,
      new_value: c.new_value,
      reason: c.reason,
      date: c.created_at.slice(0, 10),
    })),
    missing_links_alerts: rec.missingLinks.map((m) => ({
      rule: m.type,
      employer: m.employer_name,
      job: m.job_title || 'Unlinked',
      workdays: m.workdays_count,
      amount_inr: m.amount,
      expected_date: m.expected_date,
      last_activity_date: m.last_activity_date,
      is_overdue: m.is_overdue,
      days_overdue: m.days_overdue,
    })),
  };
}
