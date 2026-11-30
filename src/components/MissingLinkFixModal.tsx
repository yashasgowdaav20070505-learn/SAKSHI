import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CopyCheck,
  Link2,
  X,
} from 'lucide-react';
import type {
  LedgerDatabase,
  MissingLinkAlert,
  PaymentMethod,
  RateUnit,
} from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';

interface MissingLinkFixModalProps {
  alert: MissingLinkAlert;
  db: LedgerDatabase;
  t: TranslationDictionary;
  onResolveWageRate: (
    jobId: string,
    employerId: string,
    rateAmount: number,
    rateUnit: RateUnit,
    effectiveFrom: string,
    notes: string
  ) => void;
  onLogWorkdaysForAgreement: (
    jobId: string,
    employerId: string,
    duration: number,
    unit: 'days' | 'hours' | 'shifts' | 'tasks',
    eventDate: string,
    notes: string
  ) => void;
  onLinkRecordToJob: (table: 'payments' | 'advances', recordId: string, jobId: string) => void;
  onResolvePromiseFulfilled: (
    promiseId: string,
    paidAmount: number,
    method: PaymentMethod,
    paymentDate: string,
    notes: string
  ) => void;
  onUpdatePromiseExpectedDate: (promiseId: string, expectedDate: string) => void;
  onResolveOverduePayment: (
    jobId: string,
    employerId: string,
    paidAmount: number,
    method: PaymentMethod,
    paymentDate: string,
    notes: string
  ) => void;
  onLogOverduePromise: (
    jobId: string,
    employerId: string,
    promisedAmount: number,
    expectedDate: string,
    notes: string
  ) => void;
  onArchiveDuplicate: (
    table: 'work_events' | 'payments' | 'advances' | 'deductions',
    duplicateRecordId: string,
    keptRecordId: string,
    reason: string
  ) => void;
  onDismissDuplicate: (pairKey: string) => void;
  onClose: () => void;
}

const REFERENCE_DATE = '2026-11-28';

