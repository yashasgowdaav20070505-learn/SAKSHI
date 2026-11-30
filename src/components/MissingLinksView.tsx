import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Copy,
  FileWarning,
  Link2Off,
  Wallet,
} from 'lucide-react';
import type { MissingLinkAlert, MissingLinkRuleType } from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';

interface MissingLinksViewProps {
  alerts: MissingLinkAlert[];
  t: TranslationDictionary;
  onResolveAlert: (alert: MissingLinkAlert) => void;
}

const RULE_META: Record<
  MissingLinkRuleType,
  { label: string; shortLabel: string; icon: React.ReactNode }
> = {
  overdue_unpaid_balance: {
    label: 'Overdue Unpaid Balance (>14 Days)',
    shortLabel: 'Overdue >14d',
    icon: <CalendarClock className="h-4 w-4" />,
  },
  promise_missing_or_overdue: {
    label: 'Overdue or Undated Payment Promise',
    shortLabel: 'Promise Alert',
    icon: <CalendarClock className="h-4 w-4" />,
  },
  work_without_wage_agreement: {
    label: 'Workdays Without Wage Agreement',
    shortLabel: 'Missing Wage Rate',
    icon: <FileWarning className="h-4 w-4" />,
  },
  unlinked_payment_or_advance: {
    label: 'Unlinked Payment or Advance',
    shortLabel: 'Unlinked Money',
    icon: <Link2Off className="h-4 w-4" />,
  },
  potential_duplicate: {
    label: 'Potential Duplicate (Within 24h)',
    shortLabel: 'Duplicates',
    icon: <Copy className="h-4 w-4" />,
  },
  agreement_without_workdays: {
    label: 'Wage Agreement With 0 Workdays',
    shortLabel: '0 Workdays',
    icon: <AlertTriangle className="h-4 w-4" />,
  },
};

export function describeMissingLinkAlert(alert: MissingLinkAlert): {
  headline: string;
  subtext: string;
  ruleTag: string;
  overdueMetric?: string;
} {
  if (alert.type === 'overdue_unpaid_balance') {
    const days = alert.days_overdue ?? 15;
    const dayLabel = days === 1 ? '1 day elapsed' : `${days} days elapsed`;
    return {
      ruleTag: 'PROACTIVE ALERT · OVERDUE BALANCE (>14 DAYS)',
      overdueMetric: `${formatINR(alert.amount)} · ${dayLabel}`,
      headline: `Calculated Recorded Balance (Worker-Reported) of ${formatINR(alert.amount)} for ${alert.employer_name} (${alert.job_title}) has remained unpaid for ${days} days`,
      subtext: `Last confirmed work recorded on ${alert.last_activity_date || 'earlier cycle'}. Record a confirmed payment received or log a follow-up payment promise.`,
    };
  }
  if (alert.type === 'work_without_wage_agreement') {
    return {
      ruleTag: 'MISSING LINK · MISSING WAGE AGREEMENT',
      headline: `${alert.workdays_count} confirmed workdays recorded for ${alert.employer_name} (${alert.job_title}), but daily wage agreement is missing`,
      subtext:
        'SAKSHI never auto-infers rates from another job. Enter the confirmed rate so Expected Wages (E) and Balance (B) calculate accurately.',
    };
  }
  if (alert.type === 'agreement_without_workdays') {
    return {
      ruleTag: 'MISSING LINK · 0 WORKDAYS LOGGED',
      headline: `Wage agreement ${formatINR(alert.rate_amount)}/${alert.rate_unit?.replace('per_', '') || 'day'} for ${alert.employer_name} (${alert.job_title}) has 0 recorded workdays`,
      subtext: 'Log your first confirmed workdays under this agreement to activate balance tracking.',
    };
  }
  if (alert.type === 'unlinked_payment_or_advance') {
    const kind = alert.target_table === 'advances' ? 'Advance' : 'Payment';
    return {
      ruleTag: `MISSING LINK · UNLINKED ${kind.toUpperCase()}`,
      headline: `${kind} of ${formatINR(alert.amount)} from ${alert.employer_name} (${alert.record_date}) is not linked to any job`,
      subtext:
        'Link this entry to a job so job-level Payments (P) and Advances (A) reconcile cleanly.',
    };
  }
  if (alert.type === 'promise_missing_or_overdue') {
    const days = alert.days_overdue ?? 0;
    const dayLabel = days === 1 ? '1 day overdue' : `${days} days overdue`;
    return {
      ruleTag: alert.is_overdue
        ? 'PROACTIVE ALERT · OVERDUE PAYMENT PROMISE'
        : 'MISSING LINK · MISSING EXPECTED DATE',
      overdueMetric: alert.is_overdue ? `${formatINR(alert.amount)} · ${dayLabel}` : undefined,
      headline: alert.is_overdue
        ? `Payment promise of ${formatINR(alert.amount)} from ${alert.employer_name} is ${dayLabel} (expected ${alert.expected_date}) without a matching confirmed payment`
        : `Payment promise of ${formatINR(alert.amount)} from ${alert.employer_name} has no expected payment date`,
      subtext: 'Record a confirmed payment received or update the expected payment date.',
    };
  }
  return {
    ruleTag: 'DUPLICATE DETECTION · WITHIN 24H',
    headline: `Possible duplicate ${alert.target_table?.replace('_', ' ')} under ${alert.employer_name} within 24 hours`,
    subtext: `${alert.record_summary} vs. ${alert.secondary_record_summary}`,
  };
}

