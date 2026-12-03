import {
  Activity,
  Code2,
  Container,
  KeyRound,
  Layers,
  Package,
  Settings2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { ChatTurn, HealthIndicator, ScanRecord } from '../types';
import { AiSecurityAssistant } from './AiSecurityAssistant';
import { HealthStatusLabel } from './SeverityBadge';

interface HealthCentreViewProps {
  scan: ScanRecord | null;
  allScans: ScanRecord[];
  chatMessages: ChatTurn[];
  onChatMessagesChange: (scanId: string, nextMessages: ChatTurn[]) => void;
  onGoToScan: () => void;
  onGoToTrends: () => void;
}

const CATEGORY_ICONS: Record<HealthIndicator['category'], typeof KeyRound> = {
  Secrets: KeyRound,
  Dependencies: Package,
  Configuration: Settings2,
  Docker: Container,
  Infrastructure: Layers,
  Code: Code2,
  Overall: Activity,
};

const CATEGORY_TITLES: Record<HealthIndicator['category'], string> = {
  Secrets: 'Secret Exposure',
  Dependencies: 'Dependency Health',
  Configuration: 'Configuration Health',
  Docker: 'Container Health',
  Infrastructure: 'IaC Health',
  Code: 'Code Security',
  Overall: 'Overall Security Health',
};

export function HealthCentreView({
  scan,
  allScans,
  chatMessages,
  onChatMessagesChange,
  onGoToScan,
  onGoToTrends,
}: HealthCentreViewProps) {
  if (!scan) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <ShieldCheck className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          Security Health Centre
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Run a scan first to inspect category-by-category security health indicators.
        </p>
        <button
          type="button"
          onClick={onGoToScan}
          className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
        >
          Scan Project
        </button>
      </div>
    );
  }

  // Compute actionable health recommendations & real historical delta
  const immediateCount = scan.severityCounts.Critical + scan.severityCounts.High;
  const recommendations: string[] = [];
  if (immediateCount > 0) {
    recommendations.push(
      `${immediateCount} critical/high security issue${immediateCount > 1 ? 's' : ''} should be fixed immediately.`
    );
  } else {
    recommendations.push('No immediate critical or high-severity issues require urgent patching.');
  }

  const prevSameProject = allScans.find(
    (s) =>
      s.id !== scan.id &&
      s.projectName === scan.projectName &&
      new Date(s.createdAt).getTime() < new Date(scan.createdAt).getTime()
  );

  if (prevSameProject) {
    const currDep = scan.healthIndicators.find((h) => h.category === 'Dependencies')?.score ?? 100;
    const prevDep =
      prevSameProject.healthIndicators.find((h) => h.category === 'Dependencies')?.score ?? 100;
    const depDelta = currDep - prevDep;
    if (depDelta > 0) {
      recommendations.push(`Your dependency security improved by ${depDelta}% since the last scan.`);
    }
    const overallDelta = scan.riskScore - prevSameProject.riskScore;
    if (overallDelta > 0) {
      recommendations.push(`Overall project security score improved by +${overallDelta} points.`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Security Health Centre
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Comprehensive health status across secrets, dependencies, configuration, containers,
            IaC, and code for <span className="font-mono">{scan.projectName}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToTrends}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
        >
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>View Security Trends</span>
        </button>
      </div>

      {/* Actionable Health Recommendations */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Health Recommendations &amp; Recent Movement
        </h2>
        <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          {recommendations.map((rec) => (
            <li key={rec}>· {rec}</li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {scan.healthIndicators.map((indicator) => {
          const Icon = CATEGORY_ICONS[indicator.category];
          const barColor =
            indicator.status === 'Healthy'
              ? 'bg-emerald-500'
              : indicator.status === 'Warning'
                ? 'bg-amber-400'
                : indicator.status === 'Critical'
                  ? 'bg-rose-500'
                  : 'bg-slate-400';

          return (
            <div
              key={indicator.category}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {CATEGORY_TITLES[indicator.category]}
                  </h2>
                </div>
                <HealthStatusLabel status={indicator.status} />
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {indicator.status === 'Not Applicable' ? 'N/A' : `${indicator.score}/100`}
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {indicator.issuesCount} active issue{indicator.issuesCount === 1 ? '' : 's'}
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className={`h-full ${barColor}`} style={{ width: `${indicator.score}%` }} />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {indicator.summary}
              </p>
            </div>
          );
        })}
      </div>

      {/* Embedded AI Security Assistant */}
      <AiSecurityAssistant
        scan={scan}
        messages={chatMessages}
        onMessagesChange={onChatMessagesChange}
        title="Security Health AI Advisor"
        subtitle="Ask why any security category scored this way or what to remediate next."
      />
    </div>
  );
}
