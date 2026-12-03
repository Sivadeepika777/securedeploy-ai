import { AlertTriangle, ArrowRight, FlaskConical, RotateCcw, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ScanRecord } from '../types';
import { DeploymentGateBadge } from './SeverityBadge';

interface WhatIfSimulatorViewProps {
  scan: ScanRecord | null;
  onGoToScan: () => void;
}

interface SimulationToggle {
  id: string;
  mode: 'remediate' | 'risk';
  label: string;
  description: string;
  scoreDelta: number;
  notes: string[];
}

const SIMULATION_SCENARIOS: SimulationToggle[] = [
  // Positive remediation toggles
  {
    id: 'remove-secret',
    mode: 'remediate',
    label: 'Remove exposed secret & rotate API keys',
    description: 'Moves credentials out of source/config into a runtime vault or secrets manager.',
    scoreDelta: 14,
    notes: ['Eliminates hardcoded credential risk', 'Prevents unauthorized third-party API abuse'],
  },
  {
    id: 'upgrade-dep',
    mode: 'remediate',
    label: 'Upgrade vulnerable dependencies to patched versions',
    description: 'Bumps packages with known CVEs to maintainer-patched releases.',
    scoreDelta: 12,
    notes: ['Closes publicly documented CVE exploit paths', 'Improves supply-chain integrity'],
  },
  {
    id: 'disable-debug',
    mode: 'remediate',
    label: 'Disable debug mode in production config',
    description: 'Turns off interactive stack traces and verbose diagnostic routes.',
    scoreDelta: 8,
    notes: ['Stops internal environment variable disclosure', 'Hardens error responses'],
  },
  {
    id: 'restrict-port',
    mode: 'remediate',
    label: 'Restrict public database/admin port (0.0.0.0/0 -> private VPC)',
    description: 'Limits ingress rules to trusted internal subnets or bastion hosts.',
    scoreDelta: 10,
    notes: ['Shrinks external network attack surface', 'Blocks automated internet port scanning'],
  },
  {
    id: 'docker-non-root',
    mode: 'remediate',
    label: 'Run Docker container as non-root user',
    description: 'Adds an unprivileged USER directive and drops unnecessary container capabilities.',
    scoreDelta: 9,
    notes: ['Limits container breakout blast radius', 'Enforces least-privilege runtime execution'],
  },
  {
    id: 'add-https',
    mode: 'remediate',
    label: 'Enforce HTTPS & strict TLS certificate verification',
    description: 'Replaces plaintext HTTP endpoints and enables TLS verification everywhere.',
    scoreDelta: 10,
    notes: ['Protects tokens and payloads in transit', 'Eliminates MITM downgrade risks'],
  },
  {
    id: 'fix-config',
    mode: 'remediate',
    label: 'Harden insecure CORS, cookies, and security headers',
    description: 'Restricts wildcard origins and enforces HttpOnly / Secure session cookies.',
    scoreDelta: 7,
    notes: ['Mitigates cross-origin data leakage', 'Strengthens browser-side session defenses'],
  },
  // Negative risk regression toggles
  {
    id: 'public-access',
    mode: 'risk',
    label: 'Expose storage bucket or admin API publicly (0.0.0.0/0)',
    description: 'Hypothetical risk regression exposing private services to the internet.',
    scoreDelta: -20,
    notes: ['High external attack surface increase', 'Potential unauthenticated data leakage'],
  },
  {
    id: 'disable-auth',
    mode: 'risk',
    label: 'Disable route authentication middleware',
    description: 'Simulates shipping protected endpoints without token validation.',
    scoreDelta: -26,
    notes: ['Critical authentication bypass exposure', 'Triggers immediate deployment block'],
  },
];

