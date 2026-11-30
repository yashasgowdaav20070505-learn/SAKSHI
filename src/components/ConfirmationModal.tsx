import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  History,
  Link2,
  X,
} from 'lucide-react';
import type {
  CorrectableTable,
  ExtractedEventDraft,
  LedgerDatabase,
  LedgerEventType,
  PaymentMethod,
  RateUnit,
  WorkUnit,
} from '../types/ledger';
import type { TranslationDictionary } from '../i18n/translations';

interface ConfirmationModalProps {
  draft: ExtractedEventDraft;
  db: LedgerDatabase;
  t: TranslationDictionary;
  onConfirm: (editedDraft: ExtractedEventDraft, asPending: boolean) => void;
  onApplyCorrection?: (
    table: CorrectableTable,
    recordId: string,
    newValue: number,
    reason: string
  ) => void;
  onDiscard: () => void;
}

const EVENT_TYPES: LedgerEventType[] = [
  'work_logged',
  'wage_agreement',
  'payment_received',
  'advance_taken',
  'deduction_logged',
  'promise_made',
];

const WORK_UNITS: WorkUnit[] = ['days', 'hours', 'shifts', 'tasks'];
const RATE_UNITS: RateUnit[] = ['per_day', 'per_hour', 'per_month', 'per_unit', 'fixed'];
const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'upi', 'bank'];

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  draft,
  db,
  t,
  onConfirm,
  onApplyCorrection,
  onDiscard,
}) => {
  const [form, setForm] = useState<ExtractedEventDraft>({ ...draft });
  const [fuzzyDecision, setFuzzyDecision] = useState<'pending' | 'linked' | 'new'>(() =>
    draft.fuzzy_employer_match && !draft.fuzzy_employer_match.isExact ? 'pending' : 'new'
  );
  const [worksiteFuzzyDecision, setWorksiteFuzzyDecision] = useState<'pending' | 'linked' | 'new'>(
    () => (draft.fuzzy_worksite_match && !draft.fuzzy_worksite_match.isExact ? 'pending' : 'new')
  );

  // If intent === 'correct_entry', let user pick an existing confirmed record to correct immutably
  const isCorrectionIntent = draft.intent === 'correct_entry' && !!onApplyCorrection;
  const correctableCandidates = [
    ...db.work_events
      .filter((w) => w.status === 'confirmed' && !w.superseded_by_id)
      .map((w) => ({
        key: `work_events:${w.id}`,
        table: 'work_events' as const,
        id: w.id,
        label: `${db.employers.find((e) => e.id === w.employer_id)?.name || 'Employer'} · ${
          db.jobs.find((j) => j.id === w.job_id)?.title || 'Job'
        } — ${w.duration} ${w.unit} (${w.event_date})`,
        suggestedValue: form.duration ?? w.duration,
      })),
    ...db.payments
      .filter((p) => p.status === 'confirmed' && !p.superseded_by_id)
      .map((p) => ({
        key: `payments:${p.id}`,
        table: 'payments' as const,
        id: p.id,
        label: `${db.employers.find((e) => e.id === p.employer_id)?.name || 'Employer'} · Payment ₹${p.amount} (${p.payment_date})`,
        suggestedValue: form.amount ?? p.amount,
      })),
  ];

  const [selectedCorrectionKey, setSelectedCorrectionKey] = useState<string>(
    correctableCandidates[0]?.key || ''
  );
  const [correctionNewValue, setCorrectionNewValue] = useState<string>(() => {
    const first = correctableCandidates[0];
    return first ? String(first.suggestedValue) : '';
  });

  const existingEmployers = db.employers.map((e) => e.name);
  const existingWorksites = Array.from(new Set(db.worksites.map((w) => w.name)));
  const fuzzyMatch = draft.fuzzy_employer_match;
  const worksiteFuzzyMatch = draft.fuzzy_worksite_match;
  const showFuzzyPrompt = !!fuzzyMatch && !fuzzyMatch.isExact && fuzzyDecision === 'pending';
  const showWorksiteFuzzyPrompt =
    !!worksiteFuzzyMatch && !worksiteFuzzyMatch.isExact && worksiteFuzzyDecision === 'pending';

  const handleLinkEmployer = () => {
    if (!fuzzyMatch) return;
    const matchedEmp = fuzzyMatch.employer;
    const defaultSite = db.worksites.find((w) => w.employer_id === matchedEmp.id);
    const activeJob = db.jobs.find((j) => j.employer_id === matchedEmp.id && j.status === 'active');
    setForm((prev) => ({
      ...prev,
      employer_name: matchedEmp.name,
      worksite_name: prev.worksite_name || defaultSite?.name || '',
      job_title: prev.job_title || activeJob?.title || '',
    }));
    setFuzzyDecision('linked');
  };

  const handleLinkWorksite = () => {
    if (!worksiteFuzzyMatch) return;
    const matchedSite = worksiteFuzzyMatch.worksite;
    const parentEmp = db.employers.find((e) => e.id === matchedSite.employer_id);
    const activeJob = db.jobs.find(
      (j) => j.worksite_id === matchedSite.id && j.status === 'active'
    );
    setForm((prev) => ({
      ...prev,
      worksite_name: matchedSite.name,
      employer_name: prev.employer_name || parentEmp?.name || '',
      job_title: prev.job_title || activeJob?.title || '',
    }));
    setWorksiteFuzzyDecision('linked');
  };

  const isFieldMissing = (field: string) => {
    if (!form.missing_fields?.includes(field)) return false;
    if (field === 'employer_name') return !form.employer_name.trim();
    if (field === 'event_date') return !form.event_date.trim();
    if (field === 'duration') return form.duration === null;
    if (field === 'amount') return form.amount === null;
    if (field === 'rate_per_unit') return form.rate_per_unit === null && form.amount === null;
    return false;
  };

  const showDuration = form.event_type === 'work_logged';
  const showAmount =
    form.event_type !== 'work_logged' || (form.amount !== null && form.amount > 0);
  const showRatePerUnit =
    form.event_type === 'work_logged' || form.event_type === 'wage_agreement';
  const showPaymentMethod =
    form.event_type === 'payment_received' ||
    (form.event_type === 'work_logged' && form.amount !== null && form.amount > 0);
  const showDueDate = form.event_type === 'promise_made';
  const showDeductionReason = form.event_type === 'deduction_logged';

  const confidenceColor =
    form.confidence === 'high'
      ? 'text-[var(--status-olive)]'
      : form.confidence === 'low'
        ? 'text-[var(--status-crimson)]'
        : 'text-[var(--status-amber)]';

  const handleSubmit = (asPending: boolean) => {
    if (isCorrectionIntent && selectedCorrectionKey && onApplyCorrection) {
      const target = correctableCandidates.find((c) => c.key === selectedCorrectionKey);
      const numeric = Number(correctionNewValue);
      if (target && !Number.isNaN(numeric) && numeric >= 0) {
        onApplyCorrection(
          target.table,
          target.id,
          numeric,
          form.notes || form.transcript || 'Voice correction confirmed by worker'
        );
        return;
      }
    }
    onConfirm(form, asPending);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="glass-modal w-full max-w-2xl rounded-t-[24px] sm:rounded-[20px] p-6 md:p-7 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.12em]">
              <span className="text-[var(--ink-accent)]">{t.voice.mandatoryStepNote}</span>
              {form.detected_language && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[var(--ink-secondary)]">
                    LANG: {form.detected_language.toUpperCase()}
                  </span>
                </>
              )}
              {form.confidence && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={`font-mono-num ${confidenceColor}`}>
                    CONFIDENCE: {form.confidence.toUpperCase()}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 font-display text-2xl md:text-3xl font-bold uppercase tracking-wide text-[var(--ink-primary)]">
              {t.voice.modalTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {t.voice.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onDiscard}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            aria-label={t.voice.discard}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Original Transcript Quote */}
        <div className="mt-4 rounded-[14px] bg-[#590907] p-4 text-[#E8D2B5]">
          <div className="flex items-center justify-between gap-2">
            <p className="micro-label text-[#E8D2B5]/75">{t.voice.originalTranscript}</p>
            {form.intent && (
              <span className="font-mono-num text-[11px] font-semibold text-[#E8D2B5]/90">
                {form.intent}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#FAF2E6]">
            “{form.transcript}”
          </p>
        </div>

        {/* Frosted Warm Cream (#E8D2B5) Fuzzy Employer Matching Banner */}
        {showFuzzyPrompt && fuzzyMatch && (
          <div
            role="region"
            aria-label="Fuzzy employer match suggestion"
            className="mt-4 rounded-[16px] border border-[#590907]/45 bg-[#E8D2B5]/88 dark:bg-[#E8D2B5]/22 backdrop-blur-md p-4 shadow-md"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Link2 className="h-4 w-4 text-[#590907] dark:text-[#E8D2B5] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-[#1C1917] dark:text-[#FAF2E6]">
                    Link this record to existing employer &lsquo;{fuzzyMatch.employer.name}&rsquo;?
                  </p>
                  <p className="mt-0.5 text-[#3A322C] dark:text-[#E8D2B5]/85">
                    Spoken name &ldquo;{draft.employer_name}&rdquo; closely matches an existing
                    employer ({Math.round(fuzzyMatch.score * 100)}% match).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLinkEmployer}
                  className="min-h-[38px] flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Link Employer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFuzzyDecision('new')}
                  className="min-h-[38px] rounded-full border border-[#590907]/40 bg-white/60 dark:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#E8D2B5] hover:bg-white/85 cursor-pointer whitespace-nowrap"
                >
                  Keep New
                </button>
              </div>
            </div>
          </div>
        )}

        {fuzzyDecision === 'linked' && fuzzyMatch && (
          <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[var(--status-olive)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Linked to existing employer: {fuzzyMatch.employer.name}</span>
          </div>
        )}

        {/* Frosted Warm Cream (#E8D2B5) Fuzzy Worksite Matching Banner */}
        {showWorksiteFuzzyPrompt && worksiteFuzzyMatch && (
          <div
            role="region"
            aria-label="Fuzzy worksite match suggestion"
            className="mt-3 rounded-[16px] border border-[#590907]/45 bg-[#E8D2B5]/88 dark:bg-[#E8D2B5]/22 backdrop-blur-md p-4 shadow-md"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Link2 className="h-4 w-4 text-[#590907] dark:text-[#E8D2B5] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-[#1C1917] dark:text-[#FAF2E6]">
                    Link this record to existing worksite &lsquo;{worksiteFuzzyMatch.worksite.name}&rsquo;?
                  </p>
                  <p className="mt-0.5 text-[#3A322C] dark:text-[#E8D2B5]/85">
                    Spoken worksite &ldquo;{draft.worksite_name}&rdquo; closely matches a saved site
                    ({Math.round(worksiteFuzzyMatch.score * 100)}% match).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLinkWorksite}
                  className="min-h-[38px] flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Link Worksite</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorksiteFuzzyDecision('new')}
                  className="min-h-[38px] rounded-full border border-[#590907]/40 bg-white/60 dark:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#E8D2B5] hover:bg-white/85 cursor-pointer whitespace-nowrap"
                >
                  Keep New
                </button>
              </div>
            </div>
          </div>
        )}

        {worksiteFuzzyDecision === 'linked' && worksiteFuzzyMatch && (
          <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--status-olive)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Linked to existing worksite: {worksiteFuzzyMatch.worksite.name}</span>
          </div>
        )}

        {/* Clarification Question Banner (populated whenever date, amount, unit, or employer is ambiguous) */}
        {form.clarification_question && (
          <div className="mt-4 flex items-start gap-3 rounded-[14px] border border-[#B45309]/45 bg-[#B45309]/14 px-4 py-3 text-xs">
            <HelpCircle className="h-4 w-4 text-[var(--status-amber)] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[var(--status-amber)]">{t.voice.verifyWarning}</p>
              <p className="mt-0.5 text-[var(--ink-primary)] font-medium">
                {form.clarification_question}
              </p>
              {form.missing_fields && form.missing_fields.length > 0 && (
                <p className="mt-1 font-mono-num text-[11px] text-[var(--ink-secondary)]">
                  Missing fields: {form.missing_fields.join(' · ')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Immutable Correction Target Picker when intent === 'correct_entry' */}
        {isCorrectionIntent && correctableCandidates.length > 0 ? (
          <div className="mt-5 space-y-4 rounded-[16px] border border-[#590907]/30 bg-white/45 dark:bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-accent)]">
              <History className="h-4 w-4" />
              <span>IMMUTABLE CORRECTS TARGET</span>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                Select Confirmed Record to Correct
              </label>
              <select
                value={selectedCorrectionKey}
                onChange={(e) => setSelectedCorrectionKey(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)]"
              >
                {correctableCandidates.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.graph.newValueLabel}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={correctionNewValue}
                  onChange={(e) => setCorrectionNewValue(e.target.value)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/35 bg-white/80 dark:bg-[#1B0908]/80 px-3.5 py-2.5 text-sm font-mono-num font-bold text-[var(--ink-primary)]"
                />
              </div>
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.graph.correctionReasonLabel}
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/80 dark:bg-[#1B0908]/80 px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
                />
              </div>
            </div>
          </div>
        ) : (
          /* Editable Structured Event Form */
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Event Type */}
            <div className="sm:col-span-2">
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.eventTypeLabel}
              </label>
              <select
                value={form.event_type}
                onChange={(e) =>
                  setForm({ ...form, event_type: e.target.value as LedgerEventType })
                }
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              >
                {EVENT_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {t.eventTypes[et]}
                  </option>
                ))}
              </select>
            </div>

            {/* Employer */}
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.employerLabel}
              </label>
              <input
                type="text"
                list="sakshi-employers-datalist"
                value={form.employer_name}
                onChange={(e) => setForm({ ...form, employer_name: e.target.value })}
                placeholder="Enter employer name"
                className={`mt-1.5 w-full rounded-[12px] border bg-white/70 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none ${
                  isFieldMissing('employer_name')
                    ? 'border-[#B45309] ring-1 ring-[#B45309]/40'
                    : 'border-[#590907]/25 dark:border-[#E8D2B5]/25'
                }`}
              />
              <datalist id="sakshi-employers-datalist">
                {existingEmployers.map((emp) => (
                  <option key={emp} value={emp} />
                ))}
              </datalist>
            </div>

            {/* Worksite */}
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.worksiteLabel}
              </label>
              <input
                type="text"
                list="sakshi-worksites-datalist"
                value={form.worksite_name}
                onChange={(e) => setForm({ ...form, worksite_name: e.target.value })}
                placeholder="Optional worksite"
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              />
              <datalist id="sakshi-worksites-datalist">
                {existingWorksites.map((site) => (
                  <option key={site} value={site} />
                ))}
              </datalist>
            </div>

            {/* Job Title */}
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.jobLabel}
              </label>
              <input
                type="text"
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                placeholder="e.g. Plastering, Cleaning"
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              />
            </div>

            {/* Event Date */}
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.dateLabel}
              </label>
              <input
                type="date"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className={`mt-1.5 w-full rounded-[12px] border bg-white/70 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none ${
                  isFieldMissing('event_date')
                    ? 'border-[#B45309] ring-1 ring-[#B45309]/40'
                    : 'border-[#590907]/25 dark:border-[#E8D2B5]/25'
                }`}
              />
            </div>

            {/* Duration & Unit */}
            {showDuration && (
              <>
                <div>
                  <label className="micro-label block text-[var(--ink-secondary)]">
                    {t.voice.durationLabel}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={form.duration ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        duration: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="Not specified"
                    className={`mt-1.5 w-full rounded-[12px] border bg-white/70 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none ${
                      isFieldMissing('duration')
                        ? 'border-[#B45309] ring-1 ring-[#B45309]/40'
                        : 'border-[#590907]/25 dark:border-[#E8D2B5]/25'
                    }`}
                  />
                </div>
                <div>
                  <label className="micro-label block text-[var(--ink-secondary)]">
                    {t.voice.unitLabel}
                  </label>
                  <select
                    value={WORK_UNITS.includes(form.unit) ? form.unit : 'days'}
                    onChange={(e) => setForm({ ...form, unit: e.target.value as WorkUnit })}
                    className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                  >
                    {WORK_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Amount (INR) for payments / advances / deductions / promises / agreements */}
            {showAmount && (
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.voice.amountLabel} ({form.currency || 'INR'})
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.amount ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      amount: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="₹ —"
                  className={`mt-1.5 w-full rounded-[12px] border bg-white/70 dark:bg-[#1B0908]/75 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none ${
                    isFieldMissing('amount') || isFieldMissing('rate_per_unit')
                      ? 'border-[#B45309] ring-1 ring-[#B45309]/40'
                      : 'border-[#590907]/25 dark:border-[#E8D2B5]/25'
                  }`}
                />
              </div>
            )}

            {/* Rate per Unit (optional on work_logged, primary on wage_agreement) */}
            {showRatePerUnit && (
              <>
                {form.event_type === 'work_logged' && (
                  <div>
                    <label className="micro-label block text-[var(--ink-secondary)]">
                      Rate Per Unit (₹ INR, optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.rate_per_unit ?? ''}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          rate_per_unit: e.target.value === '' ? null : Number(e.target.value),
                          rate_unit: e.target.value === '' ? null : form.rate_unit || 'per_day',
                        })
                      }
                      placeholder="Leave empty if not fixed"
                      className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="micro-label block text-[var(--ink-secondary)]">
                    {t.voice.rateUnitLabel}
                  </label>
                  <select
                    value={form.rate_unit || 'per_day'}
                    onChange={(e) => setForm({ ...form, rate_unit: e.target.value as RateUnit })}
                    className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                  >
                    {RATE_UNITS.map((ru) => (
                      <option key={ru} value={ru}>
                        {ru.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Payment Method */}
            {showPaymentMethod && (
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.voice.paymentMethodLabel}
                </label>
                <select
                  value={form.payment_method || 'cash'}
                  onChange={(e) =>
                    setForm({ ...form, payment_method: e.target.value as PaymentMethod })
                  }
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Due Date for Promises */}
            {showDueDate && (
              <div>
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.voice.dueDateLabel}
                </label>
                <input
                  type="date"
                  value={form.due_date || ''}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                />
              </div>
            )}

            {/* Deduction Reason */}
            {showDeductionReason && (
              <div className="sm:col-span-2">
                <label className="micro-label block text-[var(--ink-secondary)]">
                  {t.voice.deductionReasonLabel}
                </label>
                <input
                  type="text"
                  value={form.deduction_reason || ''}
                  onChange={(e) => setForm({ ...form, deduction_reason: e.target.value })}
                  className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                />
              </div>
            )}

            {/* Notes */}
            <div className="sm:col-span-2">
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.notesLabel}
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[var(--divider-color)] pt-5">
          <button
            type="button"
            onClick={onDiscard}
            className="min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
          >
            {t.voice.discard}
          </button>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {!isCorrectionIntent && (
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-full border border-[#590907]/40 bg-white/45 dark:bg-white/10 dark:border-[#E8D2B5]/35 px-4 py-2.5 text-xs font-semibold text-[var(--ink-accent)] transition hover:bg-white/70 cursor-pointer whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{t.voice.saveAsPending}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-6 py-2.5 text-sm font-semibold text-[#E8D2B5] shadow-lg transition hover:bg-[#3D0605] active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              {form.confidence === 'low' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>{t.voice.confirmAndSave}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
