import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit3,
  Mic,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  CorrectableTable,
  GlobalReconciliation,
  LedgerDatabase,
  MissingLinkAlert,
  RecordStatus,
} from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';
import { describeMissingLinkAlert } from './MissingLinksView';

interface ActivityItem {
  id: string;
  table: 'work_events' | 'payments' | 'advances' | 'deductions' | 'wage_agreements' | 'promises';
  date: string;
  createdAt: string;
  employerName: string;
  jobTitle: string;
  title: string;
  metric: string;
  numericValue?: number;
  unitLabel?: string;
  status: RecordStatus;
  canCorrect: boolean;
  notes?: string;
}

interface DashboardViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  t: TranslationDictionary;
  onTapToSpeak: () => void;
  onResolveAlert: (alert: MissingLinkAlert) => void;
  onConfirmPending: (
    table: 'work_events' | 'payments' | 'advances' | 'deductions' | 'wage_agreements',
    recordId: string
  ) => void;
  onOpenCorrection: (
    table: CorrectableTable,
    recordId: string,
    label: string,
    currentValue: number,
    unitLabel: string
  ) => void;
  onClearDemoData: () => void;
  onLoadDemoData: () => void;
  onNavigateWages: () => void;
  onNavigateMissingLinks: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  reconciliation,
  t,
  onTapToSpeak,
  onResolveAlert,
  onConfirmPending,
  onOpenCorrection,
  onClearDemoData,
  onLoadDemoData,
  onNavigateWages,
  onNavigateMissingLinks,
}) => {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const profile = db.profiles[0];

  // Build unified chronological activity feed from all relational event tables
  const getEmployerName = (id: string) =>
    db.employers.find((e) => e.id === id)?.name || 'Employer';
  const getJobTitle = (id: string) => db.jobs.find((j) => j.id === id)?.title || 'Job';

  const activityItems: ActivityItem[] = [
    ...db.work_events.map((we) => ({
      id: we.id,
      table: 'work_events' as const,
      date: we.event_date,
      createdAt: we.created_at,
      employerName: getEmployerName(we.employer_id),
      jobTitle: getJobTitle(we.job_id),
      title: t.eventTypes.work_logged,
      metric: `${we.duration} ${we.unit.replace('_', ' ')}`,
      numericValue: we.duration,
      unitLabel: we.unit.replace('_', ' '),
      status: we.status,
      canCorrect: we.status === 'confirmed',
      notes: we.notes,
    })),
    ...db.payments.map((p) => ({
      id: p.id,
      table: 'payments' as const,
      date: p.payment_date,
      createdAt: p.created_at,
      employerName: getEmployerName(p.employer_id),
      jobTitle: getJobTitle(p.job_id),
      title: `${t.eventTypes.payment_received} (${p.method.toUpperCase()})`,
      metric: formatINR(p.amount),
      numericValue: p.amount,
      unitLabel: '₹',
      status: p.status,
      canCorrect: p.status === 'confirmed',
      notes: p.notes,
    })),
    ...db.advances.map((a) => ({
      id: a.id,
      table: 'advances' as const,
      date: a.advance_date,
      createdAt: a.created_at,
      employerName: getEmployerName(a.employer_id),
      jobTitle: getJobTitle(a.job_id),
      title: t.eventTypes.advance_taken,
      metric: formatINR(a.amount),
      numericValue: a.amount,
      unitLabel: '₹',
      status: a.status,
      canCorrect: a.status === 'confirmed',
      notes: a.notes,
    })),
    ...db.deductions.map((d) => ({
      id: d.id,
      table: 'deductions' as const,
      date: d.deduction_date,
      createdAt: d.created_at,
      employerName: getEmployerName(d.employer_id),
      jobTitle: getJobTitle(d.job_id),
      title: t.eventTypes.deduction_logged,
      metric: `-${formatINR(d.amount)}`,
      numericValue: d.amount,
      unitLabel: '₹',
      status: d.status,
      canCorrect: d.status === 'confirmed',
      notes: d.reason,
    })),
    ...db.wage_agreements.map((wa) => ({
      id: wa.id,
      table: 'wage_agreements' as const,
      date: wa.effective_from,
      createdAt: wa.created_at,
      employerName: getEmployerName(wa.employer_id),
      jobTitle: getJobTitle(wa.job_id),
      title: t.eventTypes.wage_agreement,
      metric: `${formatINR(wa.rate_amount)} / ${wa.rate_unit.replace('per_', '')}`,
      numericValue: wa.rate_amount,
      unitLabel: `₹/${wa.rate_unit.replace('per_', '')}`,
      status: wa.status,
      canCorrect: wa.status === 'confirmed' && !wa.superseded_by_id,
      notes: wa.notes,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12);

  const statusColorClass = (status: RecordStatus) => {
    if (status === 'confirmed') return 'text-[var(--status-olive)]';
    if (status === 'awaiting_confirmation') return 'text-[var(--status-amber)]';
    return 'text-[var(--status-crimson)]';
  };

  return (
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-6 md:p-8">
        {/* Outlined Background Watermark Typography */}
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 -top-2 text-[92px] md:text-[156px] uppercase"
        >
          WORK
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="micro-label text-[var(--ink-accent)]">{t.tagline}</p>
            <h1 className="mt-2 font-display text-4xl md:text-5xl font-bold uppercase tracking-tight text-[var(--ink-primary)] leading-[1.02]">
              {t.dashboard.welcomeBack}, {profile?.display_name || 'Ramesh'}
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              {profile?.primary_trade || 'Masonry & Daily Wage'} · {t.dashboard.speakingHint}
            </p>
          </div>

          {/* Oversized Deep Burgundy Pill Tap-to-Speak Microphone CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              id="btn-tap-to-speak"
              type="button"
              onClick={onTapToSpeak}
              className="group min-h-[60px] flex items-center justify-between sm:justify-center gap-4 rounded-full bg-[#590907] px-7 py-3.5 text-[#E8D2B5] shadow-xl border border-[#E8D2B5]/30 transition hover:bg-[#3D0605] active:scale-[0.98] cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8D2B5]/15">
                  <Mic className="h-5 w-5 text-[#E8D2B5]" />
                </span>
                <span className="font-display text-xl uppercase tracking-wider text-[#FAF2E6] whitespace-nowrap">
                  {t.dashboard.tapToSpeak}
                </span>
              </span>

              {/* Live Warm Cream Waveform Bars */}
              <span className="flex items-center gap-1 h-6 px-1" aria-hidden="true">
                {[0.55, 1, 0.7, 0.9, 0.45].map((h, i) => (
                  <span
                    key={i}
                    className="animate-wave-bar w-1 rounded-full bg-[#E8D2B5]"
                    style={{
                      height: `${Math.round(h * 22)}px`,
                      animationDelay: `${i * 0.14}s`,
                    }}
                  />
                ))}
              </span>

              <ArrowRight className="h-5 w-5 text-[#E8D2B5] transition-transform group-hover:translate-x-1 shrink-0" />
            </button>
          </div>
        </div>

        {/* Demo Data Utility Row */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider-color)] pt-4">
          <div className="text-xs text-[var(--ink-secondary)]">
            {db.employers.length} employers · {db.work_events.length} work logs · {db.corrections.length} immutable corrections
          </div>

          {!confirmingClear ? (
            <div className="flex items-center gap-2">
              {db.jobs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setConfirmingClear(true)}
                  className="flex items-center gap-1.5 rounded-full border border-[#590907]/30 px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-accent)] hover:bg-[#590907]/10 dark:border-[#E8D2B5]/30 transition cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.dashboard.clearDemo}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLoadDemoData}
                  className="flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] transition cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.dashboard.loadDemo}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--status-crimson)]">
                {t.dashboard.clearDemoConfirm}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearDemoData();
                  setConfirmingClear(false);
                }}
                className="rounded-full bg-[#991B1B] px-3.5 py-1.5 font-semibold text-[#FAF2E6] hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                {t.dashboard.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClear(false)}
                className="rounded-full border border-[var(--divider-color)] px-3 py-1.5 font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap"
              >
                {t.dashboard.cancel}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4 Clear-Glass KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-panel rounded-[18px] p-5">
          <p className="micro-label text-[var(--ink-secondary)]">{t.dashboard.kpiWorkdays}</p>
          <p className="mt-3 font-mono-num text-3xl md:text-4xl font-semibold text-[var(--ink-primary)]">
            {reconciliation.totalWorkdays}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
            {db.employers.length} employers tracked
          </p>
        </div>

        <div className="glass-panel rounded-[18px] p-5">
          <p className="micro-label text-[var(--ink-secondary)]">{t.dashboard.kpiJobs}</p>
          <p className="mt-3 font-mono-num text-3xl md:text-4xl font-semibold text-[var(--ink-primary)]">
            {reconciliation.activeJobsCount}
            <span className="mx-1.5 text-lg text-[var(--ink-secondary)]">/</span>
            {reconciliation.completedJobsCount}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">{t.dashboard.kpiJobsSub}</p>
        </div>

        <div className="glass-panel rounded-[18px] p-5">
          <p className="micro-label text-[var(--ink-secondary)]">{t.dashboard.kpiPayments}</p>
          <p className="mt-3 font-mono-num text-3xl md:text-4xl font-semibold text-[var(--status-olive)]">
            {formatINR(reconciliation.totalPayments)}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
            {t.wages.advances}: {formatINR(reconciliation.totalAdvances)} · {t.wages.deductions}:{' '}
            {formatINR(reconciliation.totalDeductions)}
          </p>
        </div>

        <div className="glass-panel rounded-[18px] p-5">
          <p className="micro-label text-[var(--ink-accent)]">{t.dashboard.kpiBalance}</p>
          <p className="mt-3 font-mono-num text-3xl md:text-4xl font-semibold text-[var(--ink-accent)]">
            {formatINR(reconciliation.calculatedRecordedBalance)}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
            {reconciliation.hasMissingWageInfo
              ? `${t.reconciliationStatuses.missing_wage_info} *`
              : t.dashboard.kpiBalanceNote}
          </p>
        </div>
      </section>

      {/* Missing-Link Alerts Banner (Interactive Clear-Glass Fix Cards) */}
      <section className="glass-panel-elevated rounded-[20px] p-5 md:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-color)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[var(--status-amber)] shrink-0" />
            <h2 className="font-display text-xl uppercase tracking-wide text-[var(--ink-primary)]">
              {t.dashboard.missingLinksTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateMissingLinks}
            className="text-xs font-semibold text-[var(--ink-accent)] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>
              {t.nav.missingLinks} ({reconciliation.missingLinks.length})
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {reconciliation.missingLinks.length === 0 ? (
          <div className="mt-4 flex items-center gap-2.5 text-sm text-[var(--status-olive)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{t.dashboard.missingLinksEmpty}</span>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {reconciliation.missingLinks.slice(0, 4).map((alert) => {
              const desc = describeMissingLinkAlert(alert);
              return (
                <div
                  key={alert.id}
                  className={`rounded-[16px] border p-4 flex flex-col justify-between gap-3 ${
                    alert.is_overdue
                      ? 'border-[#590907]/45 bg-[#E8D2B5]/45 dark:bg-[#590907]/25'
                      : 'border-[var(--glass-border)] bg-white/35 dark:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`micro-label ${
                          alert.is_overdue
                            ? 'text-[var(--status-crimson)]'
                            : 'text-[var(--status-amber)]'
                        }`}
                      >
                        {desc.ruleTag}
                      </p>
                      {desc.overdueMetric && (
                        <span className="font-mono-num text-[11px] font-bold text-[#E8D2B5] bg-[#590907] rounded-full px-2.5 py-0.5 whitespace-nowrap">
                          {desc.overdueMetric}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                      {desc.headline}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-[var(--ink-secondary)] truncate">
                      {alert.employer_name}
                      {alert.job_title ? ` · ${alert.job_title}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onResolveAlert(alert)}
                      className="min-h-[38px] flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>{t.dashboard.resolveCta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Activity Feed */}
      <section className="glass-panel rounded-[20px] p-5 md:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-color)] pb-3.5">
          <h2 className="font-display text-xl uppercase tracking-wide text-[var(--ink-primary)]">
            {t.dashboard.recentActivityTitle}
          </h2>
          <button
            type="button"
            onClick={onNavigateWages}
            className="text-xs font-semibold text-[var(--ink-accent)] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>{t.nav.wages}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {activityItems.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-[var(--ink-secondary)]">{t.dashboard.recentActivityEmpty}</p>
            <button
              type="button"
              onClick={onTapToSpeak}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#590907] px-6 py-2.5 text-xs font-semibold text-[#E8D2B5] cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>{t.dashboard.tapToSpeak}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-2 divide-y divide-[var(--divider-color)]">
            {activityItems.map((item) => (
              <div
                key={`${item.table}_${item.id}`}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                    <span className="font-mono-num">{item.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {item.employerName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.jobTitle}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                    {item.title}
                    {item.notes ? (
                      <span className="ml-2 font-normal text-xs text-[var(--ink-secondary)]">
                        — {item.notes}
                      </span>
                    ) : null}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                    {item.metric}
                  </span>

                  <span
                    className={`text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${statusColorClass(
                      item.status
                    )}`}
                  >
                    {item.status === 'confirmed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {item.status === 'awaiting_confirmation' && <Clock className="h-3.5 w-3.5" />}
                    <span>{t.statuses[item.status]}</span>
                  </span>

                  {item.status === 'awaiting_confirmation' && item.table !== 'promises' && (
                    <button
                      type="button"
                      onClick={() => onConfirmPending(item.table as 'work_events', item.id)}
                      className="rounded-full bg-[#590907] px-3 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap"
                    >
                      {t.dashboard.confirmAction}
                    </button>
                  )}

                  {item.canCorrect &&
                    item.numericValue !== undefined &&
                    item.unitLabel &&
                    item.table !== 'promises' && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCorrection(
                            item.table as CorrectableTable,
                            item.id,
                            `${item.employerName} · ${item.jobTitle} (${item.title})`,
                            item.numericValue!,
                            item.unitLabel!
                          )
                        }
                        className="flex items-center gap-1 text-xs font-semibold text-[var(--ink-accent)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t.dashboard.correctAction}</span>
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
