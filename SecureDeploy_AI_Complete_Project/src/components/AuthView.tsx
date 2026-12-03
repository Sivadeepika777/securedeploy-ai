import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, setAuthToken } from '../api/client';
import type { UserPreferences, UserProfile } from '../types';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

interface AuthViewProps {
  initialMode?: 'login' | 'signup' | 'forgot';
  onBackHome: () => void;
  onAuthenticated: (user: UserProfile, preferences?: UserPreferences) => void;
}

export function AuthView({ initialMode = 'login', onBackHome, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('DevSecOps Engineer');
  const [organization, setOrganization] = useState('');

  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sandboxCodeNotice, setSandboxCodeNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        onAuthenticated(res.user, res.preferences);
      } else if (mode === 'signup') {
        const res = await api.signup({ name, email, password, role, organization });
        setAuthToken(res.token);
        onAuthenticated(res.user, res.preferences);
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await api.forgotPassword(email);
          setSuccessMsg(res.message);
          if (res.sandboxVerificationCode) {
            setSandboxCodeNotice(res.sandboxVerificationCode);
          }
          setResetStep('confirm');
        } else {
          const res = await api.resetPassword({ email, code: resetCode, newPassword });
          setSuccessMsg(res.message);
          setMode('login');
          setResetStep('request');
          setResetCode('');
          setNewPassword('');
          setSandboxCodeNotice(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginDemo();
      setAuthToken(res.token);
      onAuthenticated(res.user, res.preferences);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enter demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900 transition-colors dark:bg-[#080B12] dark:text-slate-100 flex flex-col justify-center">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBackHome}
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to SecureDeploy AI
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#0D1320] dark:shadow-none">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {mode === 'login' && 'Sign In to Security Console'}
                {mode === 'signup' && 'Create Developer Account'}
                {mode === 'forgot' && 'Reset Account Password'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login' && 'Access project scans, reports, and AI remediation'}
                {mode === 'signup' && 'Start scanning ZIP archives and GitHub repositories'}
                {mode === 'forgot' && 'Verify your email to set a new password'}
              </p>
            </div>
          </div>

          {/* Mode switch tabs */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#080B12]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              <p>{successMsg}</p>
              {sandboxCodeNotice && (
                <p className="mt-1.5 font-mono text-emerald-700 dark:text-emerald-300">
                  Sandbox verification code: <strong>{sandboxCodeNotice}</strong>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Vance"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Work Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@company.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setResetStep('request');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="text-xs text-sky-600 hover:text-sky-500 dark:text-sky-400 dark:hover:text-sky-300 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars, upper, lower, number"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                  />
                </div>
                {mode === 'signup' && <PasswordStrengthMeter password={password} />}
              </div>
            )}

            {mode === 'signup' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Role
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Organization
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Acme Cloud"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                  />
                </div>
              </div>
            )}

            {mode === 'forgot' && resetStep === 'confirm' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars, upper, lower, number"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                  />
                  <PasswordStrengthMeter password={newPassword} />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? 'Processing...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : resetStep === 'request'
                      ? 'Send Verification Code'
                      : 'Update Password'}
            </button>
          </form>

          {/* One-click Hackathon Demo Access */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <p className="mb-2.5 text-center text-xs text-slate-500 dark:text-slate-400">
              Evaluating the prototype? Launch the pre-configured sandbox:
            </p>
            <button
              type="button"
              onClick={handleDemoAccess}
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 bg-slate-100 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-sky-500/60 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Continue with Demo Workspace (Alex Mercer)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
