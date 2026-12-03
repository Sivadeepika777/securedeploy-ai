import crypto from 'node:crypto';
import type {
  DeploymentReadiness,
  Finding,
  HealthIndicator,
  HealthStatus,
  RiskPolicyRules,
  ScanRecord,
  ScannerCategory,
  SeverityCounts,
} from '../types.ts';
import { runConfigScanner } from './configScanner.ts';
import { runDependencyScanner } from './dependencyScanner.ts';
import { runDockerScanner } from './dockerScanner.ts';
import { runInfraScanner } from './infraScanner.ts';
import { runMisconfigScanner } from './misconfigScanner.ts';
import { runSecretScanner } from './secretScanner.ts';

export const DEFAULT_POLICY_RULES: RiskPolicyRules = {
  blockOnCritical: true,
  maxCriticalAllowed: 0,
  maxHighAllowed: 5,
  maxHighForReady: 1,
  warnOnSecrets: true,
  minScoreForReady: 80,
  minScoreForReview: 55,
};

const SEVERITY_BASE_WEIGHT: Record<Finding['severity'], number> = {
  Critical: 100,
  High: 70,
  Medium: 40,
  Low: 15,
  Informational: 5,
};

const CATEGORY_EXPOSURE_BONUS: Record<ScannerCategory, { bonus: number; factor: string }> = {
  Secrets: {
    bonus: 18,
    factor: 'Direct credential exposure with immediate external misuse potential',
  },
  Infrastructure: {
    bonus: 15,
    factor: 'Internet-facing infrastructure boundary exposure',
  },
  Misconfiguration: {
    bonus: 14,
    factor: 'Directly exploitable application code injection/execution vector',
  },
  Configuration: {
    bonus: 11,
    factor: 'Weakened transport, CORS, or debug boundary affecting all requests',
  },
  Docker: {
    bonus: 10,
    factor: 'Container runtime privilege escalation or secret layer exposure',
  },
  Dependencies: {
    bonus: 8,
    factor: 'Known public CVE advisory in third-party supply-chain package',
  },
};

const CATEGORY_TYPE_MAP: Record<ScannerCategory, string> = {
  Secrets: 'Secret',
  Dependencies: 'Dependency',
  Configuration: 'Configuration',
  Misconfiguration: 'Code',
  Docker: 'Docker',
  Infrastructure: 'IaC',
};

export function rankFindingsByPriority(findings: Finding[]): Finding[] {
  const enriched = findings.map((f) => {
    const base = SEVERITY_BASE_WEIGHT[f.severity];
    const catMeta = CATEGORY_EXPOSURE_BONUS[f.category];
    const priorityScore = base + catMeta.bonus;
    const priority: Finding['priority'] =
      f.severity === 'Critical' || f.severity === 'High'
        ? 'Fix First'
        : f.severity === 'Medium'
          ? 'Fix Next'
          : 'Review';

    return {
      ...f,
      type: f.type || CATEGORY_TYPE_MAP[f.category],
      priority,
      priorityScore,
      priorityReason: `${f.severity} severity · ${catMeta.factor}`,
    };
  });

  enriched.sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));

  let activeRank = 1;
  return enriched.map((f) => {
    if (f.suppressed || f.status === 'Resolved') {
      return { ...f, priorityRank: undefined };
    }
    const ranked = { ...f, priorityRank: activeRank };
    activeRank += 1;
    return ranked;
  });
}

