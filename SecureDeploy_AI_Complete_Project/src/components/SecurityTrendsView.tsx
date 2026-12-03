import { TrendingUp } from 'lucide-react';
import type { ScanRecord } from '../types';

interface SecurityTrendsViewProps {
  scans: ScanRecord[];
  onGoToScan: () => void;
}

export function SecurityTrendsView({ scans, onGoToScan }: SecurityTrendsViewProps) {
  if (scans.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <TrendingUp className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          Security Trends
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Run project scans over time to visualize security score and vulnerability trends.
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

  const ordered = [...scans].slice(0, 8).reverse();

  // Compute Fixed Issues Over Time relative to previous scan in timeline
  const fixedOverTime = ordered.map((s, idx) => {
    if (idx === 0) return { label: s.projectName, date: s.createdAt, value: 0 };
    const prev = ordered[idx - 1];
    const prevSigs = new Set(
      prev.findings.filter((f) => !f.suppressed).map((f) => `${f.category}::${f.title}::${f.file}`)
    );
    const currSigs = new Set(
      s.findings.filter((f) => !f.suppressed).map((f) => `${f.category}::${f.title}::${f.file}`)
    );
    let fixed = 0;
    prevSigs.forEach((sig) => {
      if (!currSigs.has(sig)) fixed += 1;
    });
    return { label: s.projectName, date: s.createdAt, value: fixed };
  });

  const maxCrit = Math.max(1, ...ordered.map((s) => s.severityCounts.Critical));
  const maxHigh = Math.max(1, ...ordered.map((s) => s.severityCounts.High));
  const maxFixed = Math.max(1, ...fixedOverTime.map((f) => f.value));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Security Trends
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Historical security progression across your last {ordered.length} scans.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Security Score Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Security Score Over Time (0–100)
          </h2>
          <div className="mt-5 flex h-40 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 pt-6 pb-3 dark:border-slate-800 dark:bg-[#080B12]">
            {ordered.map((s) => {
              const barColor =
                s.riskScore >= 80
                  ? 'bg-emerald-500'
                  : s.riskScore >= 55
                    ? 'bg-amber-400'
                    : 'bg-rose-500';
              return (
                <div key={s.id} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {s.riskScore}
                  </span>
                  <div className="flex h-24 w-full items-end justify-center">
                    <div
                      className={`w-full max-w-[36px] rounded-t ${barColor}`}
                      style={{ height: `${Math.max(10, s.riskScore)}%` }}
                    />
                  </div>
                  <span className="max-w-[70px] truncate font-mono text-[10px] text-slate-500">
                    {new Date(s.createdAt).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Critical Vulnerabilities Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Critical Vulnerabilities Over Time
          </h2>
          <div className="mt-5 flex h-40 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 pt-6 pb-3 dark:border-slate-800 dark:bg-[#080B12]">
            {ordered.map((s) => (
              <div key={s.id} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {s.severityCounts.Critical}
                </span>
                <div className="flex h-24 w-full items-end justify-center">
                  <div
                    className="w-full max-w-[36px] rounded-t bg-rose-500"
                    style={{
                      height: `${
                        s.severityCounts.Critical === 0
                          ? 6
                          : Math.round((s.severityCounts.Critical / maxCrit) * 100)
                      }%`,
                    }}
                  />
                </div>
                <span className="max-w-[70px] truncate font-mono text-[10px] text-slate-500">
                  {new Date(s.createdAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. High Vulnerabilities Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            High Vulnerabilities Over Time
          </h2>
          <div className="mt-5 flex h-40 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 pt-6 pb-3 dark:border-slate-800 dark:bg-[#080B12]">
            {ordered.map((s) => (
              <div key={s.id} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                  {s.severityCounts.High}
                </span>
                <div className="flex h-24 w-full items-end justify-center">
                  <div
                    className="w-full max-w-[36px] rounded-t bg-orange-500"
                    style={{
                      height: `${
                        s.severityCounts.High === 0
                          ? 6
                          : Math.round((s.severityCounts.High / maxHigh) * 100)
                      }%`,
                    }}
                  />
                </div>
                <span className="max-w-[70px] truncate font-mono text-[10px] text-slate-500">
                  {new Date(s.createdAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Fixed Issues Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Fixed Issues Between Scans
          </h2>
          <div className="mt-5 flex h-40 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 pt-6 pb-3 dark:border-slate-800 dark:bg-[#080B12]">
            {fixedOverTime.map((item, idx) => (
              <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {item.value}
                </span>
                <div className="flex h-24 w-full items-end justify-center">
                  <div
                    className="w-full max-w-[36px] rounded-t bg-emerald-500"
                    style={{
                      height: `${item.value === 0 ? 6 : Math.round((item.value / maxFixed) * 100)}%`,
                    }}
                  />
                </div>
                <span className="max-w-[70px] truncate font-mono text-[10px] text-slate-500">
                  {new Date(item.date).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
