import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type {
  ExtractedEventDraft,
  GlobalReconciliation,
  LedgerDatabase,
  ReconciliationStatus,
  VoiceFilterPreset,
} from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';
import { computeReconciliation } from '../services/reconciliation';

type WageDateRange = VoiceFilterPreset;

const LEDGER_REFERENCE_DATE = '2026-11-28';

function getMonthPrefixes(): { thisMonth: string; lastMonth: string } {
  const ref = new Date(`${LEDGER_REFERENCE_DATE}T10:00:00Z`);
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth(); // 0-indexed (10 => November)
  const thisMonth = `${y}-${String(m + 1).padStart(2, '0')}`;
  const prev = new Date(Date.UTC(y, m - 1, 1));
  const lastMonth = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
  return { thisMonth, lastMonth };
}

interface WageIntelligenceViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  t: TranslationDictionary;
  externalFilterPreset?: VoiceFilterPreset | null;
  externalFilterNonce?: number;
  onResolveMissingWage: (
    jobId: string,
    employerId: string,
    employerName: string,
    jobTitle: string
  ) => void;
  onQuickLogPayment: (draft: ExtractedEventDraft) => void;
  onReviewDeduction: (deductionId: string) => void;
}

export const WageIntelligenceView: React.FC<WageIntelligenceViewProps> = ({
  db,
  reconciliation,
  t,
  externalFilterPreset,
  externalFilterNonce,
  onResolveMissingWage,
  onQuickLogPayment,
  onReviewDeduction,
}) => {
  const [dateRange, setDateRange] = useState<WageDateRange>('all');

  useEffect(() => {
    if (externalFilterPreset) {
      setDateRange(externalFilterPreset);
    }
  }, [externalFilterPreset, externalFilterNonce]);

  const { activeDb, activeReconciliation } = useMemo(() => {
    if (dateRange === 'all') {
      return { activeDb: db, activeReconciliation: reconciliation };
    }
    if (dateRange === 'unpaid_only') {
      const unpaidJobIds = new Set(
        reconciliation.jobs
          .filter((j) => j.calculatedRecordedBalance > 0 || j.hasMissingWageRate)
          .map((j) => j.job.id)
      );
      const unpaidEmpIds = new Set(
        reconciliation.jobs
          .filter((j) => unpaidJobIds.has(j.job.id))
          .map((j) => j.employer.id)
      );
      const filteredDb: LedgerDatabase = {
        ...db,
        employers: db.employers.filter((e) => unpaidEmpIds.has(e.id)),
        jobs: db.jobs.filter((j) => unpaidJobIds.has(j.id)),
        work_events: db.work_events.filter((w) => unpaidJobIds.has(w.job_id)),
        payments: db.payments.filter((p) => unpaidJobIds.has(p.job_id)),
        advances: db.advances.filter((a) => unpaidJobIds.has(a.job_id)),
        deductions: db.deductions.filter((d) => unpaidJobIds.has(d.job_id)),
        promises: db.promises.filter((pr) => unpaidJobIds.has(pr.job_id)),
      };
      return {
        activeDb: filteredDb,
        activeReconciliation: computeReconciliation(filteredDb),
      };
    }

    const { thisMonth, lastMonth } = getMonthPrefixes();
    const targetPrefix = dateRange === 'this_month' ? thisMonth : lastMonth;
    const matchesMonth = (isoDate?: string | null) =>
      Boolean(isoDate && isoDate.startsWith(targetPrefix));

    const work_events = db.work_events.filter((w) => matchesMonth(w.event_date));
    const payments = db.payments.filter((p) => matchesMonth(p.payment_date));
    const advances = db.advances.filter((a) => matchesMonth(a.advance_date));
    const deductions = db.deductions.filter((d) => matchesMonth(d.deduction_date));
    const promises = db.promises.filter((pr) => matchesMonth(pr.promised_date));

    const activeJobIds = new Set<string>();
    const activeEmployerIds = new Set<string>();
    for (const w of work_events) {
      if (w.job_id) activeJobIds.add(w.job_id);
      if (w.employer_id) activeEmployerIds.add(w.employer_id);
    }
    for (const p of payments) {
      if (p.job_id) activeJobIds.add(p.job_id);
      if (p.employer_id) activeEmployerIds.add(p.employer_id);
    }
    for (const a of advances) {
      if (a.job_id) activeJobIds.add(a.job_id);
      if (a.employer_id) activeEmployerIds.add(a.employer_id);
    }
    for (const d of deductions) {
      if (d.job_id) activeJobIds.add(d.job_id);
      if (d.employer_id) activeEmployerIds.add(d.employer_id);
    }
    for (const pr of promises) {
      if (pr.job_id) activeJobIds.add(pr.job_id);
      if (pr.employer_id) activeEmployerIds.add(pr.employer_id);
    }

    const filteredDb: LedgerDatabase = {
      ...db,
      employers: db.employers.filter((e) => activeEmployerIds.has(e.id)),
      jobs: db.jobs.filter((j) => activeJobIds.has(j.id)),
      work_events,
      payments,
      advances,
      deductions,
      promises,
    };

    return {
      activeDb: filteredDb,
      activeReconciliation: computeReconciliation(filteredDb),
    };
  }, [dateRange, db, reconciliation]);

  const rangeOptions: Array<{ id: WageDateRange; label: string }> = [
    { id: 'all', label: t.wages.rangeAll },
    { id: 'this_month', label: t.wages.rangeThisMonth },
    { id: 'last_month', label: t.wages.rangeLastMonth },
    { id: 'unpaid_only', label: t.wages.unpaidOnly },
  ];

  const firstMissingWageJobId = activeReconciliation.jobs.find((j) => j.hasMissingWageRate)?.job.id;
  const firstJobId = activeReconciliation.jobs[0]?.job.id;

  const statusStyles = (status: ReconciliationStatus) => {
    if (status === 'fully_reconciled') {
      return {
        text: 'text-[var(--status-olive)]',
        bg: 'bg-[var(--status-olive-bg)]',
        icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
      };
    }
    if (
      status === 'missing_wage_info' ||
      status === 'partially_reconciled' ||
      status === 'unreconciled_pending'
    ) {
      return {
        text: 'text-[var(--status-amber)]',
        bg: 'bg-[var(--status-amber-bg)]',
        icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
      };
    }
    return {
      text: 'text-[var(--status-crimson)]',
      bg: 'bg-[var(--status-crimson-bg)]',
      icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" />,
    };
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-6 md:p-7">
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 -top-2 text-[88px] md:text-[140px] uppercase"
        >
          LEDGER
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="micro-label text-[var(--ink-accent)] flex items-center gap-1.5">
              <Calculator className="h-3.5 w-3.5" />
              DETERMINISTIC MATH · ZERO AI GUESSWORK
            </p>
            <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
              {t.wages.title}
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">{t.wages.subtitle}</p>
            <p className="mt-3 text-xs font-medium text-[var(--ink-accent)]">
              {t.wages.disclaimer}
            </p>
          </div>

          {/* Date-Range Filter Controls: All Time | This Month | Last Month */}
          <div className="shrink-0">
            <span className="micro-label text-[var(--ink-secondary)] flex items-center gap-1.5 mb-2">
              <Calendar className="h-3.5 w-3.5 text-[var(--ink-accent)]" />
              <span>{t.wages.periodLabel}</span>
            </span>
            <div
              role="group"
              aria-label={t.wages.periodLabel}
              className="flex flex-wrap items-center gap-1 rounded-[20px] sm:rounded-full bg-black/10 dark:bg-white/10 p-1"
            >
              {rangeOptions.map((opt) => {
                const active = dateRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDateRange(opt.id)}
                    className={`min-h-[36px] rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                        : 'text-[var(--ink-primary)] hover:bg-white/40 dark:hover:bg-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Global Deterministic Formula Bar: B = E - P - A - D */}
        <div className="relative z-10 mt-6 grid grid-cols-2 lg:grid-cols-5 gap-4 border-t border-[var(--divider-color)] pt-5">
          <div>
            <p className="micro-label text-[var(--ink-secondary)]">{t.wages.expectedWage} (E)</p>
            <p className="mt-1.5 font-mono-num text-xl md:text-2xl font-bold text-[var(--ink-primary)]">
              {formatINR(activeReconciliation.totalExpectedWage)}
            </p>
          </div>
          <div>
            <p className="micro-label text-[var(--ink-secondary)]">
              {t.wages.recordedPayments} (P)
            </p>
            <p className="mt-1.5 font-mono-num text-xl md:text-2xl font-bold text-[var(--status-olive)]">
              -{formatINR(activeReconciliation.totalPayments)}
            </p>
          </div>
          <div>
            <p className="micro-label text-[var(--ink-secondary)]">{t.wages.advances} (A)</p>
            <p className="mt-1.5 font-mono-num text-xl md:text-2xl font-bold text-[var(--ink-primary)]">
              -{formatINR(activeReconciliation.totalAdvances)}
            </p>
          </div>
          <div>
            <p className="micro-label text-[var(--ink-secondary)]">{t.wages.deductions} (D)</p>
            <p className="mt-1.5 font-mono-num text-xl md:text-2xl font-bold text-[var(--status-crimson)]">
              -{formatINR(activeReconciliation.totalDeductions)}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <p className="micro-label text-[var(--ink-accent)]">
              {t.wages.balanceLabel} (B = E−P−A−D)
            </p>
            <p className="mt-1.5 font-mono-num text-2xl md:text-3xl font-bold text-[var(--ink-accent)]">
              {formatINR(activeReconciliation.calculatedRecordedBalance)}
            </p>
          </div>
        </div>
      </section>

      {/* Employer-wise & Job-wise Breakdown Cards */}
      {activeReconciliation.employers.length === 0 ? (
        <section className="glass-panel rounded-[20px] p-12 text-center text-sm text-[var(--ink-secondary)]">
          {dateRange === 'all' ? t.wages.emptyState : t.wages.filteredEmpty}
        </section>
      ) : (
        <div className="space-y-6">
          {activeReconciliation.employers.map((empRec) => {
            const empBadge = statusStyles(empRec.status);
            return (
              <section
                key={empRec.employer.id}
                className="glass-panel rounded-[20px] p-5 md:p-7 space-y-5"
              >
                {/* Employer Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[var(--ink-primary)]">
                        {empRec.employer.name}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${empBadge.bg} ${empBadge.text}`}
                      >
                        {empBadge.icon}
                        <span>{t.reconciliationStatuses[empRec.status]}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {empRec.employer.category}
                      {empRec.employer.phone ? ` · ${empRec.employer.phone}` : ''}
                      {' · '}
                      {empRec.totalWorkdays} confirmed workdays across {empRec.jobs.length} job(s)
                    </p>
                  </div>

                  <div className="text-left md:text-right shrink-0">
                    <p className="micro-label text-[var(--ink-secondary)]">
                      {t.wages.balanceLabel}
                    </p>
                    <p className="mt-1 font-mono-num text-2xl md:text-3xl font-bold text-[var(--ink-accent)]">
                      {formatINR(empRec.calculatedRecordedBalance)}
                    </p>
                    {empRec.hasIncompleteWageInfo && (
                      <p className="text-[11px] font-semibold text-[var(--status-amber)]">
                        + {t.reconciliationStatuses.missing_wage_info}
                      </p>
                    )}
                  </div>
                </div>

                {/* Job-wise Breakdown Rows */}
                <div className="divide-y divide-[var(--divider-color)]">
                  {empRec.jobs.map((jr) => {
                    const jobBadge = statusStyles(jr.status);
                    const jobDisputedItems = activeDb.deductions.filter(
                      (d) => d.job_id === jr.job.id && d.disputed && d.status === 'confirmed'
                    );

                    return (
                      <div key={jr.job.id} className="py-5 first:pt-1 last:pb-1 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="text-base md:text-lg font-bold text-[var(--ink-primary)]">
                                {jr.job.title}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold ${jobBadge.text}`}
                              >
                                {jobBadge.icon}
                                <span>{t.reconciliationStatuses[jr.status]}</span>
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                              {jr.worksite?.name || 'Worksite'} · {jr.job.start_date} ·{' '}
                              {jr.job.status === 'active' ? 'Active' : 'Completed'}
                            </p>
                          </div>

                          {/* Inline Job Actions */}
                          <div className="flex flex-wrap items-center gap-2.5">
                            {jr.hasMissingWageRate && (
                              <button
                                id={jr.job.id === firstMissingWageJobId ? 'btn-add-wage' : undefined}
                                type="button"
                                onClick={() =>
                                  onResolveMissingWage(
                                    jr.job.id,
                                    empRec.employer.id,
                                    empRec.employer.name,
                                    jr.job.title
                                  )
                                }
                                className="min-h-[40px] flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-2 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>{t.wages.missingRateCta}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              id={jr.job.id === firstJobId ? 'btn-log-payment' : undefined}
                              type="button"
                              onClick={() =>
                                onQuickLogPayment({
                                  event_type: 'payment_received',
                                  employer_name: empRec.employer.name,
                                  worksite_name: jr.worksite?.name || '',
                                  job_title: jr.job.title,
                                  duration: null,
                                  unit: 'days',
                                  amount:
                                    jr.calculatedRecordedBalance && jr.calculatedRecordedBalance > 0
                                      ? jr.calculatedRecordedBalance
                                      : null,
                                  rate_unit: null,
                                  payment_method: 'cash',
                                  event_date: new Date().toISOString().slice(0, 10),
                                  notes: `Payment recorded for ${jr.job.title}`,
                                  confidence_note: 'Manual payment draft — confirm amount and mode.',
                                  missing_fields: [],
                                  transcript: `Quick payment log for ${empRec.employer.name} (${jr.job.title})`,
                                })
                              }
                              className="min-h-[40px] flex items-center gap-1.5 rounded-full border border-[#590907]/40 bg-white/40 dark:bg-white/10 dark:border-[#E8D2B5]/35 px-4 py-2 text-xs font-semibold text-[var(--ink-accent)] hover:bg-white/65 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{t.wages.logPaymentCta}</span>
                            </button>
                          </div>
                        </div>

                        {/* Deterministic Accounting Grid: E, P, A, D, B */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 rounded-[14px] bg-white/30 dark:bg-white/5 p-4 text-xs">
                          <div>
                            <p className="text-[var(--ink-secondary)]">{t.wages.workdaysLogged}</p>
                            <p className="mt-1 font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                              {jr.confirmedWorkdays} days
                            </p>
                          </div>
                          <div>
                            <p className="text-[var(--ink-secondary)]">{t.wages.dailyRate}</p>
                            <p
                              className={`mt-1 font-mono-num text-sm font-bold ${
                                jr.activeAgreement
                                  ? 'text-[var(--ink-primary)]'
                                  : 'text-[var(--status-amber)]'
                              }`}
                            >
                              {jr.activeAgreement
                                ? `${formatINR(jr.activeAgreement.rate_amount)}/${jr.activeAgreement.rate_unit.replace('per_', '')}`
                                : 'Missing'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[var(--ink-secondary)]">{t.wages.expectedWage} (E)</p>
                            <p className="mt-1 font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                              {jr.hasMissingWageRate ? '—' : formatINR(jr.expectedWage)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[var(--ink-secondary)]">
                              {t.wages.recordedPayments} (P)
                            </p>
                            <p className="mt-1 font-mono-num text-sm font-bold text-[var(--status-olive)]">
                              {formatINR(jr.totalPayments)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[var(--ink-secondary)]">
                              {t.wages.advances} (A) / {t.wages.deductions} (D)
                            </p>
                            <p className="mt-1 font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                              {formatINR(jr.totalAdvances)} / {formatINR(jr.totalDeductions)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[var(--ink-accent)] font-semibold">
                              Balance (B)
                            </p>
                            <p className="mt-1 font-mono-num text-base font-bold text-[var(--ink-accent)]">
                              {jr.hasMissingWageRate && jr.calculatedRecordedBalance === 0
                                ? '—'
                                : formatINR(jr.calculatedRecordedBalance)}
                            </p>
                          </div>
                        </div>

                        {/* Disputed Deductions or Pending Promises */}
                        {(jobDisputedItems.length > 0 || jr.unfulfilledPromises > 0) && (
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {jobDisputedItems.map((ded) => (
                              <div
                                key={ded.id}
                                className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#991B1B]/35 bg-[#991B1B]/10 px-3 py-2 text-[var(--status-crimson)]"
                              >
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                <span className="font-semibold">
                                  {t.wages.disputedTag}: {formatINR(ded.amount)} — {ded.reason}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onReviewDeduction(ded.id)}
                                  className="ml-1 underline font-bold cursor-pointer whitespace-nowrap"
                                >
                                  {t.wages.resolveDispute}
                                </button>
                              </div>
                            ))}
                            {jr.unfulfilledPromises > 0 && (
                              <div className="flex items-center gap-2 rounded-[12px] border border-[#B45309]/35 bg-[#B45309]/10 px-3 py-2 text-[var(--status-amber)]">
                                <Clock className="h-3.5 w-3.5 shrink-0" />
                                <span className="font-semibold">
                                  {t.wages.unfulfilledPromise}: {formatINR(jr.unfulfilledPromises)}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
