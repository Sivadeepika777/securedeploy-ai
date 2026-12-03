import crypto from 'node:crypto';
import type { Finding } from '../types.ts';

export function runDockerScanner(files: Record<string, string>): {
  findings: Finding[];
  checksPerformed: number;
  hasDocker: boolean;
} {
  const findings: Finding[] = [];
  let checksPerformed = 0;
  let hasDocker = false;

  for (const [filePath, content] of Object.entries(files)) {
    const normalized = filePath.replace(/\\/g, '/');
    const baseName = normalized.split('/').pop() || normalized;

    if (baseName.toLowerCase().startsWith('dockerfile')) {
      hasDocker = true;
      const lines = content.split(/\r?\n/);

      // Check 1: Unpinned :latest base image
      lines.forEach((line, idx) => {
        checksPerformed += 1;
        if (/^\s*FROM\s+\S+:latest\b/i.test(line)) {
          findings.push({
            id: `doc-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Unpinned Docker Base Image (:latest tag)',
            severity: 'Medium',
            category: 'Docker',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Dockerfile uses the mutable :latest tag for its base image.',
            whyDangerous:
              'Base images tagged :latest change silently over time, introducing unverified OS packages or breaking runtime updates.',
            potentialImpact: 'Unreproducible container builds and unexpected supply-chain regressions.',
            recommendedFix: 'Pin the base image to an explicit version tag and SHA256 digest.',
            reference: 'CIS Docker Benchmark 4.7',
            status: 'Open',
            priority: 'Fix Next',
          });
        }

        checksPerformed += 1;
        if (/curl\s+[^|\n]*\|\s*(sh|bash)/i.test(line)) {
          findings.push({
            id: `doc-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Remote Script Piped Directly to Shell (curl | bash)',
            severity: 'High',
            category: 'Docker',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Dockerfile downloads and executes a remote script without checksum verification.',
            whyDangerous:
              'If the remote host is compromised or traffic is intercepted, arbitrary malicious commands execute inside the container build.',
            potentialImpact: 'Supply-chain compromise inside production container images.',
            recommendedFix: 'Download artifacts explicitly, verify SHA256 checksums, and then execute.',
            reference: 'CIS Docker Benchmark 4.9',
            status: 'Open',
            priority: 'Fix First',
          });
        }

        checksPerformed += 1;
        if (/^\s*(ENV|ARG)\s+\S*(SECRET|PASSWORD|TOKEN|API_KEY)\S*\s*=?\s*\S+/i.test(line)) {
          findings.push({
            id: `doc-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Sensitive Secret Embedded in Dockerfile ENV/ARG',
            severity: 'Critical',
            category: 'Docker',
            file: normalized,
            line: idx + 1,
            snippet: line.trim().replace(/=.*/, '=******'),
            detectedIssue: 'Credentials or secrets are baked into Dockerfile build instructions.',
            whyDangerous:
              'Docker ENV and ARG values persist in image layer history and are readable by anyone running docker history or pulling the image.',
            potentialImpact: 'Exposed production secrets across container registries.',
            recommendedFix: 'Pass secrets only at runtime via orchestrator secrets or Docker BuildKit --mount=type=secret.',
            reference: 'CIS Docker Benchmark 4.10 · CWE-522',
            status: 'Open',
            priority: 'Fix First',
          });
        }
      });

      // Check 2: Container running as root
      checksPerformed += 1;
      const userLines = lines.filter((l) => /^\s*USER\s+/i.test(l));
      const lastUser = userLines.pop();
      if (!lastUser || /^\s*USER\s+(root|0)\b/i.test(lastUser)) {
        findings.push({
          id: `doc-${crypto.randomUUID().slice(0, 8)}`,
          title: 'Container Configured to Run as Root User',
          severity: 'High',
          category: 'Docker',
          file: normalized,
          line: lines.length,
          snippet: lastUser ? lastUser.trim() : 'No non-root USER directive defined',
          detectedIssue: 'The Dockerfile does not drop privileges to a non-root user before CMD/ENTRYPOINT.',
          whyDangerous:
            'If an application vulnerability leads to code execution inside the container, running as UID 0 increases the blast radius for container breakout.',
          potentialImpact: 'Elevated container compromise and potential host filesystem escalation.',
          recommendedFix:
            'Create an unprivileged user (e.g., USER node or useradd -r appuser && USER appuser) before running the app.',
          reference: 'CIS Docker Benchmark 4.1 · CWE-250',
          status: 'Open',
          priority: 'Fix First',
        });
      }
    }

    if (/docker-compose.*\.ya?ml$/i.test(baseName)) {
      hasDocker = true;
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        checksPerformed += 1;
        if (/privileged\s*:\s*true/i.test(line)) {
          findings.push({
            id: `doc-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Privileged Container Mode Enabled in Compose',
            severity: 'Critical',
            category: 'Docker',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Container has privileged: true enabled in docker-compose configuration.',
            whyDangerous:
              'Privileged containers bypass kernel isolation and gain almost full root access to host devices and namespaces.',
            potentialImpact: 'Trivial container escape to the underlying host machine.',
            recommendedFix: 'Remove privileged: true and grant only specific minimal Linux capabilities if strictly required.',
            reference: 'CIS Docker Benchmark 5.4',
            status: 'Open',
            priority: 'Fix First',
          });
        }
      });
    }
  }

  return { findings, checksPerformed, hasDocker };
}