export function WhatIfSimulatorView({ scan, onGoToScan }: WhatIfSimulatorViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['remove-secret', 'upgrade-dep']);
  const [filterMode, setFilterMode] = useState<'all' | 'remediate' | 'risk'>('all');

  const baseScore = scan ? scan.riskScore : 62;

  const toggleScenario = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const visibleScenarios = useMemo(() => {
    if (filterMode === 'all') return SIMULATION_SCENARIOS;
    return SIMULATION_SCENARIOS.filter((s) => s.mode === filterMode);
  }, [filterMode]);

  const simulation = useMemo(() => {
    const active = SIMULATION_SCENARIOS.filter((s) => selectedIds.includes(s.id));
    const totalDelta = active.reduce((sum, s) => sum + s.scoreDelta, 0);
    const predictedScore = Math.max(5, Math.min(100, baseScore + totalDelta));
    const netChange = predictedScore - baseScore;
    const notes = Array.from(new Set(active.flatMap((s) => s.notes)));

    let predictedGate: ScanRecord['deploymentStatus'] = 'READY TO DEPLOY';
    if (
      predictedScore < 55 ||
      selectedIds.includes('disable-auth') ||
      selectedIds.includes('public-access')
    ) {
      predictedGate = 'DEPLOYMENT BLOCKED';
    } else if (predictedScore < 80) {
      predictedGate = 'REVIEW BEFORE DEPLOYMENT';
    }

    return {
      active,
      totalDelta,
      netChange,
      predictedScore,
      notes,
      predictedGate,
    };
  }, [baseScore, selectedIds]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            What-If Security Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Preview predicted security score improvements when remediating issues—or model risk
            regressions before shipping configuration changes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Simulation</span>
        </button>
      </div>

      {/* Explicit Simulated Prediction Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">Simulated Prediction Notice (Not Live Scan Results)</p>
          <p className="mt-0.5 opacity-90">
            Scores below are predictive estimates modeled from your baseline{' '}
            {scan ? `(${scan.projectName}: ${scan.riskScore}/100)` : '(62/100)'}. Apply fixes in
            code and run a new scan to verify your actual production score.
          </p>
        </div>
      </div>

      {!scan && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#0D1320] dark:text-slate-300">
          <span>Using baseline 62/100 score. Scan a project to simulate from your live scan.</span>
          <button
            type="button"
            onClick={onGoToScan}
            className="font-semibold text-sky-600 hover:text-sky-500 cursor-pointer dark:text-sky-400 dark:hover:text-sky-300"
          >
            Scan Project
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scenario Controls */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <SlidersHorizontal className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Toggle Remediation &amp; Configuration Scenarios</span>
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] dark:border-slate-800 dark:bg-[#080B12]">
              {(['all', 'remediate', 'risk'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize cursor-pointer ${
                    filterMode === m
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {m === 'all' ? 'All' : m === 'remediate' ? 'Fixes (+)' : 'Risks (-)'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {visibleScenarios.map((item) => {
              const checked = selectedIds.includes(item.id);
              const positive = item.scoreDelta > 0;
              return (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-4 transition-colors ${
                    checked
                      ? positive
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : 'border-rose-500/50 bg-rose-500/10'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#080B12] dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScenario(item.id)}
                      className="mt-1"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      positive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {positive ? `+${item.scoreDelta}` : item.scoreDelta} pts
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Predicted Impact Output */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Predicted Security Outcome
            </h2>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#080B12]">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Current Score</p>
              <p className="mt-1 font-mono text-3xl font-bold text-slate-800 tabular-nums dark:text-slate-200">
                {baseScore}
                <span className="text-sm text-slate-500">/100</span>
              </p>
            </div>
            <ArrowRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <div className="text-right">
              <p className="text-xs text-sky-600 dark:text-sky-300">Predicted Score</p>
              <p
                className={`mt-1 font-mono text-3xl font-bold tabular-nums ${
                  simulation.predictedScore >= 80
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : simulation.predictedScore >= 55
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {simulation.predictedScore}
                <span className="text-sm text-slate-500">/100</span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-b border-slate-200 pb-4 text-xs dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              {simulation.netChange >= 0 ? 'Simulated Improvement' : 'Simulated Risk Impact'}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                simulation.netChange > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : simulation.netChange < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {simulation.netChange > 0 ? `+${simulation.netChange}` : simulation.netChange} points
            </span>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
              Predicted Deployment Gate
            </p>
            <DeploymentGateBadge status={simulation.predictedGate} />
          </div>

          <div className="mt-6">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Expected Posture Effects</span>
            </p>
            {simulation.notes.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Toggle one or more fixes or risk changes on the left to preview predicted posture effects.
              </p>
            ) : (
              <ul className="mt-2 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {simulation.notes.map((note) => (
                  <li
                    key={note}
                    className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-[#080B12]"
                  >
                    · {note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
