import {
  ArrowRight,
  Container,
  FileCode2,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { ThemeMode } from '../types';
import { ThemeControl } from './ThemeControl';

interface LandingPageProps {
  isAuthenticated: boolean;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onPrimaryAction: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenSupport: () => void;
}

export function LandingPage({
  isAuthenticated,
  theme,
  onChangeTheme,
  onPrimaryAction,
  onOpenAuth,
  onOpenSupport,
}: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [pipelineImgError, setPipelineImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-[#080B12] dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#080B12]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            SecureDeploy AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#architecture"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Scanners
            </a>
            <button
              type="button"
              onClick={onOpenSupport}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Support
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onPrimaryAction}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Scan Your Project'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top">
        <section className="mx-auto max-w-7xl px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="mb-4 text-xs font-medium tracking-wider text-sky-600 dark:text-sky-400">
                Pre-Deployment DevSecOps Platform
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08 }}
              >
                Secure Your Code Before It Reaches Production.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Scan your project in one click. Detect vulnerabilities, misconfigurations and
                dependency risks before deployment.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Scan Your Project</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  How It Works
                </a>
              </div>

              {!isAuthenticated && (
                <div className="mt-5 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="hover:text-slate-900 dark:hover:text-slate-200 underline underline-offset-4 cursor-pointer"
                  >
                    Sign in to existing account
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="hover:text-slate-900 dark:hover:text-slate-200 underline underline-offset-4 cursor-pointer"
                  >
                    Create developer workspace
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800 dark:bg-[#0D1320]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_security_architecture_1796278872448.jpg"
                    alt="Layered anodized aluminum and smoked glass security architecture"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#0E1628] to-slate-950 p-8 text-center">
                    <ShieldCheck className="h-12 w-12 text-sky-400" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-slate-200">
                      Automated Pre-Deployment Security Gate
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B12]/90 via-[#080B12]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-slate-200">
                    <div>
                      <span className="text-slate-400">Pipeline Gate</span>
                      <p className="mt-0.5 font-medium text-white">
                        Secrets · Dependencies · Docker · Terraform · SBOM
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-slate-400">Policy Output</span>
                      <p className="mt-0.5 font-semibold text-sky-300">0–100 Risk Score</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Security Statistics Strip */}
          <div className="mt-12 grid grid-cols-2 gap-6 border-y border-slate-200 py-7 dark:border-slate-800/80 lg:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                6 Engines
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Modular scanners for secrets, packages, configs, Docker, IaC, and code
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                &lt; 2s
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Pre-deployment static analysis across archives and public repos
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                CycloneDX
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Instant Software Bill of Materials export with CVE advisory mapping
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                100%
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Scan-grounded AI remediation guidance without hallucinated CVEs
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="mx-auto max-w-7xl px-6 py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl [text-wrap:balance]">
              Built for Developers Shipping Under Pressure
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              One-click pre-deployment scanning replaces fragmented CLI tools with unified risk
              scoring, plain-language explanations, SBOM generation, and scan-over-scan
              verification.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] md:col-span-2">
              <div className="flex items-center gap-3 text-sky-600 dark:text-sky-400">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  01. One-Click Multi-Layer Scanning
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Upload a project ZIP archive or link a public GitHub repository. Six specialized
                scanner modules inspect source files, manifests, containers, and infrastructure
                templates in a single pass—flagging hardcoded keys, exposed .env files, vulnerable
                packages, and cloud misconfigurations.
              </p>
              <div className="mt-5 flex flex-wrap gap-6 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                <span>ZIP Archives up to 15 MB</span>
                <span aria-hidden="true">·</span>
                <span>Public GitHub Repositories</span>
                <span aria-hidden="true">·</span>
                <span>Built-in Vulnerable Demo Mode</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  02. Grounded AI Security Assistant
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Ask why any vulnerability is dangerous, which issue to patch first, or how to fix a
                specific line. Responses strictly reference your actual scan findings.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320]">
              <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
                <GitBranch className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  03. Dependency Map &amp; SBOM
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Trace how packages connect down to transitive libraries, inspect CVE advisories on
                click, and export CycloneDX 1.5 SBOM files.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] md:col-span-2">
              <div className="flex items-center gap-3 text-sky-600 dark:text-sky-400">
                <Layers className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  04. What-If Simulator, Custom Policy &amp; Scan Trends
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Model remediation or risk changes before deploying, enforce custom team security
                policies, suppress false positives with audit trails, and compare Before vs. After
                scans with historical trend analytics.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800 dark:bg-[#0D1320]">
                {!pipelineImgError ? (
                  <img
                    src="/src/assets/images/security_pipeline_visual_1796278869617.jpg"
                    alt="Modular security inspection blocks connected in an automated pipeline"
                    referrerPolicy="no-referrer"
                    onError={() => setPipelineImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-900 p-8">
                    <Container className="h-12 w-12 text-sky-400" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-center lg:col-span-6">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl [text-wrap:balance]">
                From Code Upload to Deployment Gate in Seconds
              </h2>
              <div className="mt-6 space-y-5">
                <div className="border-b border-slate-200 pb-4 dark:border-slate-800/80">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    01. Connect Source Archive or GitHub Repository
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Drop a project ZIP, paste a public GitHub URL, or launch the built-in FinLedger
                    vulnerable sample project.
                  </p>
                </div>
                <div className="border-b border-slate-200 pb-4 dark:border-slate-800/80">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    02. Run 8-Stage Modular Security Analysis
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Dedicated engines inspect secrets, package manifests, runtime configs,
                    Dockerfiles, and Terraform/Kubernetes templates.
                  </p>
                </div>
                <div className="border-b border-slate-200 pb-4 dark:border-slate-800/80">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    03. Remediate with Priority Fixes &amp; AI Guidance
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Tackle ranked Fix First items, inspect line-level risk explanations, and verify
                    fixes with a fresh re-scan comparison.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    04. Export Report, SBOM &amp; Verify Deployment Readiness
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Download a full PDF security report and CycloneDX SBOM evaluated against your
                    policy gate.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Modular Scanners Breakdown */}
        <section id="architecture" className="mx-auto max-w-7xl px-6 py-12">
          <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-[#0D1320]">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white sm:text-2xl">
                  Six Modular Security Inspection Engines
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Each scanner runs independently and contributes to your 6-category Security Score.
                </p>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Advisory Pre-Deployment Checks · Extensible Architecture
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: KeyRound,
                  title: 'Secret Security Scanner',
                  desc: 'Flags API keys, database credentials, private keys, JWT secrets, and committed .env files.',
                },
                {
                  icon: FileCode2,
                  title: 'Dependency Security Scanner',
                  desc: 'Parses package.json, requirements.txt, and pom.xml to catch vulnerable or unpinned packages.',
                },
                {
                  icon: Lock,
                  title: 'Configuration Security Scanner',
                  desc: 'Detects debug flags, disabled TLS verification, wildcard CORS, and weak cookie policies.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Code Security Scanner',
                  desc: 'Identifies SQL string interpolation, unsafe exec/eval calls, XSS sinks, and weak hashing.',
                },
                {
                  icon: Container,
                  title: 'Docker Security Scanner',
                  desc: 'Audits Dockerfiles and compose manifests for root execution, :latest tags, and leaked ENV tokens.',
                },
                {
                  icon: Layers,
                  title: 'IaC Security Scanner',
                  desc: 'Checks Terraform and Kubernetes files for 0.0.0.0/0 rules, public buckets, and unencrypted storage.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="space-y-2">
                    <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                      <Icon className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Call to Action */}
        <section className="mx-auto max-w-7xl px-6 py-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-gradient-to-r dark:from-[#0E1525] dark:to-[#0B101C] md:flex-row md:items-center">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                Ready to run your pre-deployment check?
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Sign in or launch the interactive Demo Workspace to inspect findings, test What-If
                scenarios, export SBOMs, and generate a deployment readiness report.
              </p>
            </div>
            <button
              type="button"
              onClick={onPrimaryAction}
              className="rounded-lg bg-sky-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Scan Your Project'}
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Professional Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#070A10]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              SecureDeploy AI
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Pre-deployment static and configuration review prototype. Results are advisory
              recommendations, not a guarantee of complete security.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
            <ThemeControl theme={theme} onChange={onChangeTheme} />
            <button
              type="button"
              onClick={onOpenSupport}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Support Centre
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Sign Up
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