function computeCategoryHealth(
  category: HealthIndicator['category'],
  findings: Finding[],
  applicable: boolean
): HealthIndicator {
  if (!applicable) {
    return {
      category,
      status: 'Not Applicable',
      score: 100,
      issuesCount: 0,
      summary: `No ${category.toLowerCase()} manifests detected in this project.`,
    };
  }

  const active = findings.filter((f) => !f.suppressed && f.status !== 'Resolved');
  const critical = active.filter((f) => f.severity === 'Critical').length;
  const high = active.filter((f) => f.severity === 'High').length;
  const medium = active.filter((f) => f.severity === 'Medium').length;
  const low = active.filter((f) => f.severity === 'Low').length;

  const penalty = critical * 28 + high * 14 + medium * 6 + low * 2;
  const score = Math.max(10, Math.min(100, 100 - penalty));

  let status: HealthStatus = 'Healthy';
  if (critical > 0 || score < 60) {
    status = 'Critical';
  } else if (high > 0 || medium > 0 || score < 85) {
    status = 'Warning';
  }

  const summary =
    active.length === 0
      ? `No active ${category.toLowerCase()} security issues detected.`
      : `${active.length} active finding${active.length === 1 ? '' : 's'} (${critical} critical, ${high} high).`;

  return {
    category,
    status,
    score,
    issuesCount: active.length,
    summary,
  };
}

export function evaluateDeploymentReadiness(
  riskScore: number,
  counts: SeverityCounts,
  rules: RiskPolicyRules = DEFAULT_POLICY_RULES,
  activeSecretsCount = 0
): { status: DeploymentReadiness; reason: string } {
  const maxCrit = rules.blockOnCritical ? 0 : rules.maxCriticalAllowed;
  if (counts.Critical > maxCrit) {
    return {
      status: 'DEPLOYMENT BLOCKED',
      reason: `${counts.Critical} critical vulnerability${counts.Critical > 1 ? 'ies' : 'y'} detected (policy allows max ${maxCrit}).`,
    };
  }

  if (counts.High > rules.maxHighAllowed) {
    return {
      status: 'DEPLOYMENT BLOCKED',
      reason: `${counts.High} high-severity findings exceed policy maximum (${rules.maxHighAllowed}).`,
    };
  }

  if (riskScore < rules.minScoreForReview) {
    return {
      status: 'DEPLOYMENT BLOCKED',
      reason: `Risk score (${riskScore}/100) falls below minimum deployment gate threshold (${rules.minScoreForReview}/100).`,
    };
  }

  if (rules.warnOnSecrets && activeSecretsCount > 0) {
    return {
      status: 'REVIEW BEFORE DEPLOYMENT',
      reason: `${activeSecretsCount} secret exposure warning${activeSecretsCount > 1 ? 's' : ''} require review prior to release.`,
    };
  }

  if (counts.High > rules.maxHighForReady || riskScore < rules.minScoreForReady) {
    return {
      status: 'REVIEW BEFORE DEPLOYMENT',
      reason: `Score (${riskScore}/100) or ${counts.High} high-severity finding(s) require engineering sign-off prior to release (minimum ready score: ${rules.minScoreForReady}).`,
    };
  }

  return {
    status: 'READY TO DEPLOY',
    reason:
      'All configured pre-deployment security policy gates passed with no blocking vulnerabilities.',
  };
}

