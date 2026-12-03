import { jsPDF } from 'jspdf';
import { Download, FileJson, FileText, GitCompare, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { ScanRecord, SecurityReportPayload } from '../types';
import { DeploymentGateBadge, HealthStatusLabel, SeverityText } from './SeverityBadge';

interface SecurityReportViewProps {
  scan: ScanRecord | null;
  onGoToScan: () => void;
}

export function SecurityReportView({ scan, onGoToScan }: SecurityReportViewProps) {
  const [report, setReport] = useState<SecurityReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scan) {
      setReport(null);
      return;
    }
    setLoading(true);
    setError(null);
    api
      .getReport(scan.id)
      .then((res) => setReport(res.report))
      .catch((err) => {
        setReport(null);
        setError(err instanceof Error ? err.message : 'Unable to compile security report.');
      })
      .finally(() => setLoading(false));
  }, [scan]);

  if (!scan) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <FileText className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          Security Report
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Scan a project first to generate a downloadable pre-deployment security report.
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

  const activeFindings = scan.findings.filter((f) => !f.suppressed);

  const handleDownloadPdf = () => {
    if (!report) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;
    const left = 42;
    const maxWidth = 510;

    const addLine = (text: string, size = 10, bold = false) => {
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(text, maxWidth) as string[];
      doc.text(lines, left, y);
      y += lines.length * (size + 4) + 4;
    };

    addLine('SecureDeploy AI — Pre-Deployment Security Report', 16, true);
    addLine(`Project: ${report.projectName} (${report.sourceRef})`, 10);
    addLine(`Scan Date: ${new Date(report.scanTimestamp).toLocaleString()}`, 10);
    addLine(`Overall Security Score: ${report.riskScore}/100`, 12, true);
    addLine(`Deployment Readiness: ${report.deploymentStatus}`, 12, true);
    addLine(report.deploymentReason, 10);
    y += 6;

    addLine('AI Security Summary', 13, true);
    addLine(report.aiSummary, 9.5);
    y += 6;

    addLine('Severity Summary', 13, true);
    addLine(
      `Critical: ${report.severityCounts.Critical} | High: ${report.severityCounts.High} | Medium: ${report.severityCounts.Medium} | Low: ${report.severityCounts.Low} | Info: ${report.severityCounts.Informational} | Suppressed: ${report.suppressedCount}`,
      10
    );
    addLine(
      `Files Scanned: ${report.metrics.filesScanned} | Dependencies Scanned: ${report.metrics.dependenciesScanned} | Checks Run: ${report.metrics.checksPerformed}`,
      10
    );
    y += 6;

    addLine('Score Breakdown & Scanner Analyses', 13, true);
    report.categoryAnalyses.forEach((cat) => {
      addLine(
        `${cat.category}: ${cat.status === 'Not Applicable' ? 'N/A' : `${cat.score}/100`} (${cat.status}) — ${cat.summary}`,
        9.5
      );
    });
    y += 6;

    if (report.comparison) {
      addLine('Before vs. After Comparison', 13, true);
      addLine(
        `Previous Score: ${report.comparison.previousScore}/100 -> Current: ${report.riskScore}/100 (Delta: ${report.comparison.scoreDelta >= 0 ? '+' : ''}${report.comparison.scoreDelta} pts) | Fixed: ${report.comparison.fixedCount} | New: ${report.comparison.newCount}`,
        9.5
      );
      y += 6;
    }

    addLine('Final Recommendations', 13, true);
    report.recommendedActions.forEach((act, i) => {
      addLine(`${i + 1}. ${act}`, 9.5);
    });
    y += 6;

    addLine('Detailed Active Findings', 13, true);
    activeFindings.forEach((f, idx) => {
      addLine(
        `${idx + 1}. [${f.severity.toUpperCase()}] ${f.title} — ${f.file}${f.line ? `:${f.line}` : ''}`,
        10,
        true
      );
      addLine(`Why Dangerous: ${f.whyDangerous}`, 9);
      addLine(`Fix: ${f.recommendedFix}`, 9);
      y += 2;
    });

    y += 8;
    addLine(report.disclaimer, 8.5);
    doc.save(`${report.projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_security_report.pdf`);
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_security_report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Security Report &amp; Deployment Readiness
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Executive pre-deployment audit report for{' '}
            <span className="font-mono text-slate-900 dark:text-slate-200">{scan.projectName}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!report}
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500"
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Security Report (PDF)</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0D1320] dark:text-slate-400">
          Compiling security report...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Deployment Readiness Decision Banner */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Final Deployment Recommendation
                </p>
                <div className="mt-2">
                  <DeploymentGateBadge status={report.deploymentStatus} />
                </div>
                <p className="mt-3 max-w-2xl text-sm text-slate-700 dark:text-slate-200">
                  {report.deploymentReason}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">Overall Security Score</p>
                <p className="mt-1 font-mono text-4xl font-bold text-slate-900 tabular-nums dark:text-white">
                  {report.riskScore}
                  <span className="text-sm text-slate-500">/100</span>
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-400">
              <strong className="text-slate-900 dark:text-slate-200">Advisory Disclaimer:</strong>{' '}
              {report.disclaimer}
            </div>
          </div>

          {/* AI Security Summary */}
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-6">
            <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                AI Executive Security Summary
              </h2>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 whitespace-pre-line dark:text-slate-200">
              {report.aiSummary}
            </p>
          </div>

          {/* Project Info & Category Breakdown */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Project Information &amp; Severity Summary
              </h2>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Project Name</dt>
                  <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {report.projectName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Source Reference</dt>
                  <dd className="mt-1 truncate font-mono text-slate-800 dark:text-slate-200">
                    {report.sourceRef}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Scan Date</dt>
                  <dd className="mt-1 font-mono text-slate-800 dark:text-slate-200">
                    {new Date(report.scanTimestamp).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Checks &amp; Files</dt>
                  <dd className="mt-1 font-mono text-slate-800 tabular-nums dark:text-slate-200">
                    {report.metrics.checksPerformed} checks ({report.metrics.filesScanned} files)
                  </dd>
                </div>
              </dl>

              <div className="mt-5 grid grid-cols-5 gap-2 border-t border-slate-200 pt-4 text-center text-xs dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500">Critical</p>
                  <p className="mt-1 font-mono font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {report.severityCounts.Critical}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">High</p>
                  <p className="mt-1 font-mono font-bold text-orange-600 tabular-nums dark:text-orange-400">
                    {report.severityCounts.High}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Medium</p>
                  <p className="mt-1 font-mono font-bold text-amber-600 tabular-nums dark:text-amber-300">
                    {report.severityCounts.Medium}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Low</p>
                  <p className="mt-1 font-mono font-bold text-sky-600 tabular-nums dark:text-sky-400">
                    {report.severityCounts.Low}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Suppressed</p>
                  <p className="mt-1 font-mono font-bold text-slate-600 tabular-nums dark:text-slate-300">
                    {report.suppressedCount}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Security Score Breakdown &amp; Scanner Analyses
              </h2>
              <div className="mt-4 space-y-2.5 text-xs">
                {report.categoryAnalyses.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between border-b border-slate-200 pb-2 last:border-0 last:pb-0 dark:border-slate-800/80"
                  >
                    <div className="min-w-0 pr-3">
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {cat.category}
                      </span>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {cat.summary}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-slate-700 tabular-nums dark:text-slate-300">
                        {cat.status === 'Not Applicable' ? 'N/A' : `${cat.score}/100`}
                      </span>
                      <HealthStatusLabel
                        status={cat.status as ScanRecord['healthIndicators'][number]['status']}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Before / After Comparison Summary */}
          {report.comparison && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Before vs. After Scan Comparison
                </h2>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#080B12]">
                  <p className="text-slate-500 dark:text-slate-400">Previous Score</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
                    {report.comparison.previousScore}/100
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#080B12]">
                  <p className="text-slate-500 dark:text-slate-400">Score Delta</p>
                  <p
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      report.comparison.scoreDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {report.comparison.scoreDelta >= 0 ? '+' : ''}
                    {report.comparison.scoreDelta} pts
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#080B12]">
                  <p className="text-slate-500 dark:text-slate-400">Issues Fixed</p>
                  <p className="mt-1 font-mono text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {report.comparison.fixedCount}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#080B12]">
                  <p className="text-slate-500 dark:text-slate-400">New Issues</p>
                  <p className="mt-1 font-mono text-lg font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {report.comparison.newCount}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Final Recommendations */}
          {report.recommendedActions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Final Recommendations
              </h2>
              <ol className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {report.recommendedActions.map((act, idx) => (
                  <li
                    key={act}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#080B12]"
                  >
                    <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                      {idx + 1}.{' '}
                    </span>
                    {act}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Complete Findings & Fixes */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Active Vulnerability &amp; Configuration Findings ({activeFindings.length})
            </h2>
            {activeFindings.length === 0 ? (
              <div className="mt-4 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Zero active vulnerabilities detected in this pre-deployment scan.</span>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {activeFindings.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-[#080B12]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SeverityText severity={f.severity} />
                        <span className="text-slate-400 dark:text-slate-600">·</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {f.title}
                        </span>
                      </div>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {f.file}
                        {f.line ? `:${f.line}` : ''}
                      </span>
                    </div>
                    <p className="mt-2 text-slate-700 dark:text-slate-300">{f.whyDangerous}</p>
                    <p className="mt-2 text-emerald-700 dark:text-emerald-300">
                      <strong>Fix:</strong> {f.recommendedFix}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
