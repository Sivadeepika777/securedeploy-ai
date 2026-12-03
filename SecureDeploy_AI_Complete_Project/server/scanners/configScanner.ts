import crypto from 'node:crypto';
import type { Finding, Severity } from '../types.ts';

interface ConfigRule {
  title: string;
  severity: Severity;
  regex: RegExp;
  whyDangerous: string;
  potentialImpact: string;
  recommendedFix: string;
  reference: string;
}

const CONFIG_RULES: ConfigRule[] = [
  {
    title: 'Debug Mode Enabled in Application Configuration',
    severity: 'High',
    regex: /\b(DEBUG\s*[:=]\s*true|app\.debug\s*=\s*True|spring\.devtools|NODE_ENV\s*[:=]\s*["']?development["']?)\b/i,
    whyDangerous:
      'Debug mode exposes interactive consoles, full stack traces, internal file paths, and environment variables to end users on unhandled errors.',
    potentialImpact:
      'Attackers can map internal application structure, harvest sensitive configuration details, or execute code via exposed debuggers.',
    recommendedFix:
      'Set DEBUG=false and NODE_ENV=production in production configuration files and enforce centralized error logging.',
    reference: 'OWASP A05:2021 Security Misconfiguration · CWE-489',
  },
  {
    title: 'TLS Certificate Verification Disabled',
    severity: 'Critical',
    regex: /(rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0["']?|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true)/i,
    whyDangerous:
      'Disabling TLS verification makes HTTPS connections accept forged or self-signed certificates without validation.',
    potentialImpact:
      'Man-in-the-middle attackers on the network can intercept or tamper with encrypted API traffic and credentials.',
    recommendedFix:
      'Remove rejectUnauthorized: false / verify=False and install trusted CA certificates instead of bypassing TLS validation.',
    reference: 'OWASP A02:2021 Cryptographic Failures · CWE-295',
  },
  {
    title: 'Overly Permissive CORS Origin with Credentials',
    severity: 'High',
    regex: /(Access-Control-Allow-Origin["']?\s*[:=]\s*["']\*["']|origin\s*:\s*(true|["']\*["']))/i,
    whyDangerous:
      'Allowing wildcard origins (*) lets arbitrary third-party websites issue cross-origin requests to your backend endpoints.',
    potentialImpact:
      'Cross-site data theft or unauthorized authenticated actions if combined with permissive credential headers.',
    recommendedFix:
      'Restrict CORS origin to an explicit allowlist of trusted frontend domains.',
    reference: 'CWE-942 Permissive Cross-domain Policy',
  },
  {
    title: 'Weak Cookie Security Flags (httpOnly / secure disabled)',
    severity: 'Medium',
    regex: /(httpOnly\s*:\s*false|secure\s*:\s*false|sameSite\s*:\s*["']?none["']?(?![^}]*secure\s*:\s*true))/i,
    whyDangerous:
      'Cookies without HttpOnly can be stolen by client-side JavaScript via XSS, and cookies without Secure can travel over unencrypted HTTP.',
    potentialImpact: 'Session token theft and account takeover.',
    recommendedFix:
      'Set httpOnly: true, secure: true, and appropriate sameSite attributes on all authentication cookies.',
    reference: 'CWE-614 / CWE-1004 Insecure Cookie Flags',
  },
  {
    title: 'Sensitive Database or Admin Port Exposed on All Interfaces',
    severity: 'Medium',
    regex: /(0\.0\.0\.0:(5432|3306|27017|6379|9200)|host\s*[:=]\s*["']0\.0\.0\.0["'])/i,
    whyDangerous:
      'Binding internal databases or debug services to 0.0.0.0 exposes them across all network interfaces rather than localhost or private VPC subnets.',
    potentialImpact: 'External network scanning and brute-force attacks against internal services.',
    recommendedFix:
      'Bind internal services to 127.0.0.1 or private internal network interfaces and enforce firewall rules.',
    reference: 'CWE-284 Improper Access Control',
  },
];

export function runConfigScanner(files: Record<string, string>): {
  findings: Finding[];
  checksPerformed: number;
} {
  const findings: Finding[] = [];
  let checksPerformed = 0;

  for (const [filePath, content] of Object.entries(files)) {
    const normalized = filePath.replace(/\\/g, '/');
    const lines = content.split(/\r?\n/);

    lines.forEach((lineText, idx) => {
      const trimmed = lineText.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) return;

      for (const rule of CONFIG_RULES) {
        checksPerformed += 1;
        if (rule.regex.test(lineText)) {
          findings.push({
            id: `cfg-${crypto.randomUUID().slice(0, 8)}`,
            title: rule.title,
            severity: rule.severity,
            category: 'Configuration',
            file: normalized,
            line: idx + 1,
            snippet: trimmed.slice(0, 120),
            detectedIssue: `${rule.title} detected in ${normalized} at line ${idx + 1}.`,
            whyDangerous: rule.whyDangerous,
            potentialImpact: rule.potentialImpact,
            recommendedFix: rule.recommendedFix,
            reference: rule.reference,
            status: 'Open',
            priority:
              rule.severity === 'Critical' || rule.severity === 'High' ? 'Fix First' : 'Fix Next',
          });
        }
      }
    });
  }

  return { findings, checksPerformed };
}