export const MissingLinksView: React.FC<MissingLinksViewProps> = ({
  alerts,
  t,
  onResolveAlert,
}) => {
  const [ruleFilter, setRuleFilter] = useState<'all' | MissingLinkRuleType>('all');

  const filtered =
    ruleFilter === 'all' ? alerts : alerts.filter((a) => a.type === ruleFilter);

  const countByRule = (rule: MissingLinkRuleType) =>
    alerts.filter((a) => a.type === rule).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-6 md:p-7">
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 -top-2 text-[84px] md:text-[132px] uppercase"
        >
          AUDIT
        </div>

        <div className="relative z-10 max-w-3xl">
          <p className="micro-label text-[var(--ink-accent)] flex items-center gap-1.5">
            <Wallet className="h-3.5 w-3.5" />
            PROACTIVE OVERDUE &amp; MISSING-LINK ENGINE
          </p>
          <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
            {t.dashboard.missingLinksTitle}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Continuously scans all confirmed records for overdue payment promises, unpaid job
            balances older than 14 days, missing wage rates, unlinked payments or advances,
            zero-day agreements, and 24-hour duplicates.
          </p>
        </div>

        {/* Rule Filter Buttons */}
        <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--divider-color)] pt-4">
          <button
            type="button"
            onClick={() => setRuleFilter('all')}
            className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              ruleFilter === 'all'
                ? 'bg-[#590907] text-[#E8D2B5]'
                : 'border border-[var(--divider-color)] text-[var(--ink-primary)] hover:bg-white/30'
            }`}
          >
            All Rules ({alerts.length})
          </button>
          {(Object.keys(RULE_META) as MissingLinkRuleType[]).map((rule) => {
            const c = countByRule(rule);
            const active = ruleFilter === rule;
            return (
              <button
                key={rule}
                type="button"
                onClick={() => setRuleFilter(rule)}
                className={`min-h-[38px] flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#590907] text-[#E8D2B5]'
                    : 'border border-[var(--divider-color)] text-[var(--ink-primary)] hover:bg-white/30'
                }`}
              >
                {RULE_META[rule].icon}
                <span>
                  {RULE_META[rule].shortLabel} ({c})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Clear-Glass Fix Cards */}
      {filtered.length === 0 ? (
        <section className="glass-panel rounded-[20px] p-10 text-center">
          <CheckCircle2 className="h-8 w-8 mx-auto text-[var(--status-olive)]" />
          <p className="mt-3 font-display text-2xl uppercase text-[var(--ink-primary)]">
            Zero Missing Links Detected
          </p>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {t.dashboard.missingLinksEmpty}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((alert) => {
            const desc = describeMissingLinkAlert(alert);
            return (
              <article
                key={alert.id}
                className="glass-panel rounded-[20px] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`micro-label flex items-center gap-1.5 ${
                        alert.is_overdue
                          ? 'text-[var(--status-crimson)]'
                          : 'text-[var(--status-amber)]'
                      }`}
                    >
                      {RULE_META[alert.type].icon}
                      <span>{desc.ruleTag}</span>
                    </span>
                    {desc.overdueMetric ? (
                      <span className="font-mono-num text-[11px] font-bold text-[#FAF2E6] bg-[#590907] rounded-full px-2.5 py-0.5">
                        {desc.overdueMetric}
                      </span>
                    ) : (
                      <span className="font-mono-num text-[11px] font-bold uppercase text-[var(--ink-secondary)]">
                        {alert.severity}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2.5 text-sm md:text-base font-bold text-[var(--ink-primary)] leading-snug">
                    {desc.headline}
                  </h2>
                  <p className="mt-1.5 text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {desc.subtext}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[var(--divider-color)] pt-3.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)] truncate">
                    {alert.employer_name}
                    {alert.job_title ? ` · ${alert.job_title}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onResolveAlert(alert)}
                    className="min-h-[40px] flex items-center gap-1.5 rounded-full bg-[#590907] px-5 py-2 text-xs font-semibold text-[#E8D2B5] shadow-md hover:bg-[#3D0605] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{t.dashboard.resolveCta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
