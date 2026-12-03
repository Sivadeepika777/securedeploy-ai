import type { Finding, ScanRecord } from '../types.ts';

export interface SecurityReportPayload {
  reportVersion: string;
  generatedAt: string;
  projectName: string;
  sourceType: ScanRecord['sourceType'];
  sourceRef: string;
  scanTimestamp: string;
  riskScore: number;
  deploymentStatus: ScanRecord['deploymentStatus'];
  deploymentReason: string;
  disclaimer: string;
  aiSummary: string;
  metrics: {
    filesScanned: number;
    dependenciesScanned: number;
    checksPerformed: number;
    durationMs: number;
  };
  severityCounts: ScanRecord['severityCounts'];
  healthIndicators: ScanRecord['healthIndicators'];
  categoryAnalyses: Array<{
    category: string;
    score: number;
    status: string;
    findingCount: number;
    summary: string;
  }>;
  fixBuckets: {
    fixFirst: Finding[];
    fixNext: Finding[];
    review: Finding[];
  };
  suppressedCount: number;
  recommendedActions: string[];
  dependencySummary: {
    total: number;
    vulnerable: number;
    outdated: number;
    secure: number;
  };
  comparison?: {
    previousScanId: string;
    previousDate: string;
    previousScore: number;
    scoreDelta: number;
    fixedCount: number;
    newCount: number;
  };
}

export function buildDeterministicSummary(scan: ScanRecord): string {
  const active = scan.findings.filter((f) => !f.suppressed && f.status !== 'Resolved');
  const secrets = active.filter((f) => f.category === 'Secrets').length;
  const deps = active.filter((f) => f.category === 'Dependencies').length;
  const docker = active.filter((f) => f.category === 'Docker').length;
  const infra = active.filter((f) => f.category === 'Infrastructure').length;

  const risks: string[] = [];
  if (secrets > 0) risks.push(`${secrets} exposed secret${secrets > 1 ? 's' : ''}`);
  if (deps > 0) risks.push(`${deps} vulnerable dependenc${deps > 1 ? 'ies' : 'y'}`);
  if (docker > 0) risks.push(`${docker} Docker configuration issue${docker > 1 ? 's' : ''}`);
  if (infra > 0) risks.push(`${infra} infrastructure misconfiguration${infra > 1 ? 's' : ''}`);

  const riskLine =
    risks.length > 0
      ? `The most important risks are: ${risks.join(', ')}.`
      : 'No major security risks were detected across the scanned project.';

  return `Your project received a score of ${scan.riskScore}/100. ${riskLine} Recommended action: ${
    scan.recommendedActions[0] || 'Continue regular pre-deployment scans.'
  }`;
}

export function buildSecurityReport(
  scan: ScanRecord,
  previousSameProjectScan?: ScanRecord | null
): SecurityReportPayload {
  const directDeps = scan.dependencies.filter((d) => d.relationship === 'direct');
  const activeFindings = scan.findings.filter((f) => !f.suppressed && f.status !== 'Resolved');
  const suppressedCount = scan.findings.filter((f) => f.suppressed).length;

  const categoryAnalyses = scan.healthIndicators
    .filter((h) => h.category !== 'Overall')
    .map((h) => ({
      category: h.category,
      score: h.score,
      status: h.status,
      findingCount: h.issuesCount,
      summary: h.summary,
    }));

  let comparison: SecurityReportPayload['comparison'] | undefined;
  if (previousSameProjectScan && previousSameProjectScan.id !== scan.id) {
    const prevSigs = new Set(
      previousSameProjectScan.findings
        .filter((f) => !f.suppressed)
        .map((f) => `${f.category}::${f.title}::${f.file}`)
    );
    const currSigs = new Set(
      activeFindings.map((f) => `${f.category}::${f.title}::${f.file}`)
    );
    let fixedCount = 0;
    let newCount = 0;
    prevSigs.forEach((s) => {
      if (!currSigs.has(s)) fixedCount += 1;
    });
    currSigs.forEach((s) => {
      if (!prevSigs.has(s)) newCount += 1;
    });
    comparison = {
      previousScanId: previousSameProjectScan.id,
      previousDate: previousSameProjectScan.createdAt,
      previousScore: previousSameProjectScan.riskScore,
      scoreDelta: scan.riskScore - previousSameProjectScan.riskScore,
      fixedCount,
      newCount,
    };
  }

  return {
    reportVersion: '2.0',
    generatedAt: new Date().toISOString(),
    projectName: scan.projectName,
    sourceType: scan.sourceType,
    sourceRef: scan.sourceRef,
    scanTimestamp: scan.createdAt,
    riskScore: scan.riskScore,
    deploymentStatus: scan.deploymentStatus,
    deploymentReason: scan.deploymentReason,
    disclaimer:
      'Advisory Notice: SecureDeploy AI performs automated pre-deployment static and configuration checks implemented in this prototype. Deployment readiness is a risk-based recommendation and does not guarantee complete security protection.',
    aiSummary: scan.aiSummary || buildDeterministicSummary(scan),
    metrics: {
      filesScanned: scan.filesScanned,
      dependenciesScanned: scan.dependenciesScanned,
      checksPerformed: scan.checksPerformed,
      durationMs: scan.durationMs,
    },
    severityCounts: scan.severityCounts,
    healthIndicators: scan.healthIndicators,
    categoryAnalyses,
    fixBuckets: {
      fixFirst: activeFindings.filter((f) => f.priority === 'Fix First'),
      fixNext: activeFindings.filter((f) => f.priority === 'Fix Next'),
      review: activeFindings.filter((f) => f.priority === 'Review'),
    },
    suppressedCount,
    recommendedActions: scan.recommendedActions,
    dependencySummary: {
      total: directDeps.length,
      vulnerable: directDeps.filter((d) => d.status === 'Vulnerable').length,
      outdated: directDeps.filter((d) => d.status === 'Outdated').length,
      secure: directDeps.filter((d) => d.status === 'Secure').length,
    },
    comparison,
  };
}
