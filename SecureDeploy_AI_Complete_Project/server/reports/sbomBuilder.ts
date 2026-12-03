import crypto from 'node:crypto';
import type { DependencyNode, ScanRecord } from '../types.ts';

export interface CycloneDxComponent {
  type: 'library' | 'application';
  'bom-ref': string;
  name: string;
  version: string;
  purl: string;
  scope: 'required' | 'optional';
  properties: Array<{ name: string; value: string }>;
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
  components: CycloneDxComponent[];
  dependencies: Array<{ ref: string; dependsOn: string[] }>;
  vulnerabilities: Array<{
    id: string;
    affects: Array<{ ref: string }>;
    ratings: Array<{ severity: string }>;
    recommendation: string;
  }>;
}

function buildPurl(node: DependencyNode): string {
  if (node.ecosystem === 'npm') return `pkg:npm/${encodeURIComponent(node.name)}@${node.version}`;
  if (node.ecosystem === 'pip') return `pkg:pypi/${encodeURIComponent(node.name)}@${node.version}`;
  if (node.ecosystem === 'maven') return `pkg:maven/${encodeURIComponent(node.name)}@${node.version}`;
  return `pkg:generic/${encodeURIComponent(node.name)}@${node.version}`;
}

export function generateCycloneDxSbom(scan: ScanRecord): CycloneDxBom {
  const pkgNodes = scan.dependencies.filter(
    (d) => d.relationship === 'direct' || d.relationship === 'transitive'
  );

  const components: CycloneDxComponent[] = pkgNodes.map((node) => ({
    type: 'library',
    'bom-ref': node.id,
    name: node.name,
    version: node.version,
    purl: buildPurl(node),
    scope: 'required',
    properties: [
      { name: 'securedeploy:ecosystem', value: node.ecosystem },
      { name: 'securedeploy:relationship', value: node.relationship },
      { name: 'securedeploy:security_status', value: node.status },
      {
        name: 'securedeploy:fixed_version',
        value: node.fixedVersion || 'current',
      },
    ],
  }));

  const dependencyEdges = scan.dependencies.map((node) => ({
    ref: node.id,
    dependsOn: scan.dependencies.filter((child) => child.parentId === node.id).map((c) => c.id),
  }));

  const vulnerabilities = pkgNodes
    .filter((n) => n.status === 'Vulnerable' && n.advisories.length > 0)
    .flatMap((n) =>
      n.advisories.map((adv) => ({
        id: adv,
        affects: [{ ref: n.id }],
        ratings: [{ severity: (n.severity || 'high').toLowerCase() }],
        recommendation:
          n.fixRecommendation ||
          (n.fixedVersion ? `Upgrade ${n.name} to >= ${n.fixedVersion}` : 'Upgrade package'),
      }))
    );

  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [
        {
          vendor: 'SecureDeploy AI',
          name: 'SecureDeploy Pre-Deployment Scanner',
          version: '1.0.0',
        },
      ],
      component: {
        type: 'application',
        'bom-ref': 'node-app-root',
        name: scan.projectName,
        version: '1.0.0',
      },
    },
    components,
    dependencies: dependencyEdges,
    vulnerabilities,
  };
}
