import { Download, FileCode, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api/client';
import type { CycloneDxBom, ScanRecord } from '../types';

interface SbomViewProps {
  scan: ScanRecord | null;
  onGoToScan: () => void;
}

export function SbomView({ scan, onGoToScan }: SbomViewProps) {
  const [sbom, setSbom] = useState<CycloneDxBom | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  if (!scan) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <FileCode className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          SBOM Generator
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Scan a project first to generate a CycloneDX Software Bill of Materials.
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

  const handleGenerateSbom = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSbom(scan.id);
      setSbom(res.sbom);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate SBOM.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSbom = () => {
    if (!sbom) return;
    const blob = new Blob([JSON.stringify(sbom, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scan.projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_cyclonedx_sbom.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pkgRows = scan.dependencies.filter(
    (d) => d.relationship === 'direct' || d.relationship === 'transitive'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Software Bill of Materials (SBOM)
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Generate and export a CycloneDX 1.5 inventory for{' '}
            <span className="font-mono text-slate-800 dark:text-slate-200">{scan.projectName}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerateSbom()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{sbom ? 'Regenerate SBOM' : 'Generate SBOM'}</span>
          </button>

          <button
            type="button"
            disabled={!sbom}
            onClick={handleDownloadSbom}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-slate-400 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download SBOM</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          {error}
        </div>
      )}

      {sbom && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                Format: {sbom.bomFormat} v{sbom.specVersion}
              </p>
              <p className="font-mono text-slate-500 dark:text-slate-400">
                Serial: {sbom.serialNumber} · Components: {sbom.components.length} · Advisories:{' '}
                {sbom.vulnerabilities.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRawJson(!showRawJson)}
              className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {showRawJson ? 'View Component Table' : 'Inspect CycloneDX JSON'}
            </button>
          </div>

          {showRawJson ? (
            <pre className="mt-4 max-h-[420px] overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-xs text-sky-200 dark:border-slate-800 dark:bg-[#080B12]">
              {JSON.stringify(sbom, null, 2)}
            </pre>
          ) : null}
        </div>
      )}

      {(!sbom || !showRawJson) && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Discovered Software Components ({pkgRows.length})
            </h2>
          </div>
          {pkgRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No package dependencies detected in this project.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Package Name</th>
                    <th className="px-4 py-3 font-medium">Version</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Relationship</th>
                    <th className="px-4 py-3 font-medium">Vulnerability Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                  {pkgRows.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {pkg.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                        {pkg.version}
                      </td>
                      <td className="px-4 py-3 font-mono uppercase text-slate-500 dark:text-slate-400">
                        {pkg.ecosystem}
                      </td>
                      <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">
                        {pkg.relationship}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            pkg.status === 'Vulnerable'
                              ? 'text-rose-600 dark:text-rose-400'
                              : pkg.status === 'Outdated'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {pkg.status}
                          {pkg.advisories.length > 0 ? ` (${pkg.advisories[0]})` : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
