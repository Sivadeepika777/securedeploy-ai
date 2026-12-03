import {
  AlertTriangle,
  Bot,
  ChevronRight,
  Clock,
  EyeOff,
  FileCode2,
  GitCompare,
  Layers,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type { ChatTurn, Finding, ScanRecord, Severity } from '../types';
import { AiSecurityAssistant } from './AiSecurityAssistant';
import { DeploymentGateBadge, SeverityText } from './SeverityBadge';

interface SecurityDashboardViewProps {
  scan: ScanRecord | null;
  allScans: ScanRecord[];
  chatMessages: ChatTurn[];
  onChatMessagesChange: (scanId: string, nextMessages: ChatTurn[]) => void;
  onUpdateScan: (updated: ScanRecord) => void;
  onStartNewScan: () => void;
  onQuickRescanDemo: () => void;
  onNavigateCompare: () => void;
  onNavigatePolicy: () => void;
  onNavigateTrends: () => void;
  onOpenFloatingAi?: (finding?: Finding | null, prompt?: string) => void;
}

export function SecurityDashboardView({
  scan,
  allScans,
  chatMessages,
  onChatMessagesChange,
  onUpdateScan,
  onStartNewScan,
  onQuickRescanDemo,
  onNavigateCompare,
  onNavigatePolicy,
  onNavigateTrends,
  onOpenFloatingAi,
}: SecurityDashboardViewProps) {
  const [innerTab, setInnerTab] = useState<'findings' | 'fixes' | 'assistant'>('findings');
  const [severityFilter, setSeverityFilter] = useState<'All' | 'Blocking' | Severity>('All');
  const [showSuppressed, setShowSuppressed] = useState(false);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [focusedFindingForAi, setFocusedFindingForAi] = useState<Finding | null>(null);
  const [queuedAiPrompt, setQueuedAiPrompt] = useState<string | null>(null);

  // Suppression modal/inline state
  const [suppressingId, setSuppressingId] = useState<string | null>(null);
  const [suppressionType, setSuppressionType] = useState<'False Positive' | 'Ignore for Project'>(
    'False Positive'
  );
  const [suppressionReason, setSuppressionReason] = useState('');
  const [suppressError, setSuppressError] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const activeFindings = useMemo(
    () => (scan ? scan.findings.filter((f) => !f.suppressed) : []),
    [scan]
  );

  const suppressedFindings = useMemo(
    () => (scan ? scan.findings.filter((f) => f.suppressed) : []),
    [scan]
  );

  const filteredFindings = useMemo(() => {
    const base = showSuppressed ? suppressedFindings : activeFindings;
    if (severityFilter === 'All') return base;
    if (severityFilter === 'Blocking') {
      return base.filter(
        (f) => (f.severity === 'Critical' || f.severity === 'High') && f.status !== 'Resolved'
      );
    }
    return base.filter((f) => f.severity === severityFilter);
  }, [showSuppressed, suppressedFindings, activeFindings, severityFilter]);

  const selectedFinding: Finding | null = useMemo(() => {
    if (!scan || scan.findings.length === 0) return null;
    return (
      filteredFindings.find((f) => f.id === selectedFindingId) ||
      filteredFindings[0] ||
      scan.findings[0]
    );
  }, [scan, selectedFindingId, filteredFindings]);

  if (!scan) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <ShieldCheck className="h-12 w-12 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
          No Security Scans Yet
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Upload a project ZIP archive, enter a public GitHub repository URL, or run the built-in
          vulnerable Demo Project to view your Security Dashboard.
        </p>
        <button
          type="button"
          onClick={onStartNewScan}
          className="mt-6 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
        >
          Scan Your First Project
        </button>
      </div>
    );
  }

  const scoreColor =
    scan.riskScore >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : scan.riskScore >= 55
        ? 'text-amber-600 dark:text-amber-300'
        : 'text-rose-600 dark:text-rose-400';

  const barColor =
    scan.riskScore >= 80
      ? 'bg-emerald-500'
      : scan.riskScore >= 55
        ? 'bg-amber-400'
        : 'bg-rose-500';

  const categoryBreakdown = scan.healthIndicators.filter((h) => h.category !== 'Overall');

  const handleFindingStatusChange = async (findingId: string, status: Finding['status']) => {
    try {
      const res = await api.updateFindingStatus(scan.id, findingId, status);
      onUpdateScan(res.scan);
    } catch {
      // ignore transient error
    }
  };

  const handleSuppressSubmit = async (findingId: string) => {
    setSuppressError(null);
    if (suppressionReason.trim().length < 5) {
      setSuppressError('Please enter a reason (at least 5 characters) before suppressing.');
      return;
    }
    try {
      const res = await api.suppressFinding(
        scan.id,
        findingId,
        suppressionType,
        suppressionReason.trim()
      );
      onUpdateScan(res.scan);
      setSuppressingId(null);
      setSuppressionReason('');
    } catch (err) {
      setSuppressError(err instanceof Error ? err.message : 'Unable to suppress finding.');
    }
  };

  const handleRestoreFinding = async (findingId: string) => {
    try {
      const res = await api.restoreFinding(scan.id, findingId);
      onUpdateScan(res.scan);
    } catch {
      // ignore
    }
  };

  const handleRegenerateSummary = async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await api.generateScanSummary(scan.id);
      onUpdateScan({ ...scan, aiSummary: res.aiSummary });
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to refresh AI summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleViewBlockingIssues = () => {
    setShowSuppressed(false);
    setSeverityFilter('Blocking');
    setInnerTab('findings');
  };

  const rankedFixFirst = activeFindings.filter(
    (f) => f.priority === 'Fix First' && f.status !== 'Resolved'
  );
  const rankedFixNext = activeFindings.filter(
    (f) => f.priority === 'Fix Next' && f.status !== 'Resolved'
  );
  const rankedReview = activeFindings.filter(
    (f) => f.priority === 'Review' && f.status !== 'Resolved'
  );

  return (
    <div className="space-y-6">
      {/* Demo Mode Disclosure Banner */}
      {scan.sourceType === 'demo' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              <strong>Demo Mode Dataset:</strong> Results below come from our intentionally
              vulnerable sample project (<span className="font-mono">{scan.sourceRef}</span>) to
              demonstrate scanner capabilities.
            </span>
          </div>
          <button
            type="button"
            onClick={onStartNewScan}
            className="font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer"
          >
            Scan Your Own Code
          </button>
        </div>
      )}

      {/* Top Overview Row: Overall Score + Deployment Readiness + Severity Counters */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Overall Security Score
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className={`font-mono text-4xl font-bold tabular-nums ${scoreColor}`}>
                  {scan.riskScore}
                </span>
                <span className="font-mono text-sm text-slate-500">/ 100</span>
              </div>
            </div>
            <DeploymentGateBadge status={scan.deploymentStatus} />
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className={`h-full ${barColor}`} style={{ width: `${scan.riskScore}%` }} />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {scan.deploymentReason}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              {scan.deploymentStatus !== 'READY TO DEPLOY' && (
                <button
                  type="button"
                  onClick={handleViewBlockingIssues}
                  className="rounded-md bg-rose-600/15 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-600/25 dark:text-rose-300 cursor-pointer"
                >
                  View Blocking Issues
                </button>
              )}
              <button
                type="button"
                onClick={onNavigatePolicy}
                className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                Edit Security Policy
              </button>
            </div>
            <div className="flex items-center gap-3">
              {scan.sourceType === 'demo' && (
                <button
                  type="button"
                  onClick={onQuickRescanDemo}
                  className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-500 dark:text-sky-400 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-scan Patched</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateCompare}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Compare</span>
              </button>
            </div>
          </div>
        </div>

        {/* Severity Counters + Telemetry */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {scan.projectName}
                </h2>
                <button
                  type="button"
                  onClick={onStartNewScan}
                  className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-500 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Quick Scan
                </button>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {new Date(scan.createdAt).toLocaleString()}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(
                [
                  [
                    'Critical',
                    scan.severityCounts.Critical,
                    'text-rose-600 dark:text-rose-400 border-rose-500/30',
                  ],
                  [
                    'High',
                    scan.severityCounts.High,
                    'text-orange-600 dark:text-orange-400 border-orange-500/30',
                  ],
                  [
                    'Medium',
                    scan.severityCounts.Medium,
                    'text-amber-600 dark:text-amber-300 border-amber-500/30',
                  ],
                  [
                    'Low',
                    scan.severityCounts.Low,
                    'text-sky-600 dark:text-sky-300 border-sky-500/30',
                  ],
                  [
                    'Informational',
                    scan.severityCounts.Informational,
                    'text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
                  ],
                ] as const
              ).map(([label, count, colorClass]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setShowSuppressed(false);
                    setInnerTab('findings');
                    setSeverityFilter(severityFilter === label ? 'All' : label);
                  }}
                  className={`rounded-lg border bg-slate-50 p-3 text-left transition-colors hover:border-slate-400 dark:bg-[#080B12] dark:hover:border-slate-500 cursor-pointer ${colorClass}`}
                >
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{count}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 sm:grid-cols-4">
            <div>
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                Files Scanned
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {scan.filesScanned}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Dependencies
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {scan.dependenciesScanned}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Checks Run
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {scan.checksPerformed}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Duration
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {scan.durationMs} ms
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 6-Category Security Score Breakdown + AI Security Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Category Score Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Security Score Breakdown
            </h3>
            <button
              type="button"
              onClick={onNavigateTrends}
              className="inline-flex items-center gap-1 text-xs text-sky-600 hover:text-sky-500 dark:text-sky-400 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Trends ({allScans.length} scans)</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {categoryBreakdown.map((cat) => {
              const labelMap: Record<string, string> = {
                Secrets: 'Secret Security',
                Dependencies: 'Dependency Security',
                Configuration: 'Configuration Security',
                Docker: 'Docker Security',
                Infrastructure: 'IaC Security',
                Code: 'Code Security',
              };
              const fillColor =
                cat.status === 'Healthy'
                  ? 'bg-emerald-500'
                  : cat.status === 'Warning'
                    ? 'bg-amber-400'
                    : cat.status === 'Critical'
                      ? 'bg-rose-500'
                      : 'bg-slate-400';

              return (
                <div
                  key={cat.category}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#080B12]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {labelMap[cat.category] || cat.category}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {cat.status === 'Not Applicable' ? 'N/A' : `${cat.score}`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div className={`h-full ${fillColor}`} style={{ width: `${cat.score}%` }} />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {cat.status === 'Not Applicable'
                      ? 'No files detected'
                      : `${cat.issuesCount} active issue${cat.issuesCount === 1 ? '' : 's'}`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Security Summary Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  AI Security Summary
                </h3>
              </div>
              <button
                type="button"
                disabled={summaryLoading}
                onClick={() => void handleRegenerateSummary()}
                className="text-xs font-medium text-sky-600 hover:text-sky-500 disabled:opacity-50 dark:text-sky-400 cursor-pointer"
              >
                {summaryLoading ? 'Generating...' : 'Refresh with Gemini'}
              </button>
            </div>

            <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {scan.aiSummary ||
                `Your project has a security score of ${scan.riskScore}/100 with ${scan.severityCounts.Critical} critical and ${scan.severityCounts.High} high severity findings.`}
            </p>
            {summaryError && (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{summaryError}</p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              Top ranked fix:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {rankedFixFirst[0]?.title || 'None pending'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                if (onOpenFloatingAi) {
                  onOpenFloatingAi(null);
                } else {
                  setInnerTab('assistant');
                }
              }}
              className="font-semibold text-sky-600 hover:text-sky-500 dark:text-sky-400 whitespace-nowrap cursor-pointer"
            >
              Open AI Assistant
            </button>
          </div>
        </div>
      </div>

      {/* Sub-view Segmented Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0D1320]">
          <button
            type="button"
            onClick={() => setInnerTab('findings')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              innerTab === 'findings'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Findings ({activeFindings.length})
          </button>
          <button
            type="button"
            onClick={() => setInnerTab('fixes')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              innerTab === 'fixes'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Fix Priority Engine ({rankedFixFirst.length} Fix First)
          </button>
          <button
            type="button"
            onClick={() => setInnerTab('assistant')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              innerTab === 'assistant'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            AI Security Assistant
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pre-deployment findings are automated review recommendations, not a guarantee of complete
          security.
        </p>
      </div>

      {/* Findings + Split Details Inspector */}
      {innerTab === 'findings' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSuppressed(false)}
                  className={`rounded px-2 py-1 text-xs font-semibold cursor-pointer ${
                    !showSuppressed
                      ? 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Active ({activeFindings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowSuppressed(true)}
                  className={`rounded px-2 py-1 text-xs font-semibold cursor-pointer ${
                    showSuppressed
                      ? 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Suppressed ({suppressedFindings.length})
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {(['All', 'Blocking', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      severityFilter === sev
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[560px] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800/80">
              {filteredFindings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {showSuppressed
                    ? 'No findings have been suppressed or marked as false positives.'
                    : 'No findings match the selected severity filter.'}
                </div>
              ) : (
                filteredFindings.map((finding) => {
                  const isActive = selectedFinding?.id === finding.id;
                  return (
                    <button
                      key={finding.id}
                      type="button"
                      onClick={() => {
                        setSelectedFindingId(finding.id);
                        setSuppressingId(null);
                      }}
                      className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-sky-50 dark:bg-slate-800/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {finding.priorityRank && !finding.suppressed && (
                            <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              #{finding.priorityRank}
                            </span>
                          )}
                          <SeverityText severity={finding.severity} />
                          <span className="text-slate-400 dark:text-slate-600">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {finding.type || finding.category}
                          </span>
                          <span className="text-slate-400 dark:text-slate-600">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {finding.suppressed ? finding.suppressionType : finding.status}
                          </span>
                        </div>
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {finding.title}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {finding.file}
                          {finding.line ? `:${finding.line}` : ''}
                        </p>
                      </div>
                      <ChevronRight
                        className="mt-1 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Vulnerability Detail Inspector */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-6">
            {selectedFinding ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <SeverityText severity={selectedFinding.severity} />
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {selectedFinding.category}
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {selectedFinding.priority}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {selectedFinding.title}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-sky-600 dark:text-sky-300">
                      File: {selectedFinding.file}
                      {selectedFinding.line ? ` · Line ${selectedFinding.line}` : ''}
                    </p>
                  </div>

                  {!selectedFinding.suppressed ? (
                    <select
                      aria-label="Finding status"
                      value={selectedFinding.status}
                      onChange={(e) =>
                        void handleFindingStatusChange(
                          selectedFinding.id,
                          e.target.value as Finding['status']
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                    >
                      <option value="Open">Open</option>
                      <option value="Acknowledged">Acknowledged</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRestoreFinding(selectedFinding.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore Finding</span>
                    </button>
                  )}
                </div>

                {selectedFinding.suppressed && (
                  <div className="rounded-lg border border-slate-300 bg-slate-100 p-3.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <p className="font-semibold">
                      Suppressed as {selectedFinding.suppressionType}
                    </p>
                    <p className="mt-1">Reason: {selectedFinding.suppressionReason}</p>
                  </div>
                )}

                {selectedFinding.priorityReason && !selectedFinding.suppressed && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-300">
                    <strong>Priority #{selectedFinding.priorityRank}:</strong>{' '}
                    {selectedFinding.priorityReason}
                  </div>
                )}

                {selectedFinding.snippet && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Detected Code / Entry
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-amber-200 dark:border-slate-800 dark:bg-[#080B12]">
                      {selectedFinding.snippet}
                    </pre>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Detected Issue
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedFinding.detectedIssue}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Why Is This Dangerous?
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedFinding.whyDangerous}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Potential Impact
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedFinding.potentialImpact}
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Recommended Fix
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {selectedFinding.recommendedFix}
                  </p>
                </div>

                {/* Suppression Inline Workflow */}
                {!selectedFinding.suppressed && suppressingId === selectedFinding.id && (
                  <div className="space-y-3 rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-[#080B12]">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Suppress Finding (Preserved in Audit History)
                    </p>
                    <div className="flex gap-3">
                      {(['False Positive', 'Ignore for Project'] as const).map((opt) => (
                        <label key={opt} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <input
                            type="radio"
                            name="suppressionType"
                            checked={suppressionType === opt}
                            onChange={() => setSuppressionType(opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={suppressionReason}
                      onChange={(e) => setSuppressionReason(e.target.value)}
                      placeholder="Required justification (e.g., Test fixture key, non-routable VPC)"
                      className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#0D1320] dark:text-white"
                    />
                    {suppressError && (
                      <p className="text-rose-600 dark:text-rose-400">{suppressError}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSuppressSubmit(selectedFinding.id)}
                        className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white dark:bg-sky-600 cursor-pointer"
                      >
                        Confirm Suppression
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSuppressingId(null);
                          setSuppressError(null);
                        }}
                        className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Ref: {selectedFinding.reference}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {!selectedFinding.suppressed && (
                      <button
                        type="button"
                        onClick={() => {
                          setSuppressingId(selectedFinding.id);
                          setSuppressError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>False Positive / Ignore</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const prompt = `Explain why "${selectedFinding.title}" in ${selectedFinding.file}${
                          selectedFinding.line ? ` (line ${selectedFinding.line})` : ''
                        } is dangerous, show a safer approach, and explain how to verify the fix.`;
                        if (onOpenFloatingAi) {
                          onOpenFloatingAi(selectedFinding, prompt);
                        } else {
                          setFocusedFindingForAi(selectedFinding);
                          setQueuedAiPrompt(prompt);
                          setInnerTab('assistant');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ask AI about this vulnerability</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[280px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Select a finding to inspect vulnerability details and remediation guidance.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fix Priority Engine */}
      {innerTab === 'fixes' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              FIX FIRST — Ranked Remediation Queue
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ranked automatically by severity (Critical → High → Medium → Low), exploitability,
              affected component, exposure, and potential impact.
            </p>
            <div className="mt-4 space-y-3">
              {rankedFixFirst.length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  No Critical or High priority fixes pending.
                </p>
              ) : (
                rankedFixFirst.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#080B12]"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                          {idx + 1}.
                        </span>
                        <SeverityText severity={item.severity} />
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {item.file}
                          {item.line ? `:${item.line}` : ''}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <strong>Priority Reason:</strong> {item.priorityReason}
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">
                        <strong>Fix:</strong> {item.recommendedFix}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const prompt = `How do I fix "${item.title}" in ${item.file}? Give a safer approach and verification steps.`;
                        if (onOpenFloatingAi) {
                          onOpenFloatingAi(item, prompt);
                        } else {
                          setFocusedFindingForAi(item);
                          setQueuedAiPrompt(prompt);
                          setInnerTab('assistant');
                        }
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      Ask AI about this vulnerability
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {[
              {
                title: 'Fix Next (Medium)',
                items: rankedFixNext,
                emptyText: 'No Medium priority fixes pending.',
              },
              {
                title: 'Review (Low & Informational)',
                items: rankedReview,
                emptyText: 'No Low or Informational items flagged.',
              },
            ].map((bucket) => (
              <div
                key={bucket.title}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]"
              >
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {bucket.title}
                </h4>
                <div className="mt-4 space-y-3">
                  {bucket.items.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{bucket.emptyText}</p>
                  ) : (
                    bucket.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#080B12]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <SeverityText severity={item.severity} />
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.file}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {item.recommendedFix}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grounded AI Security Assistant */}
      {innerTab === 'assistant' && (
        <AiSecurityAssistant
          scan={scan}
          messages={chatMessages}
          onMessagesChange={onChatMessagesChange}
          focusedFinding={focusedFindingForAi}
          onClearFocusedFinding={() => setFocusedFindingForAi(null)}
          initialPrompt={queuedAiPrompt}
          onPromptConsumed={() => setQueuedAiPrompt(null)}
        />
      )}
    </div>
  );
}
