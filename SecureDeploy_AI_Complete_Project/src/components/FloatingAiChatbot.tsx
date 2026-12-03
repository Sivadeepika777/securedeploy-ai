import {
  AlertCircle,
  Bot,
  Maximize2,
  MessageSquare,
  RotateCcw,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ChatTurn, Finding, ScanRecord } from '../types';
import { AiSecurityAssistant } from './AiSecurityAssistant';

interface FloatingAiChatbotProps {
  open: boolean;
  onToggleOpen: (open: boolean) => void;
  isOnAssistantPage: boolean;
  onFocusAssistantPage: () => void;
  onExpandFullPage: () => void;
  activeScan: ScanRecord | null;
  chatMessages: ChatTurn[];
  onChatMessagesChange: (scanId: string, nextMessages: ChatTurn[]) => void;
  focusedFinding: Finding | null;
  onClearFocusedFinding: () => void;
  queuedPrompt: string | null;
  onPromptConsumed: () => void;
}

export function FloatingAiChatbot({
  open,
  onToggleOpen,
  isOnAssistantPage,
  onFocusAssistantPage,
  onExpandFullPage,
  activeScan,
  chatMessages,
  onChatMessagesChange,
  focusedFinding,
  onClearFocusedFinding,
  queuedPrompt,
  onPromptConsumed,
}: FloatingAiChatbotProps) {
  // General fallback chat state when user hasn't scanned a project yet
  const [generalMessages, setGeneralMessages] = useState<ChatTurn[]>([]);
  const [generalInput, setGeneralInput] = useState('');
  const [generalLoading, setGeneralLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [lastGeneralPrompt, setLastGeneralPrompt] = useState<string | null>(null);

  const sendGeneralQuestion = async (question: string, isRetry = false) => {
    const trimmed = question.trim();
    if (!trimmed || generalLoading) return;

    const nextHistory: ChatTurn[] = isRetry
      ? generalMessages
      : [...generalMessages, { role: 'user', content: trimmed }];
    if (!isRetry) {
      setGeneralMessages(nextHistory);
      setGeneralInput('');
    }
    setGeneralError(null);
    setLastGeneralPrompt(null);
    setGeneralLoading(true);

    try {
      const apiHistory = isRetry ? generalMessages.slice(0, -1) : generalMessages;
      const res = await api.askSupportChat({ message: trimmed, history: apiHistory });
      setGeneralMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setLastGeneralPrompt(trimmed);
      setGeneralError(
        err instanceof Error
          ? err.message
          : 'AI Assistant is temporarily unavailable. Please check the AI configuration and try again.'
      );
    } finally {
      setGeneralLoading(false);
    }
  };

  const handleGeneralSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendGeneralQuestion(generalInput);
  };

  const showFloatingDrawer = open && !isOnAssistantPage;

  return (
    <div className="fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6">
      {!showFloatingDrawer ? (
        <button
          type="button"
          onClick={() => {
            if (isOnAssistantPage) {
              onFocusAssistantPage();
            } else {
              onToggleOpen(true);
            }
          }}
          aria-label="Open SecureDeploy AI Assistant"
          className="inline-flex items-center gap-2.5 rounded-xl bg-sky-600 px-4 py-3 text-xs font-semibold text-white shadow-xl transition-transform hover:scale-[1.02] hover:bg-sky-500 cursor-pointer"
        >
          <Bot className="h-4 w-4 text-white" aria-hidden="true" />
          <span>AI Assistant</span>
          <MessageSquare className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
        </button>
      ) : (
        <div className="flex w-[calc(100vw-2rem)] max-w-[440px] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0D1320]">
          {activeScan ? (
            <AiSecurityAssistant
              scan={activeScan}
              messages={chatMessages}
              onMessagesChange={onChatMessagesChange}
              focusedFinding={focusedFinding}
              onClearFocusedFinding={onClearFocusedFinding}
              initialPrompt={queuedPrompt}
              onPromptConsumed={onPromptConsumed}
              compact
              onClose={() => onToggleOpen(false)}
              onExpandFullPage={onExpandFullPage}
            />
          ) : (
            <div className="flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      SecureDeploy AI Assistant
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Run a project scan for finding-specific guidance or ask general security
                      questions.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {generalMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setGeneralMessages([]);
                        setGeneralError(null);
                      }}
                      aria-label="Clear chat history"
                      className="rounded p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onExpandFullPage}
                    title="Open AI Assistant Page"
                    aria-label="Open AI Assistant Page"
                    className="rounded p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleOpen(false)}
                    aria-label="Minimize AI Assistant"
                    className="rounded p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-[#0A0F1A]">
                {[
                  'How does SecureDeploy AI score projects?',
                  'How can I secure exposed secrets?',
                  'What does DEPLOYMENT BLOCKED mean?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={generalLoading}
                    onClick={() => void sendGeneralQuestion(q)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:border-sky-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="max-h-[300px] min-h-[200px] space-y-3 overflow-y-auto p-4">
                {generalMessages.length === 0 ? (
                  <p className="pt-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Your project has not been scanned yet. Upload a ZIP or scan a GitHub repo to
                    unlock vulnerability-grounded answers, or ask a DevSecOps question below.
                  </p>
                ) : (
                  generalMessages.map((m, idx) => (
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

                {generalLoading && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Analyzing your question...
                  </p>
                )}

                {generalError && (
                  <div
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{generalError}</span>
                    </div>
                    {lastGeneralPrompt && (
                      <button
                        type="button"
                        onClick={() => void sendGeneralQuestion(lastGeneralPrompt, true)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/40 bg-white/80 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 bg-slate-50 px-4 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-[#0A0F1A] dark:text-slate-400">
                AI suggestions are advisory and should be reviewed before applying to production.
              </div>

              <form
                onSubmit={handleGeneralSubmit}
                className="flex gap-2 border-t border-slate-200 p-3.5 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={generalInput}
                  onChange={(e) => setGeneralInput(e.target.value)}
                  placeholder="Ask SecureDeploy AI Assistant..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={generalLoading || !generalInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
