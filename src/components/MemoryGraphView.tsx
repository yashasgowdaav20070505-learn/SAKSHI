import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Edit3,
  GitBranch,
  History,
  Layers,
} from 'lucide-react';
import type { CorrectableTable, GlobalReconciliation, LedgerDatabase } from '../types/ledger';
import { formatINR, type TranslationDictionary } from '../i18n/translations';

interface MemoryGraphViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  t: TranslationDictionary;
  onResolveMissingWage: (jobId: string, employerId: string, employerName: string, jobTitle: string) => void;
  onOpenCorrection: (
    table: CorrectableTable,
    recordId: string,
    label: string,
    currentValue: number,
    unitLabel: string
  ) => void;
}

interface GraphNode {
  id: string;
  kind: 'worker' | 'employer' | 'worksite' | 'job' | 'leaf';
  leafType?: 'workdays' | 'wage' | 'payments' | 'advances' | 'deductions' | 'promises';
  label: string;
  sublabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent?: 'burgundy' | 'olive' | 'amber' | 'crimson' | 'glass';
  entityId: string;
  jobId?: string;
  employerId?: string;
}

interface GraphEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dashed?: boolean;
}

export const MemoryGraphView: React.FC<MemoryGraphViewProps> = ({
  db,
  reconciliation,
  t,
  onResolveMissingWage,
  onOpenCorrection,
}) => {
  const [activeTab, setActiveTab] = useState<'graph' | 'timeline'>('graph');
  const [employerFilter, setEmployerFilter] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const profile = db.profiles[0];

  // Build deterministic layered SVG node-link graph:
  // Col 0: Worker -> Col 1: Employer -> Col 2: Worksite -> Col 3: Job -> Col 4: Financial & Work Leaf Nodes
  const { nodes, edges, svgHeight } = useMemo(() => {
    const outNodes: GraphNode[] = [];
    const outEdges: GraphEdge[] = [];

    const filteredEmployers =
      employerFilter === 'all'
        ? reconciliation.employers
        : reconciliation.employers.filter((e) => e.employer.id === employerFilter);

    let currentY = 36;
    const jobCenters: number[] = [];

    for (const empRec of filteredEmployers) {
      const empStartY = currentY;
      const empJobYList: number[] = [];

      const sitesMap = new Map<string, typeof empRec.jobs>();
      for (const jr of empRec.jobs) {
        const sid = jr.worksite?.id || `site_fallback_${jr.job.id}`;
        const list = sitesMap.get(sid) || [];
        list.push(jr);
        sitesMap.set(sid, list);
      }

      const siteYList: Array<{ id: string; y: number }> = [];

      for (const [siteId, siteJobs] of sitesMap.entries()) {
        const siteStartY = currentY;
        const siteJobCenters: number[] = [];
        const worksiteObj = siteJobs[0]?.worksite;

        for (const jr of siteJobs) {
          const leafDefs: Array<{
            leafType: GraphNode['leafType'];
            label: string;
            sublabel: string;
            accent: GraphNode['accent'];
          }> = [
            {
              leafType: 'workdays',
              label: `${t.graph.workdaysNode}: ${jr.confirmedWorkdays}d`,
              sublabel: jr.unconfirmedWorkdays > 0 ? `+${jr.unconfirmedWorkdays}d pending` : 'Confirmed',
              accent: 'glass',
            },
            {
              leafType: 'wage',
              label: jr.activeAgreement
                ? `${formatINR(jr.activeAgreement.rate_amount)}/${jr.activeAgreement.rate_unit.replace('per_', '')}`
                : t.graph.missingWage,
              sublabel: jr.activeAgreement ? t.graph.wageNode : 'Action required',
              accent: jr.activeAgreement ? 'olive' : 'amber',
            },
            {
              leafType: 'payments',
              label: `${t.graph.paymentsNode}: ${formatINR(jr.totalPayments)}`,
              sublabel:
                jr.calculatedRecordedBalance !== null
                  ? `Bal ${formatINR(jr.calculatedRecordedBalance)}`
                  : 'Rate pending',
              accent: jr.status === 'fully_reconciled' ? 'olive' : 'glass',
            },
          ];

          if (jr.totalAdvances > 0) {
            leafDefs.push({
              leafType: 'advances',
              label: `${t.graph.advancesNode}: ${formatINR(jr.totalAdvances)}`,
              sublabel: 'Deducted from balance',
              accent: 'glass',
            });
          }
          if (jr.totalDeductions > 0) {
            leafDefs.push({
              leafType: 'deductions',
              label: `${t.graph.deductionsNode}: ${formatINR(jr.totalDeductions)}`,
              sublabel: jr.hasDisputedDeduction ? 'Disputed' : 'Reviewed',
              accent: jr.hasDisputedDeduction ? 'crimson' : 'glass',
            });
          }
          if (jr.unfulfilledPromises > 0) {
            leafDefs.push({
              leafType: 'promises',
              label: `${t.graph.promisesNode}: ${formatINR(jr.unfulfilledPromises)}`,
              sublabel: 'Pending verbal promise',
              accent: 'amber',
            });
          }

          const leafStartY = currentY;
          const leafGap = 54;
          const leafNodes: GraphNode[] = leafDefs.map((ld, idx) => {
            const y = leafStartY + idx * leafGap;
            return {
              id: `leaf_${jr.job.id}_${ld.leafType}`,
              kind: 'leaf',
              leafType: ld.leafType,
              label: ld.label,
              sublabel: ld.sublabel,
              x: 785,
              y,
              w: 185,
              h: 44,
              accent: ld.accent,
              entityId: jr.job.id,
              jobId: jr.job.id,
              employerId: empRec.employer.id,
            };
          });

          const jobCenterY =
            leafStartY + ((leafDefs.length - 1) * leafGap) / 2;
          const jobNode: GraphNode = {
            id: `job_${jr.job.id}`,
            kind: 'job',
            label: jr.job.title,
            sublabel: jr.job.status === 'active' ? 'Active Job' : 'Completed Job',
            x: 565,
            y: jobCenterY - 4,
            w: 175,
            h: 52,
            accent: jr.hasMissingWageRate ? 'amber' : 'glass',
            entityId: jr.job.id,
            jobId: jr.job.id,
            employerId: empRec.employer.id,
          };

          outNodes.push(jobNode, ...leafNodes);
          for (const ln of leafNodes) {
            outEdges.push({
              id: `edge_${jobNode.id}_${ln.id}`,
              x1: jobNode.x + jobNode.w,
              y1: jobNode.y + jobNode.h / 2,
              x2: ln.x,
              y2: ln.y + ln.h / 2,
              dashed: ln.accent === 'amber',
            });
          }

          siteJobCenters.push(jobNode.y + jobNode.h / 2);
          empJobYList.push(jobNode.y + jobNode.h / 2);
          currentY = leafStartY + leafDefs.length * leafGap + 24;
        }

        const siteCenterY =
          siteJobCenters.length > 0
            ? (Math.min(...siteJobCenters) + Math.max(...siteJobCenters)) / 2 - 26
            : siteStartY;
        const siteNode: GraphNode = {
          id: `site_${siteId}`,
          kind: 'worksite',
          label: worksiteObj?.name || 'Worksite',
          sublabel: worksiteObj?.location || '',
          x: 370,
          y: siteCenterY,
          w: 155,
          h: 52,
          accent: 'glass',
          entityId: siteId,
          employerId: empRec.employer.id,
        };
        outNodes.push(siteNode);
        siteYList.push({ id: siteNode.id, y: siteNode.y + siteNode.h / 2 });

        for (const jr of siteJobs) {
          const targetJob = outNodes.find((n) => n.id === `job_${jr.job.id}`);
          if (targetJob) {
            outEdges.push({
              id: `edge_${siteNode.id}_${targetJob.id}`,
              x1: siteNode.x + siteNode.w,
              y1: siteNode.y + siteNode.h / 2,
              x2: targetJob.x,
              y2: targetJob.y + targetJob.h / 2,
            });
          }
        }
      }

      const empCenterY =
        empJobYList.length > 0
          ? (Math.min(...empJobYList) + Math.max(...empJobYList)) / 2 - 28
          : empStartY;
      const empNode: GraphNode = {
        id: `emp_${empRec.employer.id}`,
        kind: 'employer',
        label: empRec.employer.name,
        sublabel: `${empRec.totalWorkdays}d · ${formatINR(empRec.totalPayments)} paid`,
        x: 175,
        y: empCenterY,
        w: 155,
        h: 56,
        accent: 'burgundy',
        entityId: empRec.employer.id,
        employerId: empRec.employer.id,
      };
      outNodes.push(empNode);
      jobCenters.push(empNode.y + empNode.h / 2);

      for (const s of siteYList) {
        outEdges.push({
          id: `edge_${empNode.id}_${s.id}`,
          x1: empNode.x + empNode.w,
          y1: empNode.y + empNode.h / 2,
          x2: 370,
          y2: s.y,
        });
      }

      currentY += 16;
    }

    const totalH = Math.max(360, currentY + 24);
    const workerY =
      jobCenters.length > 0
        ? (Math.min(...jobCenters) + Math.max(...jobCenters)) / 2 - 32
        : totalH / 2 - 32;

    const workerNode: GraphNode = {
      id: 'node_worker',
      kind: 'worker',
      label: profile?.display_name || 'Ramesh',
      sublabel: profile?.primary_trade || 'Worker Ledger',
      x: 16,
      y: workerY,
      w: 125,
      h: 64,
      accent: 'burgundy',
      entityId: profile?.id || 'worker',
    };
    outNodes.unshift(workerNode);

    for (const empNode of outNodes.filter((n) => n.kind === 'employer')) {
      outEdges.push({
        id: `edge_worker_${empNode.id}`,
        x1: workerNode.x + workerNode.w,
        y1: workerNode.y + workerNode.h / 2,
        x2: empNode.x,
        y2: empNode.y + empNode.h / 2,
      });
    }

    return { nodes: outNodes, edges: outEdges, svgHeight: totalH };
  }, [employerFilter, profile, reconciliation.employers, t]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedJobRec = selectedNode?.jobId
    ? reconciliation.jobs.find((j) => j.job.id === selectedNode.jobId)
    : null;
  const selectedJobWorkEvents = selectedNode?.jobId
    ? db.work_events.filter((we) => we.job_id === selectedNode.jobId)
    : [];
  const selectedJobPayments = selectedNode?.jobId
    ? db.payments.filter((p) => p.job_id === selectedNode.jobId)
    : [];
  const selectedJobAdvances = selectedNode?.jobId
    ? db.advances.filter((a) => a.job_id === selectedNode.jobId)
    : [];
  const selectedJobDeductions = selectedNode?.jobId
    ? db.deductions.filter((d) => d.job_id === selectedNode.jobId)
    : [];

  // Unified chronological ledger revision history across all editable confirmed/corrected tables
  const revisionHistoryItems = useMemo(() => {
    const empName = (id: string) => db.employers.find((e) => e.id === id)?.name || 'Employer';
    const jobTitle = (id: string) => db.jobs.find((j) => j.id === id)?.title || 'Unlinked Job';

    const items: Array<{
      id: string;
      table: CorrectableTable;
      kindLabel: string;
      employerName: string;
      jobTitle: string;
      date: string;
      displayValue: string;
      numericValue: number;
      unitLabel: string;
      status: 'confirmed' | 'awaiting_confirmation' | 'corrected';
      supersededById?: string | null;
      notes?: string;
      createdAt: string;
    }> = [
      ...db.wage_agreements.map((wa) => ({
        id: wa.id,
        table: 'wage_agreements' as const,
        kindLabel: t.eventTypes.wage_agreement,
        employerName: empName(wa.employer_id),
        jobTitle: jobTitle(wa.job_id),
        date: wa.effective_from,
        displayValue: `${formatINR(wa.rate_amount)} / ${wa.rate_unit.replace('per_', '')}`,
        numericValue: wa.rate_amount,
        unitLabel: `₹/${wa.rate_unit.replace('per_', '')}`,
        status: wa.status,
        supersededById: wa.superseded_by_id,
        notes: wa.notes,
        createdAt: wa.created_at,
      })),
      ...db.work_events.map((we) => ({
        id: we.id,
        table: 'work_events' as const,
        kindLabel: t.eventTypes.work_logged,
        employerName: empName(we.employer_id),
        jobTitle: jobTitle(we.job_id),
        date: we.event_date,
        displayValue: `${we.duration} ${we.unit}`,
        numericValue: we.duration,
        unitLabel: we.unit,
        status: we.status,
        supersededById: we.superseded_by_id,
        notes: we.notes,
        createdAt: we.created_at,
      })),
      ...db.payments.map((p) => ({
        id: p.id,
        table: 'payments' as const,
        kindLabel: `${t.eventTypes.payment_received} (${p.method.toUpperCase()})`,
        employerName: empName(p.employer_id),
        jobTitle: jobTitle(p.job_id),
        date: p.payment_date,
        displayValue: formatINR(p.amount),
        numericValue: p.amount,
        unitLabel: '₹',
        status: p.status,
        supersededById: p.superseded_by_id,
        notes: p.notes,
        createdAt: p.created_at,
      })),
      ...db.advances.map((a) => ({
        id: a.id,
        table: 'advances' as const,
        kindLabel: t.eventTypes.advance_taken,
        employerName: empName(a.employer_id),
        jobTitle: jobTitle(a.job_id),
        date: a.advance_date,
        displayValue: formatINR(a.amount),
        numericValue: a.amount,
        unitLabel: '₹',
        status: a.status,
        supersededById: a.superseded_by_id,
        notes: a.notes,
        createdAt: a.created_at,
      })),
      ...db.deductions.map((d) => ({
        id: d.id,
        table: 'deductions' as const,
        kindLabel: t.eventTypes.deduction_logged,
        employerName: empName(d.employer_id),
        jobTitle: jobTitle(d.job_id),
        date: d.deduction_date,
        displayValue: `-${formatINR(d.amount)}`,
        numericValue: d.amount,
        unitLabel: '₹',
        status: d.status,
        supersededById: d.superseded_by_id,
        notes: d.reason,
        createdAt: d.created_at,
      })),
    ];

    return items.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    });
  }, [db, t]);

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-6 md:p-7">
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 -top-2 text-[88px] md:text-[136px] uppercase"
        >
          MEMORY
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="micro-label text-[var(--ink-accent)]">
              WORKER → EMPLOYER → WORKSITE → JOB → LEDGER
            </p>
            <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
              {t.graph.title}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{t.graph.subtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-black/10 dark:bg-white/10 p-1 shrink-0 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('graph')}
              className={`min-h-[40px] flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                activeTab === 'graph'
                  ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                  : 'text-[var(--ink-primary)] hover:bg-white/25'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>{t.graph.graphTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`min-h-[40px] flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                activeTab === 'timeline'
                  ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                  : 'text-[var(--ink-primary)] hover:bg-white/25'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>{t.graph.timelineTab}</span>
            </button>
          </div>
        </div>
      </section>

      {activeTab === 'graph' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG Memory Graph */}
          <section className="xl:col-span-8 glass-panel rounded-[20px] p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider-color)] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmployerFilter('all');
                    setSelectedNodeId(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    employerFilter === 'all'
                      ? 'bg-[#590907] text-[#E8D2B5]'
                      : 'border border-[var(--divider-color)] text-[var(--ink-primary)] hover:bg-white/30'
                  }`}
                >
                  {t.graph.allEmployers}
                </button>
                {db.employers.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setEmployerFilter(emp.id);
                      setSelectedNodeId(`emp_${emp.id}`);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      employerFilter === emp.id
                        ? 'bg-[#590907] text-[#E8D2B5]'
                        : 'border border-[var(--divider-color)] text-[var(--ink-primary)] hover:bg-white/30'
                    }`}
                  >
                    {emp.name}
                  </button>
                ))}
              </div>
              <span className="micro-label text-[var(--ink-secondary)]">
                TAP ANY NODE TO INSPECT
              </span>
            </div>

            {db.jobs.length === 0 ? (
              <div className="py-16 text-center text-sm text-[var(--ink-secondary)]">
                {t.wages.emptyState}
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto pb-2">
                <svg
                  viewBox={`0 0 990 ${svgHeight}`}
                  className="w-full min-w-[760px] h-auto select-none"
                  role="img"
                  aria-label="Interactive worker memory graph"
                >
                  {/* Column Guides */}
                  {[
                    { x: 16, label: t.graph.workerNode },
                    { x: 175, label: t.graph.employerNode },
                    { x: 370, label: t.graph.worksiteNode },
                    { x: 565, label: t.graph.jobNode },
                    { x: 785, label: 'LEDGER NODES' },
                  ].map((col) => (
                    <text
                      key={col.x}
                      x={col.x}
                      y={18}
                      fill="currentColor"
                      opacity={0.55}
                      fontSize="10"
                      fontWeight="700"
                      letterSpacing="1.6"
                    >
                      {col.label.toUpperCase()}
                    </text>
                  ))}

                  {/* Curved Bezier Links */}
                  {edges.map((e) => {
                    const mx = (e.x1 + e.x2) / 2;
                    return (
                      <path
                        key={e.id}
                        d={`M ${e.x1} ${e.y1} C ${mx} ${e.y1}, ${mx} ${e.y2}, ${e.x2} ${e.y2}`}
                        fill="none"
                        stroke={e.dashed ? '#B45309' : '#590907'}
                        strokeOpacity={e.dashed ? 0.85 : 0.48}
                        strokeWidth={e.dashed ? 2 : 1.75}
                        strokeDasharray={e.dashed ? '5 4' : undefined}
                      />
                    );
                  })}

                  {/* Nodes */}
                  {nodes.map((node) => {
                    const isSelected = selectedNodeId === node.id;
                    let fill = 'rgba(232, 210, 181, 0.72)';
                    let stroke = '#590907';
                    let textPrimary = '#1C1917';
                    let textSecondary = '#590907';

                    if (node.accent === 'burgundy') {
                      fill = '#590907';
                      stroke = '#E8D2B5';
                      textPrimary = '#FAF2E6';
                      textSecondary = '#E8D2B5';
                    } else if (node.accent === 'olive') {
                      fill = 'rgba(45, 90, 39, 0.18)';
                      stroke = '#2D5A27';
                      textPrimary = '#1C1917';
                      textSecondary = '#2D5A27';
                    } else if (node.accent === 'amber') {
                      fill = 'rgba(180, 83, 9, 0.22)';
                      stroke = '#B45309';
                      textPrimary = '#1C1917';
                      textSecondary = '#92400E';
                    } else if (node.accent === 'crimson') {
                      fill = 'rgba(153, 27, 27, 0.20)';
                      stroke = '#991B1B';
                      textPrimary = '#1C1917';
                      textSecondary = '#991B1B';
                    }

                    const clipLabel = (str: string, max: number) =>
                      str.length > max ? `${str.slice(0, max - 1)}…` : str;

                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          width={node.w}
                          height={node.h}
                          rx={12}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelected ? 3 : 1.3}
                        />
                        <text
                          x={12}
                          y={node.h / 2 - 3}
                          fill={textPrimary}
                          fontSize="12"
                          fontWeight="700"
                        >
                          {clipLabel(node.label, node.w > 165 ? 23 : 18)}
                        </text>
                        <text
                          x={12}
                          y={node.h / 2 + 13}
                          fill={textSecondary}
                          fontSize="10"
                          fontWeight="600"
                        >
                          {clipLabel(node.sublabel, node.w > 165 ? 25 : 20)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </section>

          {/* Selected Node Inspector Panel */}
          <aside className="xl:col-span-4 glass-panel-elevated rounded-[20px] p-5 md:p-6">
            <div className="flex items-center gap-2 border-b border-[var(--divider-color)] pb-3.5">
              <Layers className="h-4 w-4 text-[var(--ink-accent)]" />
              <h2 className="font-display text-xl uppercase tracking-wide text-[var(--ink-primary)]">
                {t.graph.inspectorTitle}
              </h2>
            </div>

            {!selectedNode ? (
              <p className="mt-4 text-sm text-[var(--ink-secondary)] leading-relaxed">
                {t.graph.inspectorEmpty}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="micro-label text-[var(--ink-accent)]">{selectedNode.kind}</p>
                  <h3 className="mt-1 font-display text-2xl uppercase text-[var(--ink-primary)]">
                    {selectedNode.label}
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)]">{selectedNode.sublabel}</p>
                </div>

                {selectedJobRec && (
                  <div className="space-y-3 border-t border-[var(--divider-color)] pt-4">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[var(--ink-secondary)]">{t.wages.workdaysLogged}</p>
                        <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-primary)]">
                          {selectedJobRec.confirmedWorkdays} days
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--ink-secondary)]">{t.wages.dailyRate}</p>
                        <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-primary)]">
                          {selectedJobRec.activeAgreement
                            ? formatINR(selectedJobRec.activeAgreement.rate_amount)
                            : t.graph.missingWage}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--ink-secondary)]">{t.wages.recordedPayments}</p>
                        <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--status-olive)]">
                          {formatINR(selectedJobRec.totalPayments)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--ink-secondary)]">Recorded Balance</p>
                        <p className="mt-0.5 font-mono-num text-base font-bold text-[var(--ink-accent)]">
                          {selectedJobRec.calculatedRecordedBalance !== null
                            ? formatINR(selectedJobRec.calculatedRecordedBalance)
                            : '—'}
                        </p>
                      </div>
                    </div>

                    {selectedJobRec.hasMissingWageRate && (
                      <button
                        type="button"
                        onClick={() =>
                          onResolveMissingWage(
                            selectedJobRec.job.id,
                            selectedJobRec.employer.id,
                            selectedJobRec.employer.name,
                            selectedJobRec.job.title
                          )
                        }
                        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-4 py-2.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{t.wages.missingRateCta}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Work Events & Financial Records under this Job with Immutable Correction Action */}
                    {selectedJobWorkEvents.length > 0 && (
                      <div className="border-t border-[var(--divider-color)] pt-3">
                        <p className="micro-label text-[var(--ink-secondary)]">
                          LINKED WORK EVENTS
                        </p>
                        <div className="mt-2 space-y-2">
                          {selectedJobWorkEvents.map((we) => (
                            <div
                              key={we.id}
                              className="flex items-center justify-between gap-2 rounded-[12px] bg-white/45 dark:bg-white/5 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span
                                  className={`font-mono-num font-bold ${
                                    we.status === 'corrected' ? 'line-through opacity-60' : ''
                                  }`}
                                >
                                  {we.duration} {we.unit}
                                </span>
                                <span className="ml-2 text-[var(--ink-secondary)]">
                                  {we.event_date} · {t.statuses[we.status]}
                                </span>
                              </div>
                              {we.status === 'confirmed' && !we.superseded_by_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCorrection(
                                      'work_events',
                                      we.id,
                                      `${selectedJobRec.employer.name} · ${selectedJobRec.job.title}`,
                                      we.duration,
                                      we.unit
                                    )
                                  }
                                  className="flex items-center gap-1 font-semibold text-[var(--ink-accent)] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>{t.dashboard.correctAction}</span>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {(selectedJobPayments.length > 0 ||
                      selectedJobAdvances.length > 0 ||
                      selectedJobDeductions.length > 0) && (
                      <div className="border-t border-[var(--divider-color)] pt-3">
                        <p className="micro-label text-[var(--ink-secondary)]">
                          LINKED PAYMENTS, ADVANCES &amp; DEDUCTIONS
                        </p>
                        <div className="mt-2 space-y-2">
                          {selectedJobPayments.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-[12px] bg-white/45 dark:bg-white/5 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span
                                  className={`font-mono-num font-bold ${
                                    p.status === 'corrected' ? 'line-through opacity-60' : ''
                                  }`}
                                >
                                  {formatINR(p.amount)} ({p.method.toUpperCase()})
                                </span>
                                <span className="ml-2 text-[var(--ink-secondary)]">
                                  {p.payment_date} · {t.statuses[p.status]}
                                </span>
                              </div>
                              {p.status === 'confirmed' && !p.superseded_by_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCorrection(
                                      'payments',
                                      p.id,
                                      `${selectedJobRec.employer.name} · Payment`,
                                      p.amount,
                                      '₹'
                                    )
                                  }
                                  className="flex items-center gap-1 font-semibold text-[var(--ink-accent)] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>{t.dashboard.correctAction}</span>
                                </button>
                              )}
                            </div>
                          ))}

                          {selectedJobAdvances.map((a) => (
                            <div
                              key={a.id}
                              className="flex items-center justify-between gap-2 rounded-[12px] bg-white/45 dark:bg-white/5 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span
                                  className={`font-mono-num font-bold ${
                                    a.status === 'corrected' ? 'line-through opacity-60' : ''
                                  }`}
                                >
                                  Advance {formatINR(a.amount)}
                                </span>
                                <span className="ml-2 text-[var(--ink-secondary)]">
                                  {a.advance_date} · {t.statuses[a.status]}
                                </span>
                              </div>
                              {a.status === 'confirmed' && !a.superseded_by_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCorrection(
                                      'advances',
                                      a.id,
                                      `${selectedJobRec.employer.name} · Advance`,
                                      a.amount,
                                      '₹'
                                    )
                                  }
                                  className="flex items-center gap-1 font-semibold text-[var(--ink-accent)] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>{t.dashboard.correctAction}</span>
                                </button>
                              )}
                            </div>
                          ))}

                          {selectedJobDeductions.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between gap-2 rounded-[12px] bg-white/45 dark:bg-white/5 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span
                                  className={`font-mono-num font-bold text-[var(--status-crimson)] ${
                                    d.status === 'corrected' ? 'line-through opacity-60' : ''
                                  }`}
                                >
                                  -{formatINR(d.amount)} Deduction
                                </span>
                                <span className="ml-2 text-[var(--ink-secondary)]">
                                  {d.deduction_date} · {t.statuses[d.status]}
                                </span>
                              </div>
                              {d.status === 'confirmed' && !d.superseded_by_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCorrection(
                                      'deductions',
                                      d.id,
                                      `${selectedJobRec.employer.name} · Deduction`,
                                      d.amount,
                                      '₹'
                                    )
                                  }
                                  className="flex items-center gap-1 font-semibold text-[var(--ink-accent)] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>{t.dashboard.correctAction}</span>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedNode.kind === 'worker' && (
                  <div className="border-t border-[var(--divider-color)] pt-4 space-y-2 text-xs text-[var(--ink-secondary)]">
                    <p>Total Employers: {db.employers.length}</p>
                    <p>Total Workdays: {reconciliation.totalWorkdays}</p>
                    <p>Total Recorded Payments: {formatINR(reconciliation.totalPayments)}</p>
                    <p>
                      Calculated Recorded Balance (Worker-Reported):{' '}
                      <strong className="text-[var(--ink-accent)]">
                        {formatINR(reconciliation.calculatedRecordedBalance)}
                      </strong>
                    </p>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* Temporal Audit Timeline Tab */
        <section className="glass-panel rounded-[20px] p-6 space-y-6">
          <div className="border-b border-[var(--divider-color)] pb-4">
            <h2 className="font-display text-2xl uppercase tracking-wide text-[var(--ink-primary)]">
              {t.graph.timelineTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">{t.graph.timelineSubtitle}</p>
          </div>

          {/* Highlighted Immutable CORRECTS Records */}
          {db.corrections.length > 0 && (
            <div className="space-y-3">
              <p className="micro-label text-[var(--ink-accent)]">
                IMMUTABLE CORRECTS LINKS ({db.corrections.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {db.corrections.map((corr) => (
                  <div
                    key={corr.id}
                    className="rounded-[16px] bg-[#590907] p-4 text-[#E8D2B5] border border-[#E8D2B5]/25"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-[#E8D2B5]/80">
                      <span>CORRECTS · {corr.target_table.toUpperCase()}</span>
                      <span>{corr.created_at.slice(0, 10)}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-3 text-sm font-mono-num">
                      <span className="line-through opacity-70">{corr.old_value}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#E8D2B5]" />
                      <span className="font-bold text-[#FAF2E6]">{corr.new_value}</span>
                    </div>
                    <p className="mt-2 text-xs text-[#E8D2B5]/90">
                      {t.graph.reasonLabel}: {corr.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Revision History & Direct Immutable Correction Controls */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="micro-label text-[var(--ink-accent)]">
                FULL REVISION HISTORY — ALL CONFIRMED &amp; SUPERSEDED EVENTS ({revisionHistoryItems.length})
              </p>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                Editing creates a linked CORRECTS record &amp; recalculates balances immediately
              </span>
            </div>

            <div className="space-y-2.5">
              {revisionHistoryItems.map((item) => {
                const isSuperseded = item.status === 'corrected' || !!item.supersededById;
                const linkedCorrection = isSuperseded
                  ? db.corrections.find((c) => c.original_record_id === item.id)
                  : db.corrections.find((c) => c.new_record_id === item.id);

                // Trace immutable CORRECTS chain depth so workers see exact version lineage (v1 -> v2 -> v3)
                let versionNum = 1;
                let cursorId: string | undefined = item.id;
                const visited = new Set<string>();
                while (cursorId && !visited.has(cursorId)) {
                  visited.add(cursorId);
                  const prior = db.corrections.find((c) => c.new_record_id === cursorId);
                  if (prior) {
                    versionNum += 1;
                    cursorId = prior.original_record_id;
                  } else {
                    break;
                  }
                }
                const hasVersionChain = versionNum > 1 || isSuperseded;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[16px] border p-3.5 ${
                      isSuperseded
                        ? 'border-[var(--divider-color)] bg-black/5 dark:bg-white/5 opacity-80'
                        : 'border-[var(--glass-border)] bg-white/45 dark:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono-num font-bold text-[var(--ink-secondary)]">
                          {item.date}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--ink-accent)]">
                          {item.kindLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            isSuperseded
                              ? 'text-[var(--status-amber)]'
                              : 'text-[var(--status-olive)]'
                          }`}
                        >
                          {t.statuses[item.status]}
                        </span>
                        {hasVersionChain && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num font-bold text-[var(--ink-accent)]">
                              v{versionNum} {isSuperseded ? '(Original Preserved)' : '(Active Revision)'}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-[var(--ink-primary)] break-words">
                        <span className={isSuperseded ? 'line-through opacity-70 mr-2' : 'mr-2'}>
                          {item.displayValue}
                        </span>
                        <span className="font-normal text-[var(--ink-secondary)]">
                          {item.employerName} — {item.jobTitle}
                        </span>
                      </p>

                      {item.notes && (
                        <p className="text-xs text-[var(--ink-secondary)]">{item.notes}</p>
                      )}

                      {linkedCorrection && (
                        <p className="text-[11px] font-mono-num font-semibold text-[var(--ink-accent)]">
                          {isSuperseded
                            ? `SUPERSEDED via CORRECTS → ${linkedCorrection.new_value} (${linkedCorrection.reason})`
                            : `CORRECTS v${Math.max(1, versionNum - 1)} (${linkedCorrection.old_value} → ${linkedCorrection.new_value})`}
                        </p>
                      )}
                    </div>

                    {!isSuperseded && item.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCorrection(
                            item.table,
                            item.id,
                            `${item.employerName} · ${item.kindLabel}`,
                            item.numericValue,
                            item.unitLabel
                          )
                        }
                        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#590907] px-3.5 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-center"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t.dashboard.correctAction} →</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Chronological Audit Trail */}
          <div className="space-y-2 border-t border-[var(--divider-color)] pt-5">
            <p className="micro-label text-[var(--ink-secondary)]">
              CHRONOLOGICAL AUDIT LOG ({db.audit_logs.length})
            </p>
            <div className="divide-y divide-[var(--divider-color)]">
              {db.audit_logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-[var(--ink-accent)] shrink-0 mt-0.5" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-num font-bold text-[var(--ink-accent)]">
                          {log.action}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--ink-secondary)]">
                          {log.entity_type.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-[var(--ink-primary)]">
                        {log.summary}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)] shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
