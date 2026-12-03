import { FileText, GitCompare, History, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ScanRecord } from '../types';
import { DeploymentGateBadge } from './SeverityBadge';

interface ScanHistoryViewProps {
  scans: ScanRecord[];
  activeScanId: string | null;
  onViewReport: (scan: ScanRecord) => void;
  onOpenDashboard: (scan: ScanRecord) => void;
  onCompareWithPrevious: (currentScanId: string) => void;
  onRescan: (scan: ScanRecord) => void;
  onDeleteScan: (scanId: string) => Promise<void>;
  onNewScan: () => void;
}

export function ScanHistoryView({
  scans,
  activeScanId,
  onViewReport,
  onOpenDashboard,
  onCompareWithPrevious,
  onRescan,
  onDeleteScan,
  onNewScan,
}: ScanHistoryViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDelete = async (scanId: string) => {
    setDeletingId(scanId);
    try {
      await onDeleteScan(scanId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Scan History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Review past pre-deployment security scans, open full audit reports, compare revisions, or
            trigger a re-scan. Scans are retained unless you explicitly delete them.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewScan}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Scan</span>
        </button>
      </div>

      {scans.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
          <History className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
            No Scans Recorded
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Run a project scan to build your security audit timeline.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium text-right">Score</th>
                  <th className="px-4 py-3 font-medium text-right">Critical</th>
                  <th className="px-4 py-3 font-medium text-right">High</th>
                  <th className="px-4 py-3 font-medium text-right">Medium</th>
                  <th className="px-4 py-3 font-medium text-right">Low</th>
                  <th className="px-4 py-3 font-medium">Deployment Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {scans.map((s) => (
                  <tr
                    key={s.id}
                    className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/30 ${
                      s.id === activeScanId ? 'bg-sky-500/5' : ''
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenDashboard(s)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {s.projectName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {s.sourceRef}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {new Date(s.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums dark:text-white">
                      {s.riskScore}/100
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                      {s.severityCounts.Critical}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-orange-600 tabular-nums dark:text-orange-400">
                      {s.severityCounts.High}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-amber-600 tabular-nums dark:text-amber-300">
                      {s.severityCounts.Medium}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-sky-600 tabular-nums dark:text-sky-400">
                      {s.severityCounts.Low}
                    </td>
                    <td className="px-4 py-3.5">
                      <DeploymentGateBadge status={s.deploymentStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {confirmDeleteId === s.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === s.id}
                            onClick={() => void handleConfirmDelete(s.id)}
                            className="rounded border border-rose-500/40 bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === s.id ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewReport(s)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-500/60 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-white"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            <span>View Report</span>
                          </button>
                          {scans.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => onCompareWithPrevious(s.id)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-sky-700 hover:border-sky-500/60 hover:text-sky-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:text-white"
                            >
                              <GitCompare className="h-3 w-3" aria-hidden="true" />
                              <span>Compare</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRescan(s)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:border-emerald-500/60 hover:text-emerald-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300 dark:hover:text-white"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>Re-scan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.id)}
                            title="Delete scan record"
                            aria-label={`Delete scan ${s.projectName}`}
                            className="inline-flex items-center rounded border border-slate-300 bg-white p-1.5 text-slate-500 hover:border-rose-500/50 hover:text-rose-600 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
