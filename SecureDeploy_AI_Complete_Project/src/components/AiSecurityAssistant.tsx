import { AlertCircle, Bot, Maximize2, RotateCcw, Send, Trash2, User, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ChatTurn, Finding, ScanRecord } from '../types';

interface AiSecurityAssistantProps {
  scan: ScanRecord;
  messages: ChatTurn[];
  onMessagesChange: (scanId: string, nextMessages: ChatTurn[]) => void;
  focusedFinding?: Finding | null;
  onClearFocusedFinding?: () => void;
  initialPrompt?: string | null;
  onPromptConsumed?: () => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  focusSignal?: number;
  onClose?: () => void;
  onExpandFullPage?: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Explain my security score',
  'What should I fix first?',
  'Explain my critical vulnerabilities',
  'How can I improve my security score?',
  'Is my project ready for deployment?',
  'Explain this dependency vulnerability',
  'How do I fix this misconfiguration?',
];

export function AiSecurityAssistant({
  scan,
  messages,
  onMessagesChange,
  focusedFinding,
  onClearFocusedFinding,
  initialPrompt,
  onPromptConsumed,
  title = 'SecureDeploy AI Assistant',
  subtitle = 'Context-aware DevSecOps assistant grounded strictly in your current scan results.',
  compact = false,
  focusSignal,
  onClose,
  onExpandFullPage,
}: AiSecurityAssistantProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const messagesRef = useRef<ChatTurn[]>(messages);
  messagesRef.current = messages;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (focusSignal) {
      inputRef.current?.focus();
    }
  }, [focusSignal]);

  const sendQuestion = async (
    question: string,
    overrideFindingId?: string,
    isRetry = false
  ) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const currentHistory = messagesRef.current;
    const nextHistory: ChatTurn[] = isRetry
      ? currentHistory
      : [...currentHistory, { role: 'user', content: trimmed }];

    if (!isRetry) {
      onMessagesChange(scan.id, nextHistory);
      setInput('');
    }
    setError(null);
    setLastFailedPrompt(null);
    setLoading(true);

    try {
      const apiHistory = isRetry ? currentHistory.slice(0, -1) : currentHistory;
      const res = await api.askSecurityAssistant({
        scanId: scan.id,
        message: trimmed,
        history: apiHistory,
        focusedFindingId: overrideFindingId || focusedFinding?.id,
      });
      onMessagesChange(scan.id, [...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setLastFailedPrompt(trimmed);
      setError(
        err instanceof Error
          ? err.message
          : 'AI Assistant is temporarily unavailable. Please check the AI configuration and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      void sendQuestion(initialPrompt, focusedFinding?.id);
      onPromptConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleClearChat = () => {
    onMessagesChange(scan.id, []);
    setError(null);
    setLastFailedPrompt(null);
  };

  return (
    <div
      className={`flex flex-col ${
        compact
          ? 'h-full bg-white dark:bg-[#0D1320]'
          : 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1320]'
      }`}
    >
      <div className="border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!compact && (
              <span className="hidden font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums sm:inline">
                {scan.projectName} · {scan.riskScore}/100 · C:{scan.severityCounts.Critical} H:
                {scan.severityCounts.High}
              </span>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            {compact && onExpandFullPage && (
              <button
                type="button"
                onClick={onExpandFullPage}
                title="Open AI Assistant Page"
                aria-label="Open AI Assistant Page"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Minimize AI Assistant"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {compact && (
          <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Context: {scan.projectName} · Score {scan.riskScore}/100 · C:{scan.severityCounts.Critical}{' '}
            H:{scan.severityCounts.High} M:{scan.severityCounts.Medium} L:{scan.severityCounts.Low}
          </p>
        )}

        {focusedFinding && (
          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs">
            <div className="min-w-0">
              <span className="font-semibold text-sky-700 dark:text-sky-300">
                Selected Finding:{' '}
              </span>
              <span className="text-slate-800 dark:text-slate-200">
                {focusedFinding.title} ({focusedFinding.severity}) in{' '}
                <span className="font-mono">
                  {focusedFinding.file}
                  {focusedFinding.line ? `:${focusedFinding.line}` : ''}
                </span>
              </span>
            </div>
            {onClearFocusedFinding && (
              <button
                type="button"
                onClick={onClearFocusedFinding}
                aria-label="Clear focused finding context"
                className="rounded p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#0A0F1A]">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(q)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-700 transition-colors hover:border-sky-500/60 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Log */}
      <div
        ref={scrollRef}
        className={`flex-1 space-y-3.5 overflow-y-auto p-4 ${
          compact ? 'min-h-[220px] max-h-[340px]' : 'min-h-[320px] max-h-[500px]'
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[170px] flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
            <p className="max-w-md leading-relaxed">
              Ask about any vulnerability detected in <strong>{scan.projectName}</strong>, why your
              security score is {scan.riskScore}/100, or click a suggested question above for
              step-by-step remediation guidance.
            </p>
          </div>
        ) : (
          messages.map((m, idx) => (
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

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Bot className="h-4 w-4 text-sky-500" aria-hidden="true" />
            <span>Analyzing scan context and generating remediation guidance...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">AI Assistant Unavailable</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={() => void sendQuestion(lastFailedPrompt, focusedFinding?.id, true)}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/40 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-white dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Advisory Disclaimer */}
      <div className="border-t border-slate-200 bg-slate-50 px-4 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-[#0A0F1A] dark:text-slate-400">
        AI suggestions are advisory and should be reviewed by an engineer before applying to code.
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex gap-2 border-t border-slate-200 p-3.5 dark:border-slate-800"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask why an issue is dangerous, how to fix it, or follow up..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
