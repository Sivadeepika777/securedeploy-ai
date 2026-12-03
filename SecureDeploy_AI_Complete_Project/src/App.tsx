import {
  Activity,
  Bot,
  FileCode,
  FileText,
  FlaskConical,
  GitBranch,
  GitCompare,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanSearch,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken } from './api/client';
import { AiAssistantView } from './components/AiAssistantView';
import { AuthView } from './components/AuthView';
import { CompareScansView } from './components/CompareScansView';
import { DependencyMapView } from './components/DependencyMapView';
import { FloatingAiChatbot } from './components/FloatingAiChatbot';
import { HealthCentreView } from './components/HealthCentreView';
import { LandingPage } from './components/LandingPage';
import { PolicySettingsView } from './components/PolicySettingsView';
import { ProfileView } from './components/ProfileView';
import { SbomView } from './components/SbomView';
import { ScanHistoryView } from './components/ScanHistoryView';
import { ScanProjectView } from './components/ScanProjectView';
import { SecurityDashboardView } from './components/SecurityDashboardView';
import { SecurityReportView } from './components/SecurityReportView';
import { SecurityTrendsView } from './components/SecurityTrendsView';
import { SupportCentreView } from './components/SupportCentreView';
import { ThemeControl } from './components/ThemeControl';
import { WhatIfSimulatorView } from './components/WhatIfSimulatorView';
import { isValidAccentColor } from './theme/accentThemes';
import type {
  AccentColor,
  ChatTurn,
  Finding,
  ScanRecord,
  ThemeMode,
  UserPreferences,
  UserProfile,
  WorkspaceTab,
} from './types';

type AppScreen = 'landing' | 'auth' | 'public-support' | 'workspace';

const THEME_STORAGE_KEY = 'securedeploy_theme';
const ACCENT_STORAGE_KEY = 'securedeploy_accent';

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  accentColor: 'cyber-blue',
  emailAlerts: true,
  blockNotifications: true,
  autoAiSummary: true,
  defaultSbomFormat: 'cyclonedx',
};

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Security Dashboard', icon: LayoutDashboard },
  { id: 'scan', label: 'Scan Project', icon: ScanSearch },
  { id: 'dependencies', label: 'Dependency Map', icon: GitBranch },
  { id: 'sbom', label: 'SBOM Generator', icon: FileCode },
  { id: 'health', label: 'Health Centre', icon: Activity },
  { id: 'trends', label: 'Security Trends', icon: TrendingUp },
  { id: 'simulator', label: 'What-If Simulator', icon: FlaskConical },
  { id: 'history', label: 'Scan History', icon: History },
  { id: 'compare', label: 'Compare Scans', icon: GitCompare },
  { id: 'policy', label: 'Security Policy', icon: ShieldAlert },
  { id: 'report', label: 'Security Report', icon: FileText },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'support', label: 'Support Centre', icon: HelpCircle },
  { id: 'settings', label: 'Account Settings', icon: Settings },
];

function getInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function getInitialAccentColor(): AccentColor {
  try {
    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    if (isValidAccentColor(stored)) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'cyber-blue';
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [user, setUser] = useState<UserProfile | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [accentColor, setAccentColor] = useState<AccentColor>(getInitialAccentColor);
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    theme: getInitialTheme(),
    accentColor: getInitialAccentColor(),
  }));

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [compareTargetId, setCompareTargetId] = useState<string | null>(null);
  const [chatByScanId, setChatByScanId] = useState<Record<string, ChatTurn[]>>({});
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [assistantFocusSignal, setAssistantFocusSignal] = useState(0);
  const [floatingFocusedFinding, setFloatingFocusedFinding] = useState<Finding | null>(null);
  const [floatingQueuedPrompt, setFloatingQueuedPrompt] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Sync .dark class on <html> and react to System theme changes
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const useDark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', useDark);
      root.style.colorScheme = useDark ? 'dark' : 'light';
    };

    applyTheme();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }

    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme]);

  // Sync data-accent attribute and localStorage
  useEffect(() => {
    document.documentElement.dataset.accent = accentColor;
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, accentColor);
    } catch {
      // ignore storage errors
    }
  }, [accentColor]);

  // Close floating drawer automatically when entering dedicated AI Assistant page
  useEffect(() => {
    if (activeTab === 'assistant') {
      setAiDrawerOpen(false);
    }
  }, [activeTab]);

  const handleChangeTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      setPreferences((prev) => ({ ...prev, theme: nextTheme }));
      if (user) {
        void api.updatePreferences({ theme: nextTheme }).catch(() => {
          // ignore offline preference persistence error
        });
      }
    },
    [user]
  );

  const handleChangeAccentColor = useCallback(
    (nextAccent: AccentColor) => {
      setAccentColor(nextAccent);
      setPreferences((prev) => ({ ...prev, accentColor: nextAccent }));
      if (user) {
        void api.updatePreferences({ accentColor: nextAccent }).catch(() => {
          // ignore offline preference persistence error
        });
      }
    },
    [user]
  );

  const loadUserScans = useCallback(async () => {
    try {
      const res = await api.listScans();
      setScans(res.scans);
      if (res.scans.length > 0) {
        setActiveScanId((prev) => prev || res.scans[0].id);
      }
      return res.scans;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    if (user && screen === 'workspace') {
      void loadUserScans();
    }
  }, [user, screen, loadUserScans]);

  const activeScan = useMemo(
    () => scans.find((s) => s.id === activeScanId) || scans[0] || null,
    [scans, activeScanId]
  );

  const handleAuthenticated = async (
    authenticatedUser: UserProfile,
    serverPrefs?: UserPreferences
  ) => {
    setUser(authenticatedUser);
    if (serverPrefs) {
      setPreferences(serverPrefs);
      setTheme(serverPrefs.theme);
      if (isValidAccentColor(serverPrefs.accentColor)) {
        setAccentColor(serverPrefs.accentColor);
      }
    } else {
      try {
        const res = await api.getPreferences();
        setPreferences(res.preferences);
        setTheme(res.preferences.theme);
        if (isValidAccentColor(res.preferences.accentColor)) {
          setAccentColor(res.preferences.accentColor);
        }
      } catch {
        // keep current theme
      }
    }
    setScreen('workspace');
    const fetchedScans = await loadUserScans();
    if (fetchedScans.length > 0) {
      setActiveScanId(fetchedScans[0].id);
      setActiveTab('dashboard');
    } else {
      setActiveTab('scan');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore logout network errors
    }
    setAuthToken(null);
    setUser(null);
    setScans([]);
    setActiveScanId(null);
    setChatByScanId({});
    setScreen('landing');
  };

  const handleScanComplete = (newScan: ScanRecord) => {
    setScans((prev) => [newScan, ...prev]);
    setActiveScanId(newScan.id);
    setActiveTab('dashboard');
  };

  const handleRunHardenedDemo = async () => {
    try {
      const res = await api.scanDemo('hardened');
      setScans((prev) => [res.scan, ...prev]);
      setActiveScanId(res.scan.id);
      setCompareTargetId(res.scan.id);
      setActiveTab('compare');
    } catch {
      setActiveTab('scan');
    }
  };

  const handleRescanFromHistory = async (target: ScanRecord) => {
    if (target.sourceType === 'demo') {
      try {
        const variant = target.sourceRef.includes('hardened') ? 'hardened' : 'vulnerable';
        const res = await api.scanDemo(variant);
        setScans((prev) => [res.scan, ...prev]);
        setActiveScanId(res.scan.id);
        setActiveTab('dashboard');
        return;
      } catch {
        setActiveTab('scan');
        return;
      }
    }
    if (target.sourceType === 'github' && target.sourceRef.startsWith('https://')) {
      try {
        const res = await api.scanGithub(target.sourceRef);
        setScans((prev) => [res.scan, ...prev]);
        setActiveScanId(res.scan.id);
        setActiveTab('dashboard');
        return;
      } catch {
        setActiveTab('scan');
        return;
      }
    }
    setActiveTab('scan');
  };

  const handleUpdateScan = (updated: ScanRecord) => {
    setScans((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleChatMessagesChange = (scanId: string, nextMessages: ChatTurn[]) => {
    setChatByScanId((prev) => ({
      ...prev,
      [scanId]: nextMessages,
    }));
  };

  const handleOpenFloatingAi = (finding?: Finding | null, prompt?: string) => {
    if (finding !== undefined) {
      setFloatingFocusedFinding(finding);
    }
    if (prompt) {
      setFloatingQueuedPrompt(prompt);
    }
    if (activeTab === 'assistant') {
      setAiDrawerOpen(false);
      setAssistantFocusSignal((n) => n + 1);
    } else {
      setAiDrawerOpen(true);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    await api.deleteScan(scanId);
    setScans((prev) => {
      const remaining = prev.filter((s) => s.id !== scanId);
      if (activeScanId === scanId) {
        setActiveScanId(remaining[0]?.id || null);
      }
      return remaining;
    });
  };

  if (screen === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        onPrimaryAction={() => {
          if (user) {
            setScreen('workspace');
          } else {
            setAuthMode('login');
            setScreen('auth');
          }
        }}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setScreen('auth');
        }}
        onOpenSupport={() => setScreen('public-support')}
      />
    );
  }

  if (screen === 'public-support') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#080B12] dark:text-slate-100">
        <header className="border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-[#080B12]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-6">
            <button
              type="button"
              onClick={() => setScreen('landing')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer dark:text-white"
            >
              SecureDeploy AI
            </button>
            <div className="flex items-center gap-3">
              <ThemeControl theme={theme} onChange={handleChangeTheme} compact />
              <button
                type="button"
                onClick={() => setScreen('landing')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer dark:text-slate-300 dark:hover:text-white"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setScreen('auth');
                }}
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                Scan Your Project
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-10">
          <SupportCentreView />
        </main>
      </div>
    );
  }

  if (screen === 'auth' || !user) {
    return (
      <AuthView
        initialMode={authMode}
        onBackHome={() => setScreen('landing')}
        onAuthenticated={(u, prefs) => void handleAuthenticated(u, prefs)}
      />
    );
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Security Dashboard';
  const activeScanChat = activeScan ? chatByScanId[activeScan.id] || [] : [];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#080B12] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-[#0A0E17]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setScreen('landing')}
            className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-slate-900 cursor-pointer dark:text-white"
          >
            <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>SecureDeploy AI</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border border-sky-500/30 bg-sky-600/10 text-sky-700 dark:bg-sky-600/15 dark:text-sky-300'
                    : 'border border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
            >
              {!avatarError ? (
                <img
                  src="/src/assets/images/avatar_security_lead_1796278870175.jpg"
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="h-8 w-8 shrink-0 rounded-full border border-slate-300 object-cover dark:border-slate-700"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-sky-700 dark:bg-slate-800 dark:text-sky-300">
                  {user.name.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user.organization}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0A0E17]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                SecureDeploy AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium ${
                      activeTab === item.id
                        ? 'bg-sky-600/10 text-sky-700 dark:bg-sky-600/15 dark:text-sky-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="space-y-3 border-t border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">Theme</span>
                <ThemeControl theme={theme} onChange={handleChangeTheme} compact />
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-6 py-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#080B12]/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md border border-slate-300 p-1.5 text-slate-700 lg:hidden dark:border-slate-800 dark:text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 truncate text-xs text-slate-500 dark:text-slate-400">
              <span className="hidden sm:inline">Workspace</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-white">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {scans.length > 0 && (
              <select
                aria-label="Active scan"
                value={activeScan?.id || ''}
                onChange={(e) => setActiveScanId(e.target.value)}
                className="hidden max-w-[230px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none md:block dark:border-slate-700 dark:bg-[#0D1320] dark:text-slate-200"
              >
                {scans.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.projectName} ({s.riskScore}/100)
                  </option>
                ))}
              </select>
            )}

            <div className="hidden sm:block">
              <ThemeControl theme={theme} onChange={handleChangeTheme} compact />
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Scan
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-7">
          {activeTab === 'dashboard' && (
            <SecurityDashboardView
              scan={activeScan}
              allScans={scans}
              chatMessages={activeScanChat}
              onChatMessagesChange={handleChatMessagesChange}
              onUpdateScan={handleUpdateScan}
              onStartNewScan={() => setActiveTab('scan')}
              onQuickRescanDemo={() => void handleRunHardenedDemo()}
              onNavigateCompare={() => setActiveTab('compare')}
              onNavigatePolicy={() => setActiveTab('policy')}
              onNavigateTrends={() => setActiveTab('trends')}
              onOpenFloatingAi={handleOpenFloatingAi}
            />
          )}

          {activeTab === 'scan' && <ScanProjectView onScanComplete={handleScanComplete} />}

          {activeTab === 'dependencies' && (
            <DependencyMapView
              scan={activeScan}
              onGoToScan={() => setActiveTab('scan')}
              onOpenSbom={() => setActiveTab('sbom')}
            />
          )}

          {activeTab === 'sbom' && (
            <SbomView scan={activeScan} onGoToScan={() => setActiveTab('scan')} />
          )}

          {activeTab === 'health' && (
            <HealthCentreView
              scan={activeScan}
              allScans={scans}
              chatMessages={activeScanChat}
              onChatMessagesChange={handleChatMessagesChange}
              onGoToScan={() => setActiveTab('scan')}
              onGoToTrends={() => setActiveTab('trends')}
            />
          )}

          {activeTab === 'trends' && (
            <SecurityTrendsView scans={scans} onGoToScan={() => setActiveTab('scan')} />
          )}

          {activeTab === 'simulator' && (
            <WhatIfSimulatorView scan={activeScan} onGoToScan={() => setActiveTab('scan')} />
          )}

          {activeTab === 'history' && (
            <ScanHistoryView
              scans={scans}
              activeScanId={activeScan?.id || null}
              onViewReport={(s) => {
                setActiveScanId(s.id);
                setActiveTab('report');
              }}
              onOpenDashboard={(s) => {
                setActiveScanId(s.id);
                setActiveTab('dashboard');
              }}
              onCompareWithPrevious={(id) => {
                setCompareTargetId(id);
                setActiveTab('compare');
              }}
              onRescan={(s) => void handleRescanFromHistory(s)}
              onDeleteScan={handleDeleteScan}
              onNewScan={() => setActiveTab('scan')}
            />
          )}

          {activeTab === 'compare' && (
            <CompareScansView
              scans={scans}
              preferredCurrentId={compareTargetId}
              onRunHardenedDemo={() => void handleRunHardenedDemo()}
              onGoToScan={() => setActiveTab('scan')}
            />
          )}

          {activeTab === 'policy' && (
            <PolicySettingsView onPolicySaved={(updatedScans) => setScans(updatedScans)} />
          )}

          {activeTab === 'report' && (
            <SecurityReportView scan={activeScan} onGoToScan={() => setActiveTab('scan')} />
          )}

          {activeTab === 'assistant' && (
            <AiAssistantView
              scan={activeScan}
              allScans={scans}
              chatMessages={activeScanChat}
              onChatMessagesChange={handleChatMessagesChange}
              focusedFinding={floatingFocusedFinding}
              onSelectFocusedFinding={setFloatingFocusedFinding}
              queuedPrompt={floatingQueuedPrompt}
              onPromptConsumed={() => setFloatingQueuedPrompt(null)}
              focusSignal={assistantFocusSignal}
              onGoToScan={() => setActiveTab('scan')}
            />
          )}

          {activeTab === 'support' && <SupportCentreView />}

          {activeTab === 'settings' && (
            <ProfileView
              user={user}
              theme={theme}
              accentColor={accentColor}
              preferences={preferences}
              onChangeTheme={handleChangeTheme}
              onChangeAccentColor={handleChangeAccentColor}
              onPreferencesUpdated={(prefs) => {
                setPreferences(prefs);
                setTheme(prefs.theme);
                if (isValidAccentColor(prefs.accentColor)) {
                  setAccentColor(prefs.accentColor);
                }
              }}
              onUserUpdated={(updated) => setUser(updated)}
              onLogout={() => void handleLogout()}
            />
          )}
        </main>
      </div>

      <FloatingAiChatbot
        open={aiDrawerOpen}
        onToggleOpen={setAiDrawerOpen}
        isOnAssistantPage={activeTab === 'assistant'}
        onFocusAssistantPage={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setAssistantFocusSignal((n) => n + 1);
        }}
        onExpandFullPage={() => {
          setAiDrawerOpen(false);
          setActiveTab('assistant');
          setAssistantFocusSignal((n) => n + 1);
        }}
        activeScan={activeScan}
        chatMessages={activeScanChat}
        onChatMessagesChange={handleChatMessagesChange}
        focusedFinding={floatingFocusedFinding}
        onClearFocusedFinding={() => setFloatingFocusedFinding(null)}
        queuedPrompt={floatingQueuedPrompt}
        onPromptConsumed={() => setFloatingQueuedPrompt(null)}
      />
    </div>
  );
}
