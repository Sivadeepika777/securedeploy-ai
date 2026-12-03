import {
  Bell,
  Bot,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Palette,
  Save,
  ScanSearch,
  ShieldCheck,
  Sliders,
  User,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ACCENT_THEMES } from '../theme/accentThemes';
import type { AccentColor, ThemeMode, UserPreferences, UserProfile } from '../types';
import { evaluatePasswordStrength, PasswordStrengthMeter } from './PasswordStrengthMeter';
import { ThemeControl } from './ThemeControl';

interface ProfileViewProps {
  user: UserProfile;
  theme: ThemeMode;
  accentColor: AccentColor;
  preferences: UserPreferences;
  onChangeTheme: (next: ThemeMode) => void;
  onChangeAccentColor: (next: AccentColor) => void;
  onPreferencesUpdated: (prefs: UserPreferences) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

type SettingsTab = 'profile' | 'security' | 'appearance' | 'notifications' | 'preferences';

export function ProfileView({
  user,
  theme,
  accentColor,
  preferences,
  onChangeTheme,
  onChangeAccentColor,
  onPreferencesUpdated,
  onUserUpdated,
  onLogout,
}: ProfileViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<SettingsTab>('profile');

  // Profile state
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [organization, setOrganization] = useState(user.organization);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  // Preferences state
  const [emailAlerts, setEmailAlerts] = useState(preferences.emailAlerts);
  const [blockNotifications, setBlockNotifications] = useState(preferences.blockNotifications);
  const [autoAiSummary, setAutoAiSummary] = useState(preferences.autoAiSummary);
  const [defaultSbomFormat, setDefaultSbomFormat] = useState<'cyclonedx' | 'spdx'>(
    preferences.defaultSbomFormat
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);
  const [prefsErr, setPrefsErr] = useState<string | null>(null);

  useEffect(() => {
    setEmailAlerts(preferences.emailAlerts);
    setBlockNotifications(preferences.blockNotifications);
    setAutoAiSummary(preferences.autoAiSummary);
    setDefaultSbomFormat(preferences.defaultSbomFormat);
  }, [preferences]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await api.updateProfile({ name, role, organization });
      onUserUpdated(res.user);
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordErr(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordErr('Please fill in your current password, new password, and confirmation.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('New password and confirmation do not match.');
      return;
    }
    const strength = evaluatePasswordStrength(newPassword);
    if (newPassword.length < 8 || strength.score < 2) {
      setPasswordErr(
        'Please choose a stronger password (at least 8 characters with mixed letters/numbers).'
      );
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPasswordMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordErr(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setPrefsMsg(null);
    setPrefsErr(null);
    try {
      const res = await api.updatePreferences({
        theme,
        accentColor,
        emailAlerts,
        blockNotifications,
        autoAiSummary,
        defaultSbomFormat,
      });
      onPreferencesUpdated(res.preferences);
      setPrefsMsg('Workspace preferences saved.');
    } catch (err) {
      setPrefsErr(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const activeAccentObj = ACCENT_THEMES.find((t) => t.id === accentColor) || ACCENT_THEMES[0];

  const tabs: Array<{ id: SettingsTab; label: string; Icon: typeof User }> = [
    { id: 'profile', label: 'Profile', Icon: User },
    { id: 'security', label: 'Security & Password', Icon: Lock },
    { id: 'appearance', label: 'Appearance', Icon: Palette },
    { id: 'notifications', label: 'Notifications', Icon: Bell },
    { id: 'preferences', label: 'Preferences', Icon: Sliders },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your developer profile, password security, workspace theme, and scan preferences.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 cursor-pointer dark:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Settings Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-[#0D1320]">
        {tabs.map(({ id, label, Icon }) => {
          const active = activeSubTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSubTab(id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* PROFILE TAB */}
      {activeSubTab === 'profile' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex items-center gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
            {!avatarError ? (
              <img
                src="/src/assets/images/avatar_security_lead_1796278870175.jpg"
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-14 w-14 rounded-full border border-slate-300 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-300 bg-slate-100 text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400">
                <UserCheck className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {user.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
          </div>

          {profileMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileMsg}</span>
            </div>
          )}
          {profileErr && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
              {profileErr}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Role
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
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
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECURITY & PASSWORD TAB */}
      {activeSubTab === 'security' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Update Password
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Verify your current password and choose a strong replacement. Updating your password
                revokes all other active sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:border-slate-400 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {showPasswords ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{showPasswords ? 'Hide' : 'Show'}</span>
            </button>
          </div>

          {passwordMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{passwordMsg}</span>
            </div>
          )}
          {passwordErr && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200"
            >
              {passwordErr}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="mt-5 max-w-lg space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Current Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
              />
              {confirmPassword && confirmPassword !== newPassword && (
                <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                  Passwords do not match.
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* APPEARANCE TAB */}
      {activeSubTab === 'appearance' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Appearance &amp; Theme Customization
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select Light, Dark, or System color mode alongside 10 cybersecurity accent colors.
              Changes apply instantly and persist across refresh and login.
            </p>
          </div>

          {/* Color Mode */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#080B12]">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Color Mode</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Active mode:{' '}
                <span className="font-semibold capitalize text-sky-700 dark:text-sky-400">
                  {theme}
                </span>
              </p>
            </div>
            <ThemeControl theme={theme} onChange={onChangeTheme} />
          </div>

          {/* Choose Accent Color (10 Themes) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Choose Accent Color
              </h3>
              <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                Active: {activeAccentObj.label}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {ACCENT_THEMES.map((item) => {
                const selected = item.id === accentColor;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeAccentColor(item.id)}
                    aria-pressed={selected}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? 'border-sky-500 bg-sky-500/10 text-slate-900 ring-1 ring-sky-500/40 dark:text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: item.swatch }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {selected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Theme Preview */}
          <div>
            <p className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Preview
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#080B12]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      SecureDeploy AI
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Security Dashboard · {activeAccentObj.label}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                    86/100 Ready
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-[180px]">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Category Progress Indicator</span>
                    <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                      86%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div className="h-full w-[86%] bg-sky-500" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white">
                    <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Scan Project</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>AI Assistant</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {activeSubTab === 'notifications' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Security Alert Notifications
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Control alerts when critical vulnerabilities or deployment blocks are triggered.
            </p>
          </div>

          {prefsMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{prefsMsg}</span>
            </div>
          )}
          {prefsErr && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
              {prefsErr}
            </div>
          )}

          <div className="space-y-3">
            <label className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer dark:border-slate-800 dark:bg-[#080B12]">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Deployment Block Alerts
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Highlight deployment gate rejections whenever Critical vulnerabilities are found.
                </p>
              </div>
              <input
                type="checkbox"
                checked={blockNotifications}
                onChange={(e) => setBlockNotifications(e.target.checked)}
                className="mt-1 h-4 w-4"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer dark:border-slate-800 dark:bg-[#080B12]">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Scan Completion Digest
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Record summary alert preferences for automated CI/CD webhook notifications.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="mt-1 h-4 w-4"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={savingPrefs}
            onClick={() => void handleSavePreferences()}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingPrefs ? 'Saving...' : 'Save Notification Settings'}</span>
          </button>
        </div>
      )}

      {/* PREFERENCES TAB */}
      {activeSubTab === 'preferences' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Scanner &amp; Export Preferences
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure AI security summaries and Software Bill of Materials export defaults.
            </p>
          </div>

          {prefsMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{prefsMsg}</span>
            </div>
          )}
          {prefsErr && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
              {prefsErr}
            </div>
          )}

          <label className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer dark:border-slate-800 dark:bg-[#080B12]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Automatic AI Executive Summary After Scans
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Generates a concise security overview immediately when each scan finishes.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoAiSummary}
              onChange={(e) => setAutoAiSummary(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
          </label>

          <div className="max-w-xs">
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default SBOM Export Specification
            </label>
            <select
              value={defaultSbomFormat}
              onChange={(e) => setDefaultSbomFormat(e.target.value as 'cyclonedx' | 'spdx')}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white"
            >
              <option value="cyclonedx">CycloneDX 1.5 JSON (Recommended)</option>
              <option value="spdx">SPDX Compatible Metadata</option>
            </select>
          </div>

          <button
            type="button"
            disabled={savingPrefs}
            onClick={() => void handleSavePreferences()}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingPrefs ? 'Saving...' : 'Save Workspace Preferences'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
