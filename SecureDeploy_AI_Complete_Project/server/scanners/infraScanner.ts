import crypto from 'node:crypto';
import type { Finding } from '../types.ts';

export function runInfraScanner(files: Record<string, string>): {
  findings: Finding[];
  checksPerformed: number;
  hasInfra: boolean;
} {
  const findings: Finding[] = [];
  let checksPerformed = 0;
  let hasInfra = false;

  for (const [filePath, content] of Object.entries(files)) {
    const normalized = filePath.replace(/\\/g, '/');

    // Terraform (.tf)
    if (normalized.endsWith('.tf')) {
      hasInfra = true;
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        checksPerformed += 1;
        if (/0\.0\.0\.0\/0/.test(line)) {
          findings.push({
            id: `inf-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Public CIDR Block (0.0.0.0/0) Exposed in Terraform Security Group',
            severity: 'Critical',
            category: 'Infrastructure',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Infrastructure ingress/network rule allows unrestricted 0.0.0.0/0 access.',
            whyDangerous:
              'Opening ports or administrative interfaces to 0.0.0.0/0 exposes cloud infrastructure directly to the public internet.',
            potentialImpact: 'Automated port scanning, SSH/DB brute-force, and unauthorized network intrusion.',
            recommendedFix: 'Restrict CIDR blocks to corporate VPN IPs, bastion hosts, or private VPC subnet ranges.',
            reference: 'CIS AWS Foundations Benchmark 5.2 · CWE-284',
            status: 'Open',
            priority: 'Fix First',
          });
        }

        checksPerformed += 1;
        if (/acl\s*=\s*["']public-read(-write)?["']/i.test(line)) {
          findings.push({
            id: `inf-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Public Cloud Storage Bucket ACL Configured',
            severity: 'Critical',
            category: 'Infrastructure',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Storage bucket is explicitly configured with public-read or public-read-write ACL.',
            whyDangerous:
              'Public bucket ACLs expose stored assets, backups, or customer uploads to anyone on the internet.',
            potentialImpact: 'Mass data exposure and compliance breach.',
            recommendedFix: 'Set acl = "private" and enable public access block policies on all storage buckets.',
            reference: 'AWS S3 Security Best Practices',
            status: 'Open',
            priority: 'Fix First',
          });
        }

        checksPerformed += 1;
        if (/(storage_encrypted|encrypted)\s*=\s*false/i.test(line)) {
          findings.push({
            id: `inf-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Encryption at Rest Disabled in Infrastructure Resource',
            severity: 'High',
            category: 'Infrastructure',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Cloud storage or database resource specifies encrypted = false.',
            whyDangerous: 'Unencrypted storage volumes leave snapshots and underlying disks readable without KMS keys.',
            potentialImpact: 'Non-compliance with SOC2/PCI/HIPAA and exposure via snapshot leaks.',
            recommendedFix: 'Enable storage_encrypted = true / encrypted = true using a managed KMS key.',
            reference: 'CIS Cloud Storage Encryption · CWE-311',
            status: 'Open',
            priority: 'Fix First',
          });
        }
      });
    }

    // Kubernetes YAML
    if (
      (normalized.endsWith('.yaml') || normalized.endsWith('.yml')) &&
      /apiVersion\s*:/.test(content) &&
      /kind\s*:/.test(content)
    ) {
      hasInfra = true;
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        checksPerformed += 1;
        if (/runAsNonRoot\s*:\s*false/i.test(line) || /privileged\s*:\s*true/i.test(line)) {
          findings.push({
            id: `inf-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Insecure Kubernetes Pod SecurityContext',
            severity: 'High',
            category: 'Infrastructure',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'Kubernetes manifest permits privileged execution or root UID.',
            whyDangerous:
              'Running pods as root or privileged weakens cluster namespace isolation and threatens node security.',
            potentialImpact: 'Cluster-wide lateral movement if a pod is compromised.',
            recommendedFix:
              'Set runAsNonRoot: true, allowPrivilegeEscalation: false, and drop all unnecessary Linux capabilities.',
            reference: 'Kubernetes Pod Security Standards (Restricted)',
            status: 'Open',
            priority: 'Fix First',
          });
        }

        checksPerformed += 1;
        if (/hostNetwork\s*:\s*true/i.test(line)) {
          findings.push({
            id: `inf-${crypto.randomUUID().slice(0, 8)}`,
            title: 'Kubernetes Pod Uses Host Network Namespace',
            severity: 'Medium',
            category: 'Infrastructure',
            file: normalized,
            line: idx + 1,
            snippet: line.trim(),
            detectedIssue: 'hostNetwork: true shares the Kubernetes node network stack with the pod.',
            whyDangerous: 'Pods with hostNetwork can sniff node traffic or bind directly to node ports.',
            potentialImpact: 'Bypass of Kubernetes NetworkPolicies and lateral node visibility.',
            recommendedFix: 'Disable hostNetwork unless deploying specialized CNI/network daemons.',
            reference: 'CIS Kubernetes Benchmark 5.2.4',
            status: 'Open',
            priority: 'Fix Next',
          });
        }
      });
    }
  }

  return { findings, checksPerformed, hasInfra };
}
