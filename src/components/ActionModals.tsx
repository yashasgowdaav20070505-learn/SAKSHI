import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, History, X } from 'lucide-react';
import type { RateUnit } from '../types/ledger';
import type { TranslationDictionary } from '../i18n/translations';

interface ResolveWageModalProps {
  employerName: string;
  jobTitle: string;
  t: TranslationDictionary;
  onSave: (rateAmount: number, rateUnit: RateUnit, effectiveFrom: string, notes: string) => void;
  onClose: () => void;
}

export const ResolveWageModal: React.FC<ResolveWageModalProps> = ({
  employerName,
  jobTitle,
  t,
  onSave,
  onClose,
}) => {
  const [rateAmount, setRateAmount] = useState('850');
  const [rateUnit, setRateUnit] = useState<RateUnit>('per_day');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(rateAmount);
    if (!numeric || numeric <= 0) return;
    onSave(numeric, rateUnit, effectiveFrom, notes.trim() || `Confirmed ₹${numeric} (${rateUnit})`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="glass-modal w-full max-w-md rounded-[20px] p-6 text-[var(--ink-primary)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
          <div>
            <p className="micro-label text-[var(--status-amber)]">MISSING-LINK RESOLUTION</p>
            <h3 className="mt-1 font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
              {t.wages.addWageModalTitle}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {employerName} · {jobTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.wages.rateAmountLabel}
              </label>
              <input
                type="number"
                min="1"
                required
                value={rateAmount}
                onChange={(e) => setRateAmount(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              />
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.voice.rateUnitLabel}
              </label>
              <select
                value={rateUnit}
                onChange={(e) => setRateUnit(e.target.value as RateUnit)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              >
                <option value="per_day">Per Day</option>
                <option value="per_hour">Per Hour</option>
                <option value="per_month">Per Month</option>
                <option value="per_unit">Per Unit</option>
                <option value="fixed">Fixed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="micro-label block text-[var(--ink-secondary)]">
              {t.wages.effectiveDateLabel}
            </label>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block text-[var(--ink-secondary)]">
              {t.voice.notesLabel}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Confirmed rate with site supervisor"
              className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/70 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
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
            <CheckCircle2 className="h-4 w-4" />
            <span>{t.wages.saveWageRate}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
};

interface ImmutableCorrectionModalProps {
  recordLabel: string;
  currentValue: number;
  unitLabel: string;
  t: TranslationDictionary;
  onSave: (newValue: number, reason: string) => void;
  onClose: () => void;
}

export const ImmutableCorrectionModal: React.FC<ImmutableCorrectionModalProps> = ({
  recordLabel,
  currentValue,
  unitLabel,
  t,
  onSave,
  onClose,
}) => {
  const [newVal, setNewVal] = useState(String(currentValue));
  const [reason, setReason] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(newVal);
    if (Number.isNaN(numeric) || numeric < 0) return;
    onSave(numeric, reason.trim() || 'Worker verified correction');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="glass-modal w-full max-w-md rounded-[20px] p-6 text-[var(--ink-primary)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
          <div>
            <p className="micro-label text-[var(--ink-accent)] flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              IMMUTABLE CORRECTS AUDIT
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
              {t.graph.correctionModalTitle}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">{recordLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-[14px] bg-[#590907]/10 dark:bg-[#E8D2B5]/10 px-4 py-3 text-xs text-[var(--ink-secondary)]">
          {t.graph.timelineSubtitle}
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.graph.originalEntry}
              </label>
              <div className="mt-1.5 rounded-[12px] border border-[var(--divider-color)] bg-black/5 dark:bg-white/5 px-3.5 py-2.5 text-sm font-mono-num text-[var(--ink-secondary)] line-through">
                {currentValue} {unitLabel}
              </div>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-accent)]">
                {t.graph.newValueLabel} ({unitLabel})
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                required
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/40 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/35 px-3.5 py-2.5 text-sm font-mono-num font-bold text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="micro-label block text-[var(--ink-secondary)]">
              {t.graph.correctionReasonLabel}
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Checked site attendance book / supervisor slip"
              className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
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
            <span>{t.graph.saveCorrection}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
