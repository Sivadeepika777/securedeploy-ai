import { AlertTriangle, BookOpen, Bot, HelpCircle, Send, ShieldQuestion, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ChatTurn } from '../types';

const FAQ_ITEMS = [
  {
    q: 'How does SecureDeploy AI calculate the 0–100 Risk Score?',
    a: 'Starting from 100, the orchestrator deducts weighted points for each active finding: Critical (-16), High (-8), Medium (-4), and Low (-1.5), clamped between 8 and 100. Suppressed false positives or ignored findings are excluded from active scoring while remaining in your audit trail.',
  },
  {
    q: 'Does a READY TO DEPLOY status guarantee zero security vulnerabilities?',
    a: 'No. Automated static and configuration checks catch common pre-deployment risks (leaked secrets, outdated dependencies, insecure Docker/Terraform settings), but they complement—never replace—penetration testing, runtime monitoring, and manual code review.',
  },
  {
    q: 'Which files and package ecosystems are supported?',
    a: 'SecureDeploy AI scans JavaScript/TypeScript, Python, Java, configuration files (.env, YAML, JSON, properties), Dockerfiles, docker-compose, Terraform (.tf), and Kubernetes manifests. Dependency scanning supports package.json, requirements.txt, and pom.xml, and exports CycloneDX 1.5 SBOMs.',
  },
  {
    q: 'Why did my public GitHub URL fail to scan?',
    a: 'Only public HTTPS github.com repositories are permitted. Private repositories, non-GitHub URLs, or repositories exceeding GitHub unauthenticated rate limits cannot be fetched directly—download the repository as a .zip and use Option A instead.',
  },
];

const GLOSSARY = [
  {
    term: 'Hardcoded Secret',
    def: 'An API token, password, or private key written directly inside source or config files instead of injected via runtime environment variables.',
  },
  {
    term: 'Prototype Pollution',
    def: 'A JavaScript vulnerability where untrusted object keys (__proto__) alter Object.prototype across the runtime process.',
  },
  {
    term: 'Non-Root Container',
    def: 'Running Docker or Kubernetes workloads under an unprivileged user (UID > 0) to limit damage if an attacker compromises the app.',
  },
  {
    term: 'Open CIDR (0.0.0.0/0)',
    def: 'A firewall or security group rule accepting inbound connections from every IP address on the public internet.',
  },
];

export function SupportCentreView() {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const nextHistory: ChatTurn[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);
    try {
      const res = await api.askSupportChat({ message: trimmed, history: messages });
      setMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI Support Assistant is currently unavailable. Please retry in a moment.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Support Centre
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Security glossary, scanner documentation, troubleshooting, and AI support assistance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Documentation, FAQ & Glossary */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Frequently Asked Questions &amp; Troubleshooting
              </h2>
            </div>
            <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q} className="py-3.5 first:pt-0 last:pb-0">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{item.q}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Security Terminology &amp; Common Issues
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {GLOSSARY.map((g) => (
                <div
                  key={g.term}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-[#080B12]"
                >
                  <p className="font-semibold text-slate-900 dark:text-white">{g.term}</p>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{g.def}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: AI Support Chatbot */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-[#0D1320]">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <ShieldQuestion
                className="h-5 w-5 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  AI Support Chatbot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ask about scanner rules, remediation steps, or troubleshooting.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800/80 dark:bg-[#0A0F1A]">
            {[
              'How does the Docker scanner work?',
              'How do I fix a leaked .env file?',
              'What does DEPLOYMENT BLOCKED mean?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-sky-500/50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] min-h-[260px] flex-1 space-y-3 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <p className="pt-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Ask any question about SecureDeploy AI scanners, risk gates, or DevSecOps fixes.
              </p>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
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
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Analyzing your question...
              </p>
            )}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 px-4 pt-2.5 pb-1 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            AI suggestions are advisory and should be reviewed before applying to production.
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 p-4 pt-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask support..."
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#080B12] dark:text-white dark:placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
