import { ArrowRight, CheckCircle2, GitCompare, PlusCircle, RefreshCw, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Finding, ScanRecord } from '../types';
import { DeploymentGateBadge, SeverityText } from './SeverityBadge';

interface CompareScansViewProps {
  scans: ScanRecord[];
  preferredCurrentId?: string | null;
  onRunHardenedDemo: () => void;
  onGoToScan: () => void;
}

function findingSignature(f: Finding): string {
  return `${f.category}::${f.title}::${f.file}`;
}

export function CompareScansView({
  scans,
  preferredCurrentId,
  onRunHardenedDemo,
  onGoToScan,
}: CompareScansViewProps) {
  const [previousId, setPreviousId] = useState<string>('');
  const [currentId, setCurrentId] = useState<string>('');

  useEffect(() => {
    if (scans.length >= 2) {
      const targetCurrent =
        (preferredCurrentId && scans.find((s) => s.id === preferredCurrentId)) || scans[0];
      const sameProjectPrev = scans.find(
        (s) => s.id !== targetCurrent.id && s.projectName === targetCurrent.projectName
      );
      const fallbackPrev = sameProjectPrev || scans.find((s) => s.id !== targetCurrent.id) || scans[1];
      setCurrentId(targetCurrent.id);
      setPreviousId(fallbackPrev.id);
    } else if (scans.length === 1) {
      setCurrentId(scans[0].id);
      setPreviousId(scans[0].id);
    }
  }, [scans, preferredCurrentId]);

  const previousScan = scans.find((s) => s.id === previousId) || null;
  const currentScan = scans.find((s) => s.id === currentId) || null;

  const diff = useMemo(() => {
    if (!previousScan || !currentScan) return null;

    const prevMap = new Map<string, Finding>();
    previousScan.findings
      .filter((f) => !f.suppressed)
      .forEach((f) => prevMap.set(findingSignature(f), f));

    const currMap = new Map<string, Finding>();
    currentScan.findings
      .filter((f) => !f.suppressed)
      .forEach((f) => currMap.set(findingSignature(f), f));

    const fixedIssues: Finding[] = [];
    const remainingIssues: Finding[] = [];
    const newIssues: Finding[] = [];

    prevMap.forEach((f, sig) => {
      if (!currMap.has(sig)) {
        fixedIssues.push(f);
      } else {
        remainingIssues.push(currMap.get(sig)!);
      }
    });

    currMap.forEach((f, sig) => {
      if (!prevMap.has(sig)) {
        newIssues.push(f);
      }
    });

    const scoreDelta = currentScan.riskScore - previousScan.riskScore;
    return {
      scoreDelta,
      fixedIssues,
      remainingIssues,
      newIssues,
    };
  }, [previousScan, currentScan]);

  if (scans.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <GitCompare className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          Compare Scans
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Run at least two project scans to compare vulnerabilities and risk score improvements.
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

  if (scans.length === 1) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-[#0D1320]">
        <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Run a Re-scan to Compare Before vs. After
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          You currently have 1 scan recorded ({scans[0].projectName}, Score: {scans[0].riskScore}
          /100). Upload a patched ZIP, scan another commit, or run our Hardened Demo Re-scan to see
          side-by-side remediation deltas.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onRunHardenedDemo}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run Hardened Demo Re-scan</span>
          </button>
          <button
            type="button"
            onClick={onGoToScan}
            className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-slate-400 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500"
          >
            Upload New Project Version
          </button>
        </div>
      </div>
    );
  }

  const trendScans = [...scans].slice(0, 6).reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Compare Scans (Before vs. After)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track fixed vulnerabilities, new regressions, and overall security score improvement.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunHardenedDemo}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-sky-700 hover:border-sky-500/60 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Re-scan Hardened Build</span>
        </button>
      </div>

      {/* Scan Selectors */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2 dark:border-slate-800 dark:bg-[#0D1320]">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Previous Scan (Baseline)
          </label>
          <select
            value={previousId}
            onChange={(e) => setPreviousId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
          >
            {scans.map((s) => (
              <option key={s.id} value={s.id}>
                {s.projectName} · {s.riskScore}/100 · {new Date(s.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Current Scan (Target)
          </label>
          <select
            value={currentId}
            onChange={(e) => setCurrentId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
          >
            {scans.map((s) => (
              <option key={s.id} value={s.id}>
                {s.projectName} · {s.riskScore}/100 · {new Date(s.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {previousScan && currentScan && diff && (
        <>
          {/* Score Improvement & Severity Deltas */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0D1320]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Security Score Delta
              </p>
              <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#080B12]">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Previous Scan</span>
                  <p className="mt-1 font-mono text-3xl font-bold text-slate-700 tabular-nums dark:text-slate-300">
                    {previousScan.riskScore}
                    <span className="text-xs text-slate-500">/100</span>
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <div className="text-right">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Current Scan</span>
                  <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {currentScan.riskScore}
                    <span className="text-xs text-slate-500">/100</span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <TrendingUp
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  Improvement
                </span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    diff.scoreDelta > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : diff.scoreDelta < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {diff.scoreDelta > 0 ? `+${diff.scoreDelta}` : diff.scoreDelta} pts
                </span>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                  Current Deployment Readiness
                </p>
                <DeploymentGateBadge status={currentScan.deploymentStatus} />
              </div>
            </div>

            {/* Severity Transition Bars & History Trend */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0D1320]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Severity Transitions &amp; Trend
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['Critical', 'High', 'Medium', 'Low'] as const).map((sev) => {
                  const prevVal = previousScan.severityCounts[sev];
                  const currVal = currentScan.severityCounts[sev];
                  const improved = currVal < prevVal;
                  return (
                    <div
                      key={sev}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#080B12]"
                    >
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{sev}</p>
                      <p className="mt-1.5 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
                        {prevVal} <span className="text-slate-400">→</span>{' '}
                        <span
                          className={
                            improved
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                          }
                        >
                          {currVal}
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Vulnerability Score Trend Chart */}
              <div className="mt-6">
                <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                  Recent Risk Score Trend (0–100)
                </p>
                <div className="flex h-28 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 pt-4 pb-2 dark:border-slate-800 dark:bg-[#080B12]">
                  {trendScans.map((ts) => {
                    const barColor =
                      ts.riskScore >= 80
                        ? 'bg-emerald-500'
                        : ts.riskScore >= 55
                          ? 'bg-amber-400'
                          : 'bg-rose-500';
                    return (
                      <div key={ts.id} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-700 tabular-nums dark:text-slate-300">
                          {ts.riskScore}
                        </span>
                        <div className="flex h-16 w-full items-end justify-center">
                          <div
                            className={`w-full max-w-[36px] rounded-t ${barColor}`}
                            style={{ height: `${Math.max(12, ts.riskScore)}%` }}
                          />
                        </div>
                        <span className="max-w-[70px] truncate font-mono text-[10px] text-slate-500">
                          {new Date(ts.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Itemized Diff Lists */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
              <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Fixed Issues ({diff.fixedIssues.length})
              </h3>
              <div className="mt-4 max-h-[320px] space-y-2.5 overflow-y-auto">
                {diff.fixedIssues.length === 0 ? (
                  <p className="text-xs text-slate-500">No findings resolved between these scans.</p>
                ) : (
                  diff.fixedIssues.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs"
                    >
                      <SeverityText severity={f.severity} />
                      <p className="mt-1 font-medium text-slate-900 dark:text-white">{f.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {f.file}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
              <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-rose-700 dark:text-rose-300">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                New Issues ({diff.newIssues.length})
              </h3>
              <div className="mt-4 max-h-[320px] space-y-2.5 overflow-y-auto">
                {diff.newIssues.length === 0 ? (
                  <p className="text-xs text-slate-500">No new vulnerabilities introduced.</p>
                ) : (
                  diff.newIssues.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-xs"
                    >
                      <SeverityText severity={f.severity} />
                      <p className="mt-1 font-medium text-slate-900 dark:text-white">{f.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {f.file}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
              <h3 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                Unresolved Issues ({diff.remainingIssues.length})
              </h3>
              <div className="mt-4 max-h-[320px] space-y-2.5 overflow-y-auto">
                {diff.remainingIssues.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    All previously detected findings were fixed.
                  </p>
                ) : (
                  diff.remainingIssues.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-[#080B12]"
                    >
                      <SeverityText severity={f.severity} />
                      <p className="mt-1 font-medium text-slate-900 dark:text-white">{f.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {f.file}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
