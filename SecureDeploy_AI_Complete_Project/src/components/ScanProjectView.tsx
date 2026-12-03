import { CheckCircle2, FileArchive, GitBranch, Loader2, Play, ShieldAlert, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { api } from '../api/client';
import type { ScanRecord } from '../types';

interface ScanProjectViewProps {
  onScanComplete: (scan: ScanRecord) => void;
}

const SCAN_STAGES = [
  'Project analysis',
  'File detection',
  'Secret scanning',
  'Dependency analysis',
  'Configuration analysis',
  'Misconfiguration detection',
  'Risk calculation',
  'Report generation',
];

const MAX_ZIP_BYTES = 15 * 1024 * 1024;

function extractGitHubRepoName(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') return null;
    const parts = parsed.pathname.replace(/\.git$/i, '').split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return `${parts[0]}/${parts[1]}`;
  } catch {
    return null;
  }
}

export function ScanProjectView({ onScanComplete }: ScanProjectViewProps) {
  const [inputMode, setInputMode] = useState<'zip' | 'github'>('zip');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customProjectName, setCustomProjectName] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [dragging, setDragging] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [scanTargetLabel, setScanTargetLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const repoPreviewName = useMemo(() => extractGitHubRepoName(repoUrl), [repoUrl]);

  const validateAndSetFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('Invalid file type. Please upload a .zip project archive.');
      return;
    }
    if (file.size > MAX_ZIP_BYTES) {
      setError('Archive exceeds the 15 MB upload limit.');
      return;
    }
    setSelectedFile(file);
    if (!customProjectName) {
      setCustomProjectName(file.name.replace(/\.zip$/i, ''));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    validateAndSetFile(e.dataTransfer.files?.[0]);
  };

  const runWithProgressStages = async (
    label: string,
    executor: () => Promise<{ scan: ScanRecord }>
  ) => {
    setError(null);
    setScanning(true);
    setScanTargetLabel(label);
    setActiveStageIdx(0);

    let stage = 0;
    const timer = window.setInterval(() => {
      stage = Math.min(SCAN_STAGES.length - 2, stage + 1);
      setActiveStageIdx(stage);
    }, 340);

    try {
      const [result] = await Promise.all([
        executor(),
        new Promise((resolve) => window.setTimeout(resolve, 2600)),
      ]);
      window.clearInterval(timer);
      setActiveStageIdx(SCAN_STAGES.length - 1);
      window.setTimeout(() => {
        setScanning(false);
        onScanComplete(result.scan);
      }, 450);
    } catch (err) {
      window.clearInterval(timer);
      setScanning(false);
      setError(err instanceof Error ? err.message : 'Security scan failed.');
    }
  };

  const handleMainScan = () => {
    if (inputMode === 'zip') {
      if (!selectedFile) {
        setError('Please select or drop a .zip archive before starting the scan.');
        return;
      }
      void runWithProgressStages(customProjectName || selectedFile.name, () =>
        api.scanZip(selectedFile, customProjectName)
      );
    } else {
      if (!repoPreviewName) {
        setError('Enter a valid public GitHub repository URL (https://github.com/owner/repo).');
        return;
      }
      void runWithProgressStages(repoPreviewName, () => api.scanGithub(repoUrl));
    }
  };

  const handleDemoScan = (variant: 'vulnerable' | 'hardened') => {
    const label =
      variant === 'hardened'
        ? 'finledger-cloud-api (Hardened Demo Re-scan)'
        : 'finledger-cloud-api (Demo Sample)';
    void runWithProgressStages(label, () => api.scanDemo(variant));
  };

  if (scanning) {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Pre-Deployment Security Scan Active
              </p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Inspecting {scanTargetLabel}
              </h2>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-800 tabular-nums dark:text-slate-200">
              {Math.round(((activeStageIdx + 1) / SCAN_STAGES.length) * 100)}%
            </span>
          </div>

          <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${((activeStageIdx + 1) / SCAN_STAGES.length) * 100}%` }}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SCAN_STAGES.map((stageName, index) => {
              const completed = index < activeStageIdx;
              const current = index === activeStageIdx;
              return (
                <div
                  key={stageName}
                  className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-xs ${
                    completed
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : current
                        ? 'border-sky-500/40 bg-sky-500/10 text-slate-900 dark:text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#080B12]'
                  }`}
                >
                  {completed ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : current ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin text-sky-600 dark:text-sky-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="h-4 w-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-700" />
                  )}
                  <span className="font-medium">
                    0{index + 1}. {stageName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Scan Project
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Upload a project archive or connect a public GitHub repository for one-click pre-deployment
          security analysis.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Primary Input Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#080B12]">
            <button
              type="button"
              onClick={() => {
                setInputMode('zip');
                setError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                inputMode === 'zip'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Option A — ZIP Upload</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('github');
                setError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                inputMode === 'github'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Option B — GitHub Repository</span>
            </button>
          </div>

          {inputMode === 'zip' ? (
            <div className="mt-6 space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                  dragging
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-300 bg-slate-50 hover:border-slate-400 dark:border-slate-700 dark:bg-[#080B12] dark:hover:border-slate-500'
                }`}
              >
                <Upload className="h-8 w-8 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
                  {selectedFile ? selectedFile.name : 'Drag and drop your project .zip here'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {selectedFile
                    ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to scan`
                    : 'Or click to browse files · Max 15 MB · .zip archives only'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  className="hidden"
                  onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Project Name (optional)
                </label>
                <input
                  type="text"
                  value={customProjectName}
                  onChange={(e) => setCustomProjectName(e.target.value)}
                  placeholder="my-production-service"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Public GitHub Repository URL
                </label>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/expressjs/express"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#080B12]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detected Repository Target
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                  {repoPreviewName || 'Waiting for valid https://github.com/owner/repo URL'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setRepoUrl('https://github.com/expressjs/express')}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-slate-400 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white"
                  >
                    Try expressjs/express
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepoUrl('https://github.com/tiangolo/fastapi')}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-slate-400 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white"
                  >
                    Try tiangolo/fastapi
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Runs 6 modular scanners: Secrets, Dependencies, Config, Misconfigs, Docker &amp; IaC.
            </p>
            <button
              type="button"
              onClick={handleMainScan}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-6 py-2.5 text-xs font-bold tracking-wide text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>SCAN NOW</span>
            </button>
          </div>
        </div>

        {/* Right: Explicit Demo Mode Panel */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-[#0D1320]">
          <div>
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Demo Mode — Sample Project
              </h2>
            </div>
            <p className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
              Explicit Demo Dataset: Uses synthetic sample microservice files (`finledger-cloud-api`)
              to demonstrate real scanner detection without affecting production code.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Test the full pre-deployment workflow immediately, including Before vs. After scan
              comparison:
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              <li>· Committed .env and hardcoded keys</li>
              <li>· Vulnerable npm &amp; pip dependencies</li>
              <li>· Root Dockerfile &amp; open Terraform CIDR</li>
              <li>· Debug mode &amp; TLS verification disabled</li>
            </ul>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleDemoScan('vulnerable')}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
            >
              SCAN DEMO PROJECT
            </button>
            <button
              type="button"
              onClick={() => handleDemoScan('hardened')}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-emerald-500/50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-white"
            >
              Re-scan Patched Demo Build (Before/After)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
