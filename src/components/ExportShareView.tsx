import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  Link2,
  Printer,
  ShieldCheck,
  ShieldOff,
  X,
} from 'lucide-react';
import type {
  ConsentShareLink,
  GlobalReconciliation,
  LedgerDatabase,
  RecordStatus,
  VoiceFilterPreset,
} from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';

const LEDGER_REFERENCE_DATE = '2026-11-28';

function getExportMonthPrefixes(): { thisMonth: string; lastMonth: string } {
  const ref = new Date(`${LEDGER_REFERENCE_DATE}T10:00:00Z`);
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth();
  const thisMonth = `${y}-${String(m + 1).padStart(2, '0')}`;
  const prev = new Date(Date.UTC(y, m - 1, 1));
  const lastMonth = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
  return { thisMonth, lastMonth };
}

interface ExportShareViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  t: TranslationDictionary;
  externalFilterPreset?: VoiceFilterPreset | null;
  externalFilterNonce?: number;
  onCreateShareLink: (
    employerId: string | 'all',
    expiryMinutes: number,
    includeNotes: boolean,
    includePhone: boolean
  ) => void;
  onRevokeShareLink: (linkId: string) => void;
}

interface ExportRow {
  id: string;
  date: string;
  employerId: string;
  employerName: string;
  jobTitle: string;
  type: string;
  detail: string;
  amountOrDuration: string;
  status: RecordStatus;
  notes: string;
}