export const MissingLinkFixModal: React.FC<MissingLinkFixModalProps> = ({
  alert,
  db,
  t,
  onResolveWageRate,
  onLogWorkdaysForAgreement,
  onLinkRecordToJob,
  onResolvePromiseFulfilled,
  onUpdatePromiseExpectedDate,
  onResolveOverduePayment,
  onLogOverduePromise,
  onArchiveDuplicate,
  onDismissDuplicate,
  onClose,
}) => {
  // Rule 1 state (Missing Wage Agreement)
  const [rateAmount, setRateAmount] = useState('850');
  const [rateUnit, setRateUnit] = useState<RateUnit>('per_day');
  const [effectiveFrom, setEffectiveFrom] = useState(REFERENCE_DATE);

  // Rule 2 state (Agreement with 0 workdays)
  const [duration, setDuration] = useState('1');
  const [workUnit, setWorkUnit] = useState<'days' | 'hours' | 'shifts' | 'tasks'>('days');
  const [workDate, setWorkDate] = useState(REFERENCE_DATE);

  // Rule 3 state (Unlinked payment/advance)
  const employerJobs = db.jobs.filter((j) => j.employer_id === alert.employer_id);
  const candidateJobs = employerJobs.length > 0 ? employerJobs : db.jobs;
  const [selectedJobId, setSelectedJobId] = useState(candidateJobs[0]?.id || '');

  // Rule 4 state (Promise missing expected_date or overdue)
  const [promiseMode, setPromiseMode] = useState<'paid' | 'date'>(
    alert.is_overdue ? 'paid' : 'date'
  );
  const [paidAmount, setPaidAmount] = useState(String(alert.amount ?? ''));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState(REFERENCE_DATE);
  const [newExpectedDate, setNewExpectedDate] = useState('2026-12-01');

  // Shared notes
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (alert.type === 'work_without_wage_agreement' && alert.job_id) {
      const numeric = Number(rateAmount);
      if (!numeric || numeric <= 0) return;
      onResolveWageRate(
        alert.job_id,
        alert.employer_id,
        numeric,
        rateUnit,
        effectiveFrom,
        notes.trim() || `Confirmed ₹${numeric} (${rateUnit.replace('_', ' ')})`
      );
      return;
    }

    if (alert.type === 'agreement_without_workdays' && alert.job_id) {
      const numeric = Number(duration);
      if (!numeric || numeric <= 0) return;
      onLogWorkdaysForAgreement(
        alert.job_id,
        alert.employer_id,
        numeric,
        workUnit,
        workDate,
        notes.trim() || `Confirmed ${numeric} ${workUnit} logged under wage agreement`
      );
      return;
    }

    if (
      alert.type === 'unlinked_payment_or_advance' &&
      alert.record_id &&
      (alert.target_table === 'payments' || alert.target_table === 'advances') &&
      selectedJobId
    ) {
      onLinkRecordToJob(alert.target_table, alert.record_id, selectedJobId);
      return;
    }

    if (alert.type === 'overdue_unpaid_balance' && alert.job_id) {
      const numeric = Number(paidAmount);
      if (!numeric || numeric <= 0) return;
      if (promiseMode === 'paid') {
        onResolveOverduePayment(
          alert.job_id,
          alert.employer_id,
          numeric,
          paymentMethod,
          paymentDate,
          notes.trim() || `Confirmed payment against ${formatINR(alert.amount)} overdue balance`
        );
      } else if (newExpectedDate) {
        onLogOverduePromise(
          alert.job_id,
          alert.employer_id,
          numeric,
          newExpectedDate,
          notes.trim() || `Follow-up payment promise recorded after ${alert.days_overdue ?? 15} days`
        );
      }
      return;
    }

    if (alert.type === 'promise_missing_or_overdue' && alert.record_id) {
      if (promiseMode === 'paid') {
        const numeric = Number(paidAmount);
        if (!numeric || numeric <= 0) return;
        onResolvePromiseFulfilled(
          alert.record_id,
          numeric,
          paymentMethod,
          paymentDate,
          notes.trim() || `Payment received for promised ${formatINR(alert.amount)}`
        );
      } else if (newExpectedDate) {
        onUpdatePromiseExpectedDate(alert.record_id, newExpectedDate);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="glass-modal w-full max-w-lg rounded-[20px] p-6 text-[var(--ink-primary)] max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
          <div>
            <p className="micro-label text-[var(--status-amber)] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              {alert.is_overdue
                ? 'PROACTIVE OVERDUE ALERT RESOLUTION'
                : 'QUICK-FIX MISSING LINK RESOLUTION'}
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
              {alert.type === 'overdue_unpaid_balance' && 'Resolve Overdue Unpaid Balance'}
              {alert.type === 'work_without_wage_agreement' && 'Enter Agreed Wage Rate'}
              {alert.type === 'agreement_without_workdays' && 'Log Confirmed Workdays'}
              {alert.type === 'unlinked_payment_or_advance' && 'Link Payment / Advance to Job'}
              {alert.type === 'promise_missing_or_overdue' && 'Resolve Payment Promise'}
              {alert.type === 'potential_duplicate' && 'Review Potential Duplicate'}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {alert.employer_name}
              {alert.job_title ? ` · ${alert.job_title}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Rule 1: Work without wage agreement */}
        {alert.type === 'work_without_wage_agreement' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-[14px] bg-[#E8D2B5]/45 dark:bg-[#590907]/35 border border-[#590907]/25 px-4 py-3 text-xs">
              <strong>{alert.workdays_count} confirmed workdays</strong> recorded for{' '}
              <strong>{alert.job_title}</strong> have no confirmed wage agreement. SAKSHI never
              copies a rate from another job — enter the exact agreed rate below.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  Agreed Rate (₹ INR)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={rateAmount}
                  onChange={(e) => setRateAmount(e.target.value)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-mono-num font-bold text-[var(--ink-primary)]"
                />
              </div>
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">Rate Unit</label>
                <select
                  value={rateUnit}
                  onChange={(e) => setRateUnit(e.target.value as RateUnit)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)]"
                >
                  <option value="per_day">Per Day</option>
                  <option value="per_hour">Per Hour</option>
                  <option value="per_month">Per Month</option>
                  <option value="per_unit">Per Unit / Task</option>
                  <option value="fixed">Fixed Contract</option>
                </select>
              </div>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                Effective From
              </label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Agreed verbally with site contractor"
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {/* Rule 2: Wage agreement with 0 recorded workdays */}
        {alert.type === 'agreement_without_workdays' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-[14px] bg-[#E8D2B5]/45 dark:bg-[#590907]/35 border border-[#590907]/25 px-4 py-3 text-xs">
              Active wage agreement{' '}
              <strong>
                {formatINR(alert.rate_amount)}/{alert.rate_unit?.replace('per_', '') || 'day'}
              </strong>{' '}
              for <strong>{alert.job_title}</strong> currently has <strong>0 workdays</strong>{' '}
              recorded. Log your confirmed workdays below.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">Duration</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num font-bold"
                />
              </div>
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">Unit</label>
                <select
                  value={workUnit}
                  onChange={(e) =>
                    setWorkUnit(e.target.value as 'days' | 'hours' | 'shifts' | 'tasks')
                  }
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-medium"
                >
                  <option value="days">days</option>
                  <option value="hours">hours</option>
                  <option value="shifts">shifts</option>
                  <option value="tasks">tasks</option>
                </select>
              </div>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">Work Date</label>
              <input
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Completed full shift on site"
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {/* Rule 3: Unlinked payment or advance */}
        {alert.type === 'unlinked_payment_or_advance' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-[14px] bg-[#E8D2B5]/45 dark:bg-[#590907]/35 border border-[#590907]/25 px-4 py-3 text-xs">
              <p className="font-bold text-[var(--ink-primary)]">{alert.record_summary}</p>
              <p className="mt-1 text-[var(--ink-secondary)]">
                Select which job under <strong>{alert.employer_name}</strong> this{' '}
                {alert.target_table === 'advances' ? 'advance (A)' : 'payment (P)'} belongs to so
                job-level reconciliation stays exact.
              </p>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                Link to Existing Job
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/30 bg-white/80 dark:bg-[#1B0908]/80 px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)]"
              >
                {candidateJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.status})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Rule 4 & Overdue Job Balance (>14 days): Record Confirmed Payment OR Set Promise Expected Date */}
        {(alert.type === 'promise_missing_or_overdue' ||
          alert.type === 'overdue_unpaid_balance') && (
          <div className="mt-5 space-y-4">
            <div className="rounded-[14px] bg-[#E8D2B5]/55 dark:bg-[#590907]/35 border border-[#590907]/30 px-4 py-3 text-xs">
              {alert.type === 'overdue_unpaid_balance' ? (
                <>
                  Calculated Recorded Balance (Worker-Reported) of{' '}
                  <strong>{formatINR(alert.amount)}</strong> for{' '}
                  <strong>{alert.employer_name}</strong> ({alert.job_title}) has been unpaid for{' '}
                  <strong>{alert.days_overdue} days</strong> (last work logged{' '}
                  {alert.last_activity_date}).
                </>
              ) : (
                <>
                  Promise of <strong>{formatINR(alert.amount)}</strong> from{' '}
                  <strong>{alert.employer_name}</strong>{' '}
                  {alert.is_overdue
                    ? `is ${alert.days_overdue ?? 1} days overdue (expected ${alert.expected_date}) with no matching confirmed payment.`
                    : 'has no expected payment date recorded.'}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-full bg-black/10 dark:bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setPromiseMode('paid')}
                className={`min-h-[38px] rounded-full text-xs font-semibold transition cursor-pointer ${
                  promiseMode === 'paid'
                    ? 'bg-[#590907] text-[#E8D2B5]'
                    : 'text-[var(--ink-primary)]'
                }`}
              >
                Record Payment Received
              </button>
              <button
                type="button"
                onClick={() => setPromiseMode('date')}
                className={`min-h-[38px] rounded-full text-xs font-semibold transition cursor-pointer ${
                  promiseMode === 'date'
                    ? 'bg-[#590907] text-[#E8D2B5]'
                    : 'text-[var(--ink-primary)]'
                }`}
              >
                {alert.type === 'overdue_unpaid_balance'
                  ? 'Log Promise Date'
                  : 'Set Expected Date'}
              </button>
            </div>

            {promiseMode === 'paid' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="micro-label block text-[var(--ink-secondary)]">
                      Amount Received (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num font-bold"
                    />
                  </div>
                  <div>
                    <label className="micro-label block text-[var(--ink-secondary)]">Mode</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-medium"
                    >
                      <option value="cash">CASH</option>
                      <option value="upi">UPI</option>
                      <option value="bank">BANK</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="micro-label block text-[var(--ink-secondary)]">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {alert.type === 'overdue_unpaid_balance' && (
                  <div>
                    <label className="micro-label block text-[var(--ink-secondary)]">
                      Promised Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num font-bold"
                    />
                  </div>
                )}
                <div>
                  <label className="micro-label block text-[var(--ink-secondary)]">
                    New Expected Payment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newExpectedDate}
                    onChange={(e) => setNewExpectedDate(e.target.value)}
                    className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Rule 5: Potential duplicate events within 24 hours */}
        {alert.type === 'potential_duplicate' && (
          <div className="mt-5 space-y-4">
            <p className="text-xs text-[var(--ink-secondary)]">
              Two confirmed entries for <strong>{alert.employer_name}</strong> have the same value
              within 24 hours. Choose whether to immutably archive the duplicate or confirm both are
              separate real entries.
            </p>
            <div className="grid grid-cols-1 gap-3 text-xs">
              <div className="rounded-[14px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-3.5">
                <p className="micro-label text-[var(--ink-accent)]">ENTRY A (KEPT)</p>
                <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                  {alert.record_summary}
                </p>
              </div>
              <div className="rounded-[14px] border border-[#991B1B]/35 bg-[#991B1B]/10 p-3.5">
                <p className="micro-label text-[var(--status-crimson)]">
                  ENTRY B (POTENTIAL DUPLICATE)
                </p>
                <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                  {alert.secondary_record_summary}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (
                    alert.record_id &&
                    alert.secondary_record_id &&
                    (alert.target_table === 'work_events' ||
                      alert.target_table === 'payments' ||
                      alert.target_table === 'advances' ||
                      alert.target_table === 'deductions')
                  ) {
                    onArchiveDuplicate(
                      alert.target_table,
                      alert.secondary_record_id,
                      alert.record_id,
                      'Archived duplicate entry within 24h window'
                    );
                  }
                }}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-4 py-2.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer"
              >
                <CopyCheck className="h-4 w-4" />
                <span>Archive Duplicate Entry B</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (alert.duplicate_pair_key) {
                    onDismissDuplicate(alert.duplicate_pair_key);
                  }
                }}
                className="min-h-[44px] rounded-full border border-[#590907]/40 bg-white/50 dark:bg-white/10 px-4 py-2.5 text-xs font-semibold text-[var(--ink-accent)] hover:bg-white/75 cursor-pointer"
              >
                Keep Both (Not Duplicate)
              </button>
            </div>
          </div>
        )}

        {/* Standard Submit Footer for Rules 1–4 */}
        {alert.type !== 'potential_duplicate' && (
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-[var(--divider-color)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              {t.dashboard.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] flex items-center gap-2 rounded-full bg-[#590907] px-6 py-2.5 text-sm font-semibold text-[#E8D2B5] shadow-md hover:bg-[#3D0605] cursor-pointer"
            >
              {alert.type === 'unlinked_payment_or_advance' ? (
                <Link2 className="h-4 w-4" />
              ) : alert.type === 'promise_missing_or_overdue' && promiseMode === 'date' ? (
                <Calendar className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Confirm &amp; Resolve</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