export function recalculateScanMetrics(
  scan: ScanRecord,
  policyRules: RiskPolicyRules = DEFAULT_POLICY_RULES
): ScanRecord {
  const rankedFindings = rankFindingsByPriority(scan.findings);
  const activeFindings = rankedFindings.filter((f) => !f.suppressed && f.status !== 'Resolved');

  const severityCounts: SeverityCounts = {
    Critical: activeFindings.filter((f) => f.severity === 'Critical').length,
    High: activeFindings.filter((f) => f.severity === 'High').length,
    Medium: activeFindings.filter((f) => f.severity === 'Medium').length,
    Low: activeFindings.filter((f) => f.severity === 'Low').length,
    Informational: activeFindings.filter((f) => f.severity === 'Informational').length,
  };

  const totalDeduction =
    severityCounts.Critical * 16 +
    severityCounts.High * 8 +
    severityCounts.Medium * 4 +
    severityCounts.Low * 1.5;

  const riskScore = Math.round(Math.max(8, Math.min(100, 100 - totalDeduction)));

  const byCategory = (cat: ScannerCategory) => rankedFindings.filter((f) => f.category === cat);
  const hasDeps = scan.dependencies.some((d) => d.relationship === 'direct');
  const prevDockerApplicable =
    scan.healthIndicators.find((h) => h.category === 'Docker')?.status !== 'Not Applicable';
  const prevInfraApplicable =
    scan.healthIndicators.find((h) => h.category === 'Infrastructure')?.status !== 'Not Applicable';

  const healthIndicators: HealthIndicator[] = [
    computeCategoryHealth('Secrets', byCategory('Secrets'), true),
    computeCategoryHealth('Dependencies', byCategory('Dependencies'), hasDeps),
    computeCategoryHealth('Configuration', byCategory('Configuration'), true),
    computeCategoryHealth('Docker', byCategory('Docker'), prevDockerApplicable),
    computeCategoryHealth('Infrastructure', byCategory('Infrastructure'), prevInfraApplicable),
    computeCategoryHealth('Code', byCategory('Misconfiguration'), true),
  ];

  const overallStatus: HealthStatus =
    severityCounts.Critical > 0 || riskScore < 60
      ? 'Critical'
      : severityCounts.High > 0 || riskScore < 85
        ? 'Warning'
        : 'Healthy';

  healthIndicators.push({
    category: 'Overall',
    status: overallStatus,
    score: riskScore,
    issuesCount: activeFindings.length,
    summary:
      activeFindings.length === 0
        ? 'All automated pre-deployment checks passed cleanly.'
        : `${activeFindings.length} active findings across ${scan.filesScanned} scanned files.`,
  });

  const activeSecretsCount = activeFindings.filter((f) => f.category === 'Secrets').length;
  const deployment = evaluateDeploymentReadiness(
    riskScore,
    severityCounts,
    policyRules,
    activeSecretsCount
  );

  const recommendedActions: string[] = [];
  const fixFirst = activeFindings.filter((f) => f.priority === 'Fix First');
  const fixNext = activeFindings.filter((f) => f.priority === 'Fix Next');

  if (fixFirst.length > 0) {
    fixFirst.slice(0, 4).forEach((f) => {
      recommendedActions.push(`[${f.severity}] ${f.title} (${f.file}): ${f.recommendedFix}`);
    });
  }
  if (fixNext.length > 0 && recommendedActions.length < 5) {
    fixNext.slice(0, 5 - recommendedActions.length).forEach((f) => {
      recommendedActions.push(`[${f.severity}] ${f.title} (${f.file}): ${f.recommendedFix}`);
    });
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Maintain dependency pinning and re-run scans on each release PR.');
  }

  return {
    ...scan,
    riskScore,
    deploymentStatus: deployment.status,
    deploymentReason: deployment.reason,
    severityCounts,
    healthIndicators,
    findings: rankedFindings,
    recommendedActions,
  };
}

