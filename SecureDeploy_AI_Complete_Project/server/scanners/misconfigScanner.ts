import crypto from 'node:crypto';
import type { Finding, Severity } from '../types.ts';

interface MisconfigRule {
  title: string;
  severity: Severity;
  regex: RegExp;
  whyDangerous: string;
  potentialImpact: string;
  recommendedFix: string;
  reference: string;
}

const MISCONFIG_RULES: MisconfigRule[] = [
  {
    title: 'Potential SQL Injection via String Interpolation',
    severity: 'Critical',
    regex: /(SELECT|INSERT|UPDATE|DELETE)\s+[^;\n]*(\$\{[^}]+\}|"\s*\+\s*[a-zA-Z0-9_.]+|\+\s*req\.(body|query|params))/i,
    whyDangerous:
      'Constructing SQL queries using template literals or string concatenation allows user input to alter query logic.',
    potentialImpact:
      'Full database read/write access, authentication bypass, or destructive table deletion.',
    recommendedFix:
      'Use parameterized queries or prepared statements (e.g., db.prepare("SELECT ... WHERE id = ?").get(id)).',
    reference: 'OWASP A03:2021 Injection · CWE-89',
  },
  {
    title: 'Unsafe Dynamic Code or Shell Execution',
    severity: 'High',
    regex: /\b(eval\s*\(|new\s+Function\s*\(|child_process\.exec\s*\(|os\.system\s*\(|subprocess\.Popen\([^)]*shell\s*=\s*True)/,
    whyDangerous:
      'Evaluating dynamic strings or invoking a system shell with untrusted input allows attackers to run arbitrary OS commands or JavaScript.',
    potentialImpact: 'Remote code execution (RCE) on the application server.',
    recommendedFix:
      'Avoid eval/exec completely. Use execFile with explicit argument arrays and strict input allowlists.',
    reference: 'OWASP A03:2021 · CWE-78 / CWE-95',
  },
  {
    title: 'Unsafe Raw HTML Rendering Sink (XSS Risk)',
    severity: 'High',
    regex: /(dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\()/,
    whyDangerous:
      'Injecting unescaped strings into raw DOM sinks executes embedded scripts in the user browser.',
    potentialImpact: 'Cross-Site Scripting (XSS), session hijacking, and malicious redirects.',
    recommendedFix:
      'Use framework text bindings or sanitize untrusted HTML strictly with a verified sanitizer like DOMPurify.',
    reference: 'OWASP A03:2021 · CWE-79 Cross-site Scripting',
  },
  {
    title: 'Overly Permissive File System Permissions (0777)',
    severity: 'Medium',
    regex: /(chmod\s+(-R\s+)?777|0o?777)/,
    whyDangerous:
      '777 permissions grant read, write, and execute rights to every user and process on the host.',
    potentialImpact: 'Privilege escalation or tampering with executable binaries and config files.',
    recommendedFix: 'Apply least-privilege permissions such as 0640 for configs or 0750 for directories.',
    reference: 'CWE-732 Incorrect Permission Assignment',
  },
  {
    title: 'Weak Cryptographic Hash Algorithm (MD5 / SHA1)',
    severity: 'Medium',
    regex: /(createHash\s*\(\s*["'](md5|sha1)["']\s*\)|hashlib\.(md5|sha1)\s*\()/i,
    whyDangerous:
      'MD5 and SHA-1 are vulnerable to practical collision attacks and are unsuitable for passwords or integrity signatures.',
    potentialImpact: 'Password cracking or signature collision spoofing.',
    recommendedFix:
      'Use scrypt/Argon2id/bcrypt for passwords and SHA-256 or SHA-512 for cryptographic integrity hashes.',
    reference: 'OWASP A02:2021 · CWE-328',
  },
];

export function runMisconfigScanner(files: Record<string, string>): {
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

      for (const rule of MISCONFIG_RULES) {
        checksPerformed += 1;
        if (rule.regex.test(lineText)) {
          findings.push({
            id: `mis-${crypto.randomUUID().slice(0, 8)}`,
            title: rule.title,
            severity: rule.severity,
            category: 'Misconfiguration',
            file: normalized,
            line: idx + 1,
            snippet: trimmed.slice(0, 120),
            detectedIssue: `${rule.title} found in ${normalized} at line ${idx + 1}.`,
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
