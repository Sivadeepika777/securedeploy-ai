import { AlertCircle, Bot, RotateCcw, ScanSearch, Send, ShieldAlert, Trash2, User } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ChatTurn, Finding, ScanRecord } from '../types';
import { AiSecurityAssistant } from './AiSecurityAssistant';
import { DeploymentGateBadge, SeverityText } from './SeverityBadge';

interface AiAssistantViewProps {
  scan: ScanRecord | null;
  allScans: ScanRecord[];
  chatMessages: ChatTurn[];
  onChatMessagesChange: (scanId: string, nextMessages: ChatTurn[]) => void;
  focusedFinding: Finding | null;
  onSelectFocusedFinding: (finding: Finding | null) => void;
  queuedPrompt: string | null;
  onPromptConsumed: () => void;
  focusSignal: number;
  onGoToScan: () => void;
}

export function AiAssistantView({
  scan,
  allScans,
  chatMessages,
  onChatMessagesChange,
  focusedFinding,
  onSelectFocusedFinding,
  queuedPrompt,
  onPromptConsumed,
  focusSignal,
  onGoToScan,
}: AiAssistantViewProps) {
  // General assistant state when user has not run a scan yet
  const [noScanMessages, setNoScanMessages] = useState<ChatTurn[]>([]);
  const [noScanInput, setNoScanInput] = useState('');
  const [noScanLoading, setNoScanLoading] = useState(false);
  const [noScanError, setNoScanError] = useState<string | null>(null);
  const [lastNoScanPrompt, setLastNoScanPrompt] = useState<string | null>(null);
  const noScanInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!scan && focusSignal) {
      noScanInputRef.current?.focus();
    }
  }, [scan, focusSignal]);

  const sendNoScanQuestion = async (question: string, isRetry = false) => {
    const trimmed = question.trim();
    if (!trimmed || noScanLoading) return;

    const nextHistory: ChatTurn[] = isRetry
      ? noScanMessages
      : [...noScanMessages, { role: 'user', content: trimmed }];
    if (!isRetry) {
      setNoScanMessages(nextHistory);
      setNoScanInput('');
    }
    setNoScanError(null);
    setLastNoScanPrompt(null);
    setNoScanLoading(true);

    try {
      const apiHistory = isRetry ? noScanMessages.slice(0, -1) : noScanMessages;
      const res = await api.askSupportChat({
        message: `Note: No project scan has been executed yet by this user. User question: ${trimmed}`,
        history: apiHistory,
      });
      setNoScanMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setLastNoScanPrompt(trimmed);
      setNoScanError(
        err instanceof Error
          ? err.message
          : 'AI Assistant is temporarily unavailable. Please check the AI configuration and try again.'
      );
    } finally {
      setNoScanLoading(false);
    }
  };

  const handleNoScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendNoScanQuestion(noScanInput);
  };

  const activeFindings = scan
    ? scan.findings.filter((f) => !f.suppressed && f.status !== 'Resolved')
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            AI Security Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ask questions about your project&apos;s security, vulnerabilities, configuration, and
            deployment readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToScan}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-sky-500 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ScanSearch className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span>Scan Project</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Large Chat Workspace */}
        <div className="lg:col-span-8">
          {scan ? (
            <AiSecurityAssistant
              scan={scan}
              messages={chatMessages}
              onMessagesChange={onChatMessagesChange}
              focusedFinding={focusedFinding}
              onClearFocusedFinding={() => onSelectFocusedFinding(null)}
              initialPrompt={queuedPrompt}
              onPromptConsumed={onPromptConsumed}
              focusSignal={focusSignal}
            />
          ) : (
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1320]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      SecureDeploy AI Assistant
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your project has not been scanned yet. Scan a project to enable
                      finding-specific answers.
                    </p>
                  </div>
                </div>
                {noScanMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoScanMessages([]);
                      setNoScanError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div className="border-b border-amber-500/30 bg-amber-500/10 px-5 py-3 text-xs text-amber-800 dark:text-amber-200">
                No scan data available yet. Run a ZIP, GitHub, or Demo scan so the assistant can
                reference your actual findings and score—it will never invent scan results.
              </div>

              <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-[#0A0F1A]">
                {[
                  'How does SecureDeploy AI score projects?',
                  'What checks run before deployment?',
                  'How should I store API keys safely?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={noScanLoading}
                    onClick={() => void sendNoScanQuestion(q)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-sky-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="min-h-[300px] max-h-[460px] space-y-3.5 overflow-y-auto p-5">
                {noScanMessages.length === 0 ? (
                  <div className="flex min-h-[220px] flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
                    <p className="max-w-md">
                      Upload a ZIP archive or enter a public GitHub URL on the Scan Project page, or
                      ask general pre-deployment security questions below.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToScan}
                      className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      Go to Scan Project
                    </button>
                  </div>
                ) : (
                  noScanMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {m.role === 'assistant' && (
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      )}
                      <div
                        className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                          m.role === 'user'
                            ? 'bg-sky-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-200'
                        }`}
                      >
                        {m.content}
                      </div>
                      {m.role === 'user' && (
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <User className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  ))
                )}

                {noScanLoading && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Analyzing your question...
                  </p>
                )}

                {noScanError && (
                  <div
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{noScanError}</span>
                    </div>
                    {lastNoScanPrompt && (
                      <button
                        type="button"
                        onClick={() => void sendNoScanQuestion(lastNoScanPrompt, true)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/40 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 bg-slate-50 px-5 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-[#0A0F1A] dark:text-slate-400">
                AI suggestions are advisory and should be reviewed before applying to production.
              </div>

              <form
                onSubmit={handleNoScanSubmit}
                className="flex gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
              >
                <input
                  ref={noScanInputRef}
                  type="text"
                  value={noScanInput}
                  onChange={(e) => setNoScanInput(e.target.value)}
                  placeholder="Ask SecureDeploy AI Assistant..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={noScanLoading || !noScanInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Right Context Panel: Active Scan Telemetry + Finding Focus Picker */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Active Scan Context
            </h2>
            {scan ? (
              <div className="mt-4 space-y-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Project</p>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {scan.projectName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500 dark:text-slate-400">Security Score</p>
                    <p className="mt-0.5 font-mono text-lg font-bold text-sky-600 tabular-nums dark:text-sky-400">
                      {scan.riskScore}/100
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-slate-500 dark:text-slate-400">Deployment Readiness</p>
                  <DeploymentGateBadge status={scan.deploymentStatus} />
                </div>

                <div className="grid grid-cols-4 gap-2 border-t border-slate-200 pt-3 text-center dark:border-slate-800">
                  <div>
                    <p className="text-[11px] text-slate-500">Crit</p>
                    <p className="font-mono font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      {scan.severityCounts.Critical}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">High</p>
                    <p className="font-mono font-bold text-orange-600 tabular-nums dark:text-orange-400">
                      {scan.severityCounts.High}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Med</p>
                    <p className="font-mono font-bold text-amber-600 tabular-nums dark:text-amber-300">
                      {scan.severityCounts.Medium}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Low</p>
                    <p className="font-mono font-bold text-sky-600 tabular-nums dark:text-sky-400">
                      {scan.severityCounts.Low}
                    </p>
                  </div>
                </div>

                <p className="border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Historical context available: {allScans.length} recorded scan
                  {allScans.length === 1 ? '' : 's'}.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No scan selected yet. Run a scan to feed live vulnerabilities, dependencies, Docker,
                and IaC data into the AI Assistant.
              </p>
            )}
          </div>

          {scan && activeFindings.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1320]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  <ShieldAlert className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Focus a Vulnerability</span>
                </h2>
                {focusedFinding && (
                  <button
                    type="button"
                    onClick={() => onSelectFocusedFinding(null)}
                    className="text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400 cursor-pointer"
                  >
                    Clear focus
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Click any finding to lock its file, line, and severity context into your chat.
              </p>

              <div className="mt-3 max-h-[300px] space-y-2 overflow-y-auto">
                {activeFindings.slice(0, 12).map((f) => {
                  const isFocused = focusedFinding?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelectFocusedFinding(isFocused ? null : f)}
                      className={`w-full rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
                        isFocused
                          ? 'border-sky-500 bg-sky-500/10'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#080B12] dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <SeverityText severity={f.severity} />
                        <span className="font-mono text-[10px] text-slate-500">{f.category}</span>
                      </div>
                      <p className="mt-1 truncate font-medium text-slate-900 dark:text-white">
                        {f.title}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {f.file}
                        {f.line ? `:${f.line}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