export function executeSecurityScan(params: {
  userId: string;
  projectName: string;
  sourceType: 'zip' | 'github' | 'demo';
  sourceRef: string;
  files: Record<string, string>;
  policyRules?: RiskPolicyRules;
}): ScanRecord {
  const startMs = Date.now();

  const secretRes = runSecretScanner(params.files);
  const depRes = runDependencyScanner(params.files, params.projectName);
  const configRes = runConfigScanner(params.files);
  const misconfigRes = runMisconfigScanner(params.files);
  const dockerRes = runDockerScanner(params.files);
  const infraRes = runInfraScanner(params.files);

  const rawFindings = [
    ...secretRes.findings,
    ...depRes.findings,
    ...configRes.findings,
    ...misconfigRes.findings,
    ...dockerRes.findings,
    ...infraRes.findings,
  ];

  const rankedFindings = rankFindingsByPriority(rawFindings);
  const severityCounts: SeverityCounts = {
    Critical: rankedFindings.filter((f) => f.severity === 'Critical').length,
    High: rankedFindings.filter((f) => f.severity === 'High').length,
    Medium: rankedFindings.filter((f) => f.severity === 'Medium').length,
    Low: rankedFindings.filter((f) => f.severity === 'Low').length,
    Informational: rankedFindings.filter((f) => f.severity === 'Informational').length,
  };

  const totalDeduction =
    severityCounts.Critical * 16 +
    severityCounts.High * 8 +
    severityCounts.Medium * 4 +
    severityCounts.Low * 1.5;

  const riskScore = Math.round(Math.max(8, Math.min(100, 100 - totalDeduction)));

  const byCategory = (cat: ScannerCategory) => rankedFindings.filter((f) => f.category === cat);
  const healthIndicators: HealthIndicator[] = [
    computeCategoryHealth('Secrets', byCategory('Secrets'), true),
    computeCategoryHealth(
      'Dependencies',
      byCategory('Dependencies'),
      depRes.dependencies.some((d) => d.relationship === 'direct')
    ),
    computeCategoryHealth('Configuration', byCategory('Configuration'), true),
    computeCategoryHealth('Docker', byCategory('Docker'), dockerRes.hasDocker),
    computeCategoryHealth('Infrastructure', byCategory('Infrastructure'), infraRes.hasInfra),
    computeCategoryHealth('Code', byCategory('Misconfiguration'), true),
  ];

  const overallStatus: HealthStatus =
    severityCounts.Critical > 0 || riskScore < 60
      ? 'Critical'
      : severityCounts.High > 0 || riskScore < 85
        ? 'Warning'
        : 'Healthy';

  healthIndicators.push({
    category: 'Overall',
    status: overallStatus,
    score: riskScore,
    issuesCount: rankedFindings.length,
    summary:
      rankedFindings.length === 0
        ? 'All automated pre-deployment checks passed cleanly.'
        : `${rankedFindings.length} total findings across ${Object.keys(params.files).length} scanned files.`,
  });

  const activeSecretsCount = byCategory('Secrets').length;
  const deployment = evaluateDeploymentReadiness(
    riskScore,
    severityCounts,
    params.policyRules || DEFAULT_POLICY_RULES,
    activeSecretsCount
  );

  const recommendedActions: string[] = [];
  const fixFirst = rankedFindings.filter((f) => f.priority === 'Fix First');
  const fixNext = rankedFindings.filter((f) => f.priority === 'Fix Next');

  if (fixFirst.length > 0) {
    fixFirst.slice(0, 4).forEach((f) => {
      recommendedActions.push(`[${f.severity}] ${f.title} (${f.file}): ${f.recommendedFix}`);
    });
  }
  if (fixNext.length > 0 && recommendedActions.length < 5) {
    fixNext.slice(0, 5 - recommendedActions.length).forEach((f) => {
      recommendedActions.push(`[${f.severity}] ${f.title} (${f.file}): ${f.recommendedFix}`);
    });
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Maintain dependency pinning and re-run scans on each release PR.');
  }

  const checksPerformed =
    secretRes.checksPerformed +
    depRes.checksPerformed +
    configRes.checksPerformed +
    misconfigRes.checksPerformed +
    dockerRes.checksPerformed +
    infraRes.checksPerformed;

  const durationMs = Math.max(140, Date.now() - startMs + 320);

  return {
    id: `scan_${crypto.randomUUID().slice(0, 12)}`,
    userId: params.userId,
    projectName: params.projectName,
    sourceType: params.sourceType,
    sourceRef: params.sourceRef,
    riskScore,
    deploymentStatus: deployment.status,
    deploymentReason: deployment.reason,
    filesScanned: Object.keys(params.files).length,
    dependenciesScanned: depRes.dependencies.filter((d) => d.relationship === 'direct').length,
    checksPerformed,
    durationMs,
    severityCounts,
    healthIndicators,
    findings: rankedFindings,
    dependencies: depRes.dependencies,
    recommendedActions,
    createdAt: new Date().toISOString(),
  };
}
