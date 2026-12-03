import crypto from 'node:crypto';
import type { Finding, Severity } from '../types.ts';

interface SecretPatternRule {
  title: string;
  severity: Severity;
  regex: RegExp;
  whyDangerous: string;
  potentialImpact: string;
  recommendedFix: string;
  reference: string;
}

const SECRET_RULES: SecretPatternRule[] = [
  {
    title: 'Hardcoded Cloud or API Key Detected',
    severity: 'Critical',
    regex: /\b(AIza[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16}|sk_live_[0-9A-Za-z]{16,}|ghp_[0-9A-Za-z]{20,}|xoxb-[0-9A-Za-z-]{16,})\b/,
    whyDangerous:
      'API keys committed directly into source code are permanently recorded in version history and can be extracted by anyone with repository or bundle access.',
    potentialImpact:
      'Unauthorized consumption of cloud/third-party quotas, data exfiltration, or lateral access to connected services.',
    recommendedFix:
      'Revoke and rotate the exposed credential immediately. Move the secret into an environment variable loaded at runtime via process.env or a secret manager.',
    reference: 'OWASP A07:2021 · CWE-798 Hardcoded Credentials',
  },
  {
    title: 'Private Cryptographic Key Committed',
    severity: 'Critical',
    regex: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
    whyDangerous:
      'Private keys authenticate servers, sign tokens, or decrypt sensitive traffic. Storing them in source files compromises the identity and encryption boundary.',
    potentialImpact:
      'Attackers can impersonate your service, forge signed tokens, or decrypt captured traffic.',
    recommendedFix:
      'Remove the private key file from the repository, revoke the corresponding certificate/keypair, and inject keys via a managed KMS or mounted runtime secret.',
    reference: 'CWE-321 Use of Hard-coded Cryptographic Key',
  },
  {
    title: 'Database Connection String with Embedded Password',
    severity: 'Critical',
    regex: /(postgres|postgresql|mysql|mongodb(\+srv)?|redis):\/\/[^:\s/]+:[^@\s"']{4,}@[^\s"']+/,
    whyDangerous:
      'Database URIs containing inline usernames and passwords expose full database credentials to every developer, CI log, or artifact viewer.',
    potentialImpact:
      'Direct unauthorized read/write access to production customer records and application state.',
    recommendedFix:
      'Replace embedded credentials with environment variable placeholders (e.g., DATABASE_URL) injected securely by your deployment platform.',
    reference: 'CWE-259 Use of Hard-coded Password',
  },
  {
    title: 'Hardcoded Secret, Token, or Password Assignment',
    severity: 'High',
    regex:
      /\b(jwt_?secret|session_?secret|api_?secret|client_?secret|db_?password|admin_?password|auth_?token)\b\s*[:=]\s*["'][^"'\s]{8,}["']/i,
    whyDangerous:
      'Static secrets assigned in code or config files cannot be rotated independently of deployments and often leak across branches and build artifacts.',
    potentialImpact:
      'Session hijacking, JWT forgery, or unauthorized administrative login if the codebase is accessed.',
    recommendedFix:
      'Load secrets exclusively from server-side environment variables and ensure no fallback literal strings remain in code.',
    reference: 'OWASP A02:2021 · CWE-798',
  },
];

function maskSnippet(line: string): string {
  return line
    .trim()
    .slice(0, 120)
    .replace(/([A-Za-z0-9+/=_-]{8})([A-Za-z0-9+/=_-]{6,})/g, '$1******');
}

export function runSecretScanner(files: Record<string, string>): {
  findings: Finding[];
  checksPerformed: number;
} {
  const findings: Finding[] = [];
  let checksPerformed = 0;

  for (const [filePath, content] of Object.entries(files)) {
    const normalizedPath = filePath.replace(/\\/g, '/');
    const baseName = normalizedPath.split('/').pop() || normalizedPath;

    // Check for committed .env files (excluding .env.example / .env.sample / .env.template)
    checksPerformed += 1;
    if (
      (baseName === '.env' ||
        baseName === '.env.local' ||
        baseName === '.env.production' ||
        baseName === '.env.development') &&
      !baseName.includes('example') &&
      !baseName.includes('sample') &&
      !baseName.includes('template')
    ) {
      findings.push({
        id: `sec-${crypto.randomUUID().slice(0, 8)}`,
        title: `Exposed Environment File Committed (${baseName})`,
        severity: 'Critical',
        category: 'Secrets',
        file: normalizedPath,
        line: 1,
        snippet: 'Environment configuration file bundled inside project artifact',
        detectedIssue: `A sensitive environment file (${normalizedPath}) is included directly in the project source.`,
        whyDangerous:
          '.env files typically hold live API keys, database passwords, and signing secrets. Including them in repositories or ZIP deployments exposes all environment credentials at once.',
        potentialImpact:
          'Complete compromise of third-party integrations, databases, and user sessions.',
        recommendedFix:
          'Remove the .env file from version control and deployment bundles, add .env* to .gitignore and .dockerignore, and configure variables in your hosting environment.',
        reference: 'OWASP A05:2021 Security Misconfiguration · CWE-200',
        status: 'Open',
        priority: 'Fix First',
      });
    }

    const lines = content.split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      const trimmed = lineText.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) {
        return;
      }
      // Skip obvious placeholder templates
      if (/YOUR_|MY_|EXAMPLE|PLACEHOLDER|REPLACE_ME|<.*>/i.test(trimmed)) {
        return;
      }

      for (const rule of SECRET_RULES) {
        checksPerformed += 1;
        if (rule.regex.test(lineText)) {
          findings.push({
            id: `sec-${crypto.randomUUID().slice(0, 8)}`,
            title: rule.title,
            severity: rule.severity,
            category: 'Secrets',
            file: normalizedPath,
            line: idx + 1,
            snippet: maskSnippet(lineText),
            detectedIssue: `${rule.title} found in ${normalizedPath} at line ${idx + 1}.`,
            whyDangerous: rule.whyDangerous,
            potentialImpact: rule.potentialImpact,
            recommendedFix: rule.recommendedFix,
            reference: rule.reference,
            status: 'Open',
            priority: rule.severity === 'Critical' || rule.severity === 'High' ? 'Fix First' : 'Fix Next',
          });
          break;
        }
      }
    });
  }

  return { findings, checksPerformed };
}
