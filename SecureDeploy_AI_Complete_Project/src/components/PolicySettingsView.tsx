import { CheckCircle2, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { RiskPolicyRules, ScanRecord } from '../types';

interface PolicySettingsViewProps {
  onPolicySaved: (scans: ScanRecord[]) => void;
}

const DEFAULT_POLICY: RiskPolicyRules = {
  blockOnCritical: true,
  maxCriticalAllowed: 0,
  maxHighAllowed: 5,
  maxHighForReady: 0,
  warnOnSecrets: true,
  minScoreForReady: 80,
  minScoreForReview: 55,
};

export function PolicySettingsView({ onPolicySaved }: PolicySettingsViewProps) {
  const [policy, setPolicy] = useState<RiskPolicyRules>(DEFAULT_POLICY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getPolicy()
      .then((res) => setPolicy(res.policy))
      .catch(() => setError('Unable to load saved security policy. Showing defaults.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await api.updatePolicy(policy);
      setPolicy(res.policy);
      onPolicySaved(res.scans);
      setMessage(
        'Security policy saved and applied to all recorded scans. Deployment readiness gates have been recalculated.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save security policy.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setPolicy(DEFAULT_POLICY);
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await api.updatePolicy(DEFAULT_POLICY);
      setPolicy(res.policy);
      onPolicySaved(res.scans);
      setMessage('Policy reset to strict production defaults.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset security policy.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Custom Security Policy Rules
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure deployment gate thresholds. Updating these rules automatically recalculates
            Deployment Readiness across your scans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleResetDefaults()}
          disabled={saving || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <ShieldAlert className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Deployment Blocking &amp; Gate Thresholds
          </h2>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading policy configuration...</p>
        ) : (
          <div className="space-y-5">
            <label className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer dark:border-slate-800 dark:bg-[#080B12]">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Block Deployment on Critical Vulnerabilities
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Enforces a hard deployment block whenever Critical findings exceed the allowed
                  maximum below.
                </p>
              </div>
              <input
                type="checkbox"
                checked={policy.blockOnCritical}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, blockOnCritical: e.target.checked }))
                }
                className="mt-1 h-4 w-4"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer dark:border-slate-800 dark:bg-[#080B12]">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Warn if Exposed Secrets Are Detected
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Prevents automatic READY TO DEPLOY status when any unsuppressed secret finding
                  exists.
                </p>
              </div>
              <input
                type="checkbox"
                checked={policy.warnOnSecrets}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, warnOnSecrets: e.target.checked }))
                }
                className="mt-1 h-4 w-4"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Max Critical Allowed Before Block
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={policy.maxCriticalAllowed}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      maxCriticalAllowed: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Recommended: 0 (block if Critical &gt; 0).
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Max High Allowed Before Block
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={policy.maxHighAllowed}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      maxHighAllowed: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Deployment is BLOCKED if High findings exceed this threshold.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Max High Allowed for READY Gate
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={policy.maxHighForReady}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      maxHighForReady: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Exceeding this triggers REVIEW BEFORE DEPLOYMENT.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Minimum Score for READY (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={policy.minScoreForReady}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      minScoreForReady: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Default: 80/100 required for automatic READY TO DEPLOY.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Minimum Score for Review (Block Below)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={policy.minScoreForReview}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      minScoreForReview: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Scans scoring below this threshold are marked DEPLOYMENT BLOCKED.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Applying Policy...' : 'Save & Recalculate Gates'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