export const ExportShareView: React.FC<ExportShareViewProps> = ({
  db,
  reconciliation,
  t,
  externalFilterPreset,
  externalFilterNonce,
  onCreateShareLink,
  onRevokeShareLink,
}) => {
  const [employerFilter, setEmployerFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'this_month' | 'last_month'>('all');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  useEffect(() => {
    if (
      externalFilterPreset === 'all' ||
      externalFilterPreset === 'this_month' ||
      externalFilterPreset === 'last_month'
    ) {
      setPeriodFilter(externalFilterPreset);
    }
  }, [externalFilterPreset, externalFilterNonce]);

  // Share link composer
  const [shareScope, setShareScope] = useState<string>('all');
  const [expiryMinutes, setExpiryMinutes] = useState<number>(60);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includePhone, setIncludePhone] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewShareLink, setPreviewShareLink] = useState<ConsentShareLink | null>(null);
  const [nowTs, setNowTs] = useState(() => Date.now());

  // Live countdown ticker for expiration timers
  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const getEmployerName = (id: string) =>
    db.employers.find((e) => e.id === id)?.name || 'Employer';
  const getJobTitle = (id: string) => db.jobs.find((j) => j.id === id)?.title || 'Job';

  const allRows = useMemo<ExportRow[]>(() => {
    const rows: ExportRow[] = [
      ...db.work_events.map((we) => ({
        id: we.id,
        date: we.event_date,
        employerId: we.employer_id,
        employerName: getEmployerName(we.employer_id),
        jobTitle: getJobTitle(we.job_id),
        type: t.eventTypes.work_logged,
        detail: `${we.duration} ${we.unit.replace('_', ' ')}`,
        amountOrDuration: `${we.duration} ${we.unit}`,
        status: we.status,
        notes: we.notes || '',
      })),
      ...db.wage_agreements.map((wa) => ({
        id: wa.id,
        date: wa.effective_from,
        employerId: wa.employer_id,
        employerName: getEmployerName(wa.employer_id),
        jobTitle: getJobTitle(wa.job_id),
        type: t.eventTypes.wage_agreement,
        detail: `${formatINR(wa.rate_amount)} / ${wa.rate_unit.replace('per_', '')}`,
        amountOrDuration: `${formatINR(wa.rate_amount)}`,
        status: wa.status,
        notes: wa.notes || '',
      })),
      ...db.payments.map((p) => ({
        id: p.id,
        date: p.payment_date,
        employerId: p.employer_id,
        employerName: getEmployerName(p.employer_id),
        jobTitle: getJobTitle(p.job_id),
        type: `${t.eventTypes.payment_received} (${p.method.toUpperCase()})`,
        detail: formatINR(p.amount),
        amountOrDuration: formatINR(p.amount),
        status: p.status,
        notes: p.notes || '',
      })),
      ...db.advances.map((a) => ({
        id: a.id,
        date: a.advance_date,
        employerId: a.employer_id,
        employerName: getEmployerName(a.employer_id),
        jobTitle: getJobTitle(a.job_id),
        type: t.eventTypes.advance_taken,
        detail: formatINR(a.amount),
        amountOrDuration: formatINR(a.amount),
        status: a.status,
        notes: a.notes || '',
      })),
      ...db.deductions.map((d) => ({
        id: d.id,
        date: d.deduction_date,
        employerId: d.employer_id,
        employerName: getEmployerName(d.employer_id),
        jobTitle: getJobTitle(d.job_id),
        type: t.eventTypes.deduction_logged,
        detail: `-${formatINR(d.amount)}${d.disputed ? ' (Disputed)' : ''}`,
        amountOrDuration: `-${formatINR(d.amount)}`,
        status: d.status,
        notes: d.reason,
      })),
    ];
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [db, t]);

  const { thisMonth, lastMonth } = getExportMonthPrefixes();

  const filteredRows = allRows.filter((row) => {
    if (employerFilter !== 'all' && row.employerId !== employerFilter) return false;
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (periodFilter === 'this_month' && !row.date.startsWith(thisMonth)) return false;
    if (periodFilter === 'last_month' && !row.date.startsWith(lastMonth)) return false;
    return true;
  });

  const handleDownloadCSV = () => {
    const header = ['Date', 'Employer', 'Job', 'Event Type', 'Amount / Duration', 'Status', 'Notes'];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      header.map(escape).join(','),
      ...filteredRows.map((r) =>
        [
          r.date,
          r.employerName,
          r.jobTitle,
          r.type,
          r.amountOrDuration,
          t.statuses[r.status],
          r.notes,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakshi-work-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const formatRemaining = (expiresAt: string) => {
    const diff = new Date(expiresAt).getTime() - nowTs;
    if (diff <= 0) return null;
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  };

  const buildShareUrl = (token: string) =>
    `${window.location.origin}/?consent=${encodeURIComponent(token)}`;

  const handleCopy = (link: ConsentShareLink) => {
    navigator.clipboard?.writeText(buildShareUrl(link.token)).catch(() => {});
    setCopiedId(link.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const profile = db.profiles[0];

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <section className="glass-panel-elevated rounded-[20px] p-6 md:p-7">
        <p className="micro-label text-[var(--ink-accent)]">PORTABLE WORKER RECORD</p>
        <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
          {t.exportView.title}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--ink-secondary)] max-w-2xl">
          {t.exportView.subtitle}
        </p>

        {/* Filter & Export Action Bar */}
        <div className="no-print mt-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-t border-[var(--divider-color)] pt-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 max-w-2xl">
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.wages.periodLabel}
              </label>
              <select
                value={periodFilter}
                onChange={(e) =>
                  setPeriodFilter(e.target.value as 'all' | 'this_month' | 'last_month')
                }
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/65 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="all">{t.wages.rangeAll}</option>
                <option value="this_month">{t.wages.rangeThisMonth}</option>
                <option value="last_month">{t.wages.rangeLastMonth}</option>
              </select>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.exportView.filterEmployer}
              </label>
              <select
                value={employerFilter}
                onChange={(e) => setEmployerFilter(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/65 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="all">{t.exportView.allEmployers}</option>
                {db.employers.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.exportView.filterStatus}
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/65 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="all">{t.exportView.allStatuses}</option>
                <option value="confirmed">{t.statuses.confirmed}</option>
                <option value="awaiting_confirmation">{t.statuses.awaiting_confirmation}</option>
                <option value="corrected">{t.statuses.corrected}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="min-h-[44px] flex items-center gap-2 rounded-full border border-[#590907]/40 bg-white/45 dark:bg-white/10 dark:border-[#E8D2B5]/35 px-4 py-2 text-xs font-semibold text-[var(--ink-accent)] hover:bg-white/70 cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-4 w-4" />
              <span>{t.exportView.previewReport}</span>
            </button>
            <button
              id="btn-export-csv"
              type="button"
              onClick={handleDownloadCSV}
              className="min-h-[44px] flex items-center gap-2 rounded-full bg-[#590907] px-5 py-2 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportView.downloadCsv}</span>
            </button>
            <button
              id="btn-export-pdf"
              type="button"
              onClick={handlePrintPDF}
              className="min-h-[44px] flex items-center gap-2 rounded-full bg-[#590907] px-5 py-2 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>{t.exportView.printPdf}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Printable Statement Table */}
      <section className="glass-panel rounded-[20px] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--divider-color)] pb-4">
          <div>
            <h2 className="font-display text-2xl uppercase text-[var(--ink-primary)]">
              {profile?.display_name || 'Ramesh'} — {t.exportView.reportModalTitle}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {filteredRows.length} entries ·{' '}
              {employerFilter === 'all'
                ? reconciliation.totalWorkdays
                : reconciliation.employers.find((e) => e.employer.id === employerFilter)
                    ?.totalWorkdays ?? 0}{' '}
              confirmed workdays · {t.wages.balanceLabel}:{' '}
              {formatINR(
                employerFilter === 'all'
                  ? reconciliation.calculatedRecordedBalance
                  : reconciliation.employers.find((e) => e.employer.id === employerFilter)
                      ?.calculatedRecordedBalance ?? 0
              )}
            </p>
          </div>
          <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
            Generated 2026-11-28
          </span>
        </div>

        {/* Print-Friendly Summary Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {(() => {
            const empRec =
              employerFilter === 'all'
                ? null
                : reconciliation.employers.find((e) => e.employer.id === employerFilter);
            const expected = empRec ? empRec.totalExpectedWage : reconciliation.totalExpectedWage;
            const paid = empRec ? empRec.totalPayments : reconciliation.totalPayments;
            const adv = empRec ? empRec.totalAdvances : reconciliation.totalAdvances;
            const bal = empRec
              ? empRec.calculatedRecordedBalance
              : reconciliation.calculatedRecordedBalance;
            return (
              <>
                <div className="rounded-[12px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">{t.wages.expectedWage}</p>
                  <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-primary)]">
                    {formatINR(expected)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">{t.wages.recordedPayments}</p>
                  <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--status-olive)]">
                    {formatINR(paid)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">{t.wages.advances}</p>
                  <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-primary)]">
                    {formatINR(adv)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-accent)]">Recorded Balance</p>
                  <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-accent)]">
                    {formatINR(bal)}
                  </p>
                </div>
              </>
            );
          })()}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--divider-color)] text-[var(--ink-secondary)] micro-label">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Employer / Job</th>
                <th className="py-2.5 pr-4">Event</th>
                <th className="py-2.5 pr-4 text-right">Amount / Days</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider-color)]">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-white/25 dark:hover:bg-white/5">
                  <td className="py-3 pr-4 font-mono-num whitespace-nowrap">{row.date}</td>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-[var(--ink-primary)]">{row.employerName}</p>
                    <p className="text-[11px] text-[var(--ink-secondary)]">{row.jobTitle}</p>
                  </td>
                  <td className="py-3 pr-4 font-medium">{row.type}</td>
                  <td className="py-3 pr-4 text-right font-mono-num font-bold whitespace-nowrap">
                    {row.detail}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap font-semibold">
                    {t.statuses[row.status]}
                  </td>
                  <td className="py-3 text-[var(--ink-secondary)] max-w-xs">{row.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 border-t border-[var(--divider-color)] pt-3 text-[11px] text-[var(--ink-secondary)]">
          {t.wages.disclaimer}
        </p>
      </section>

      {/* Consent-Based Share Link Generator */}
      <section className="no-print glass-panel-elevated rounded-[20px] p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2 text-[var(--ink-accent)]">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="font-display text-2xl uppercase text-[var(--ink-primary)]">
              {t.exportView.shareTitle}
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            {t.exportView.shareSubtitle}
          </p>

          <div className="space-y-3 pt-1">
            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.exportView.scopeLabel}
              </label>
              <select
                value={shareScope}
                onChange={(e) => setShareScope(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 px-3 py-2.5 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="all">{t.exportView.allEmployers}</option>
                {db.employers.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="micro-label block text-[var(--ink-secondary)]">
                {t.exportView.expiryLabel}
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {[
                  { mins: 60, label: '1 Hour' },
                  { mins: 1440, label: '24 Hours' },
                  { mins: 10080, label: '7 Days' },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => setExpiryMinutes(opt.mins)}
                    className={`min-h-[40px] rounded-full text-xs font-semibold transition cursor-pointer ${
                      expiryMinutes === opt.mins
                        ? 'bg-[#590907] text-[#E8D2B5]'
                        : 'border border-[var(--divider-color)] text-[var(--ink-primary)] hover:bg-white/30'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNotes}
                  onChange={(e) => setIncludeNotes(e.target.checked)}
                  className="accent-[#590907]"
                />
                <span>{t.exportView.includeNotes}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePhone}
                  onChange={(e) => setIncludePhone(e.target.checked)}
                  className="accent-[#590907]"
                />
                <span>{t.exportView.includePhone}</span>
              </label>
            </div>

            <button
              id="btn-share-link"
              type="button"
              onClick={() =>
                onCreateShareLink(shareScope, expiryMinutes, includeNotes, includePhone)
              }
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-5 py-2.5 text-sm font-semibold text-[#E8D2B5] hover:bg-[#3D0605] shadow-md cursor-pointer"
            >
              <Link2 className="h-4 w-4" />
              <span>{t.exportView.generateShare}</span>
            </button>
          </div>
        </div>

        {/* Active & Revoked Links List */}
        <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-[var(--divider-color)] pt-5 lg:pt-0 lg:pl-6">
          <h3 className="micro-label text-[var(--ink-accent)]">
            {t.exportView.activeLinks} ({db.share_links.length})
          </h3>

          {db.share_links.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--ink-secondary)]">{t.exportView.noActiveLinks}</p>
          ) : (
            <div className="mt-4 space-y-3">
              {db.share_links.map((link) => {
                const remaining = formatRemaining(link.expires_at);
                const isRevoked = !!link.revoked_at;
                const isExpired = !remaining;
                const isActive = !isRevoked && !isExpired;
                const scopeLabel =
                  link.employer_id === 'all'
                    ? t.exportView.allEmployers
                    : getEmployerName(link.employer_id);

                return (
                  <div
                    key={link.id}
                    className="rounded-[16px] border border-[var(--glass-border)] bg-white/45 dark:bg-white/5 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                          {link.token}
                        </p>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          {scopeLabel} · {link.include_notes ? 'With notes' : 'No notes'} ·{' '}
                          {link.include_phone ? 'Phone visible' : 'Phone hidden'}
                        </p>
                      </div>

                      <span
                        className={`text-xs font-mono-num font-bold ${
                          isRevoked
                            ? 'text-[var(--status-crimson)]'
                            : isExpired
                              ? 'text-[var(--ink-secondary)]'
                              : 'text-[var(--status-olive)]'
                        }`}
                      >
                        {isRevoked
                          ? t.exportView.revoked
                          : isExpired
                            ? t.exportView.expired
                            : `${t.exportView.expiresIn} ${remaining}`}
                      </span>
                    </div>

                    {isActive && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(link)}
                          className="min-h-[36px] flex items-center gap-1.5 rounded-full border border-[#590907]/35 px-3.5 py-1 text-xs font-semibold text-[var(--ink-accent)] hover:bg-white/50 cursor-pointer"
                        >
                          {copiedId === link.id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedId === link.id ? t.exportView.copied : t.exportView.copyLink}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewShareLink(link)}
                          className="min-h-[36px] flex items-center gap-1.5 rounded-full border border-[#590907]/35 px-3.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-white/50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{t.exportView.previewShared}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRevokeShareLink(link.id)}
                          className="min-h-[36px] flex items-center gap-1.5 rounded-full bg-[#991B1B] px-3.5 py-1 text-xs font-semibold text-[#FAF2E6] hover:opacity-90 cursor-pointer ml-auto"
                        >
                          <ShieldOff className="h-3.5 w-3.5" />
                          <span>{t.exportView.revokeNow}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Live Statement Preview Modal OR Consent Share Snapshot Preview Modal */}
      {(showPreviewModal || previewShareLink) && (() => {
        const activeScopeEmpId = previewShareLink
          ? previewShareLink.employer_id
          : employerFilter;
        const scopedEmp =
          activeScopeEmpId !== 'all'
            ? reconciliation.employers.find((e) => e.employer.id === activeScopeEmpId)
            : null;
        const previewRows = previewShareLink
          ? allRows.filter(
              (r) =>
                previewShareLink.employer_id === 'all' ||
                r.employerId === previewShareLink.employer_id
            )
          : filteredRows;

        return (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="glass-modal w-full max-w-3xl rounded-[20px] p-5 md:p-6 max-h-[88vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-color)] pb-4">
                <div>
                  <p className="micro-label text-[var(--ink-accent)]">
                    {previewShareLink
                      ? `${t.exportView.consentBanner} · ${previewShareLink.token}`
                      : 'LIVE PORTABLE STATEMENT PREVIEW'}
                  </p>
                  <h3 className="mt-1 font-display text-2xl uppercase text-[var(--ink-primary)]">
                    {profile?.display_name || 'Ramesh'} — {t.exportView.reportModalTitle}
                  </h3>
                  {scopedEmp && (
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      Scoped to: {scopedEmp.employer.name}
                      {previewShareLink?.include_phone && scopedEmp.employer.phone
                        ? ` · ${scopedEmp.employer.phone}`
                        : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPreviewModal(false);
                    setPreviewShareLink(null);
                  }}
                  className="rounded-full p-2 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-[12px] bg-white/50 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">Confirmed Workdays</p>
                  <p className="mt-1 font-mono-num text-lg font-bold">
                    {scopedEmp ? scopedEmp.totalWorkdays : reconciliation.totalWorkdays}
                  </p>
                </div>
                <div className="rounded-[12px] bg-white/50 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">Expected Wage</p>
                  <p className="mt-1 font-mono-num text-lg font-bold">
                    {formatINR(
                      scopedEmp ? scopedEmp.totalExpectedWage : reconciliation.totalExpectedWage
                    )}
                  </p>
                </div>
                <div className="rounded-[12px] bg-white/50 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-secondary)]">Payments</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-[var(--status-olive)]">
                    {formatINR(scopedEmp ? scopedEmp.totalPayments : reconciliation.totalPayments)}
                  </p>
                </div>
                <div className="rounded-[12px] bg-white/50 dark:bg-white/5 p-3">
                  <p className="text-[var(--ink-accent)]">Recorded Balance</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-[var(--ink-accent)]">
                    {formatINR(
                      scopedEmp
                        ? scopedEmp.calculatedRecordedBalance
                        : reconciliation.calculatedRecordedBalance
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 divide-y divide-[var(--divider-color)] text-xs">
                {previewRows.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <span className="font-mono-num text-[var(--ink-secondary)]">{r.date}</span>
                      <span className="mx-2 font-semibold text-[var(--ink-primary)]">
                        {r.employerName} · {r.jobTitle}
                      </span>
                      <span className="text-[var(--ink-secondary)]">({r.type})</span>
                      {(!previewShareLink || previewShareLink.include_notes) && r.notes ? (
                        <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{r.notes}</p>
                      ) : null}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num font-bold">{r.detail}</p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {t.statuses[r.status]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 border-t border-[var(--divider-color)] pt-4">
                <button
                  type="button"
                  onClick={handlePrintPDF}
                  className="min-h-[42px] flex items-center gap-2 rounded-full bg-[#590907] px-5 py-2 text-xs font-semibold text-[#E8D2B5] cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>{t.exportView.printPdf}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPreviewModal(false);
                    setPreviewShareLink(null);
                  }}
                  className="min-h-[42px] rounded-full border border-[var(--divider-color)] px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t.exportView.close}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
