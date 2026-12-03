export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';

export type ScannerCategory =
  | 'Secrets'
  | 'Dependencies'
  | 'Configuration'
  | 'Misconfiguration'
  | 'Docker'
  | 'Infrastructure';

export type FixPriority = 'Fix First' | 'Fix Next' | 'Review';

export type HealthStatus = 'Healthy' | 'Warning' | 'Critical' | 'Not Applicable';

export type DeploymentReadiness =
  | 'READY TO DEPLOY'
  | 'REVIEW BEFORE DEPLOYMENT'
  | 'DEPLOYMENT BLOCKED';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentColor =
  | 'cyber-blue'
  | 'neon-purple'
  | 'emerald-green'
  | 'ocean-cyan'
  | 'ruby-red'
  | 'golden-amber'
  | 'electric-violet'
  | 'teal'
  | 'rose-pink'
  | 'arctic-blue';

export interface Finding {
  id: string;
  type?: string;
  title: string;
  severity: Severity;
  category: ScannerCategory;
  file: string;
  line: number | null;
  snippet?: string;
  detectedIssue: string;
  whyDangerous: string;
  potentialImpact: string;
  recommendedFix: string;
  reference: string;
  status: 'Open' | 'Acknowledged' | 'Resolved';
  priority: FixPriority;
  priorityRank?: number;
  priorityScore?: number;
  priorityReason?: string;
  suppressed?: boolean;
  suppressionType?: 'False Positive' | 'Ignore for Project';
  suppressionReason?: string;
  suppressedAt?: string;
}

export interface DependencyNode {
  id: string;
  name: string;
  version: string;
  ecosystem: 'npm' | 'pip' | 'maven' | 'runtime';
  relationship: 'root' | 'layer' | 'direct' | 'transitive';
  parentId: string | null;
  status: 'Secure' | 'Outdated' | 'Vulnerable';
  severity?: Severity;
  vulnerabilityCount: number;
  advisories: string[];
  fixedVersion?: string;
  fixRecommendation?: string;
}

export interface HealthIndicator {
  category:
    | 'Secrets'
    | 'Dependencies'
    | 'Configuration'
    | 'Docker'
    | 'Infrastructure'
    | 'Code'
    | 'Overall';
  status: HealthStatus;
  score: number;
  issuesCount: number;
  summary: string;
}

export interface SeverityCounts {
  Critical: number;
  High: number;
  Medium: number;
  Low: number;
  Informational: number;
}

export interface ScanRecord {
  id: string;
  userId: string;
  projectName: string;
  sourceType: 'zip' | 'github' | 'demo';
  sourceRef: string;
  riskScore: number;
  deploymentStatus: DeploymentReadiness;
  deploymentReason: string;
  filesScanned: number;
  dependenciesScanned: number;
  checksPerformed: number;
  durationMs: number;
  severityCounts: SeverityCounts;
  healthIndicators: HealthIndicator[];
  findings: Finding[];
  dependencies: DependencyNode[];
  recommendedActions: string[];
  aiSummary?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  createdAt: string;
}

export interface UserPreferences {
  theme: ThemeMode;
  accentColor: AccentColor;
  emailAlerts: boolean;
  blockNotifications: boolean;
  autoAiSummary: boolean;
  defaultSbomFormat: 'cyclonedx' | 'spdx';
}

export interface RiskPolicyRules {
  blockOnCritical: boolean;
  maxCriticalAllowed: number;
  maxHighAllowed: number;
  maxHighForReady: number;
  warnOnSecrets: boolean;
  minScoreForReady: number;
  minScoreForReview: number;
}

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
  severityCounts: SeverityCounts;
  healthIndicators: HealthIndicator[];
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

export interface CycloneDxBom {
  bomFormat: 'CycloneDX';
  specVersion: '1.5';
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    tools: Array<{ vendor: string; name: string; version: string }>;
    component: {
      type: 'application';
      'bom-ref': string;
      name: string;
      version: string;
    };
  };
  components: Array<{
    type: 'library' | 'application';
    'bom-ref': string;
    name: string;
    version: string;
    purl: string;
    scope: 'required' | 'optional';
    properties: Array<{ name: string; value: string }>;
  }>;
  dependencies: Array<{ ref: string; dependsOn: string[] }>;
  vulnerabilities: Array<{
    id: string;
    affects: Array<{ ref: string }>;
    ratings: Array<{ severity: string }>;
    recommendation: string;
  }>;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type WorkspaceTab =
  | 'dashboard'
  | 'scan'
  | 'dependencies'
  | 'sbom'
  | 'health'
  | 'trends'
  | 'simulator'
  | 'history'
  | 'compare'
  | 'policy'
  | 'report'
  | 'assistant'
  | 'support'
  | 'settings';
