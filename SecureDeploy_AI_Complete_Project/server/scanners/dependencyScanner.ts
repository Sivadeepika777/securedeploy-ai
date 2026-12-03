import crypto from 'node:crypto';
import type { DependencyNode, Finding, Severity } from '../types.ts';

interface AdvisoryEntry {
  ecosystem: 'npm' | 'pip' | 'maven';
  pkg: string;
  minSafeVersion: string;
  severity: Severity;
  cve: string;
  summary: string;
  whyDangerous: string;
  recommendedFix: string;
  transitiveChildren?: { name: string; version: string; status: 'Secure' | 'Outdated' | 'Vulnerable'; advisory?: string }[];
}

const KNOWN_ADVISORIES: AdvisoryEntry[] = [
  {
    ecosystem: 'npm',
    pkg: 'lodash',
    minSafeVersion: '4.17.21',
    severity: 'High',
    cve: 'CVE-2021-23337 · Prototype Pollution & Command Injection',
    summary: 'Outdated lodash version vulnerable to prototype pollution and template command injection.',
    whyDangerous:
      'Attackers sending crafted JSON payloads can pollute Object.prototype across the Node.js process, bypassing authorization checks or altering application behavior.',
    recommendedFix: 'Upgrade lodash to >= 4.17.21 using npm install lodash@^4.17.21.',
  },
  {
    ecosystem: 'npm',
    pkg: 'axios',
    minSafeVersion: '1.6.0',
    severity: 'High',
    cve: 'CVE-2023-45857 · CSRF & SSRF Header Leakage',
    summary: 'Axios version leaks sensitive XSRF-TOKEN headers or mishandles redirects across hosts.',
    whyDangerous:
      'Confidential authorization tokens or session cookies can inadvertently be sent to untrusted external domains during server-side or browser requests.',
    recommendedFix: 'Upgrade axios to >= 1.6.0 (or 1.7.x+) and audit outbound request host validation.',
    transitiveChildren: [
      { name: 'follow-redirects', version: '1.14.8', status: 'Vulnerable', advisory: 'CVE-2024-28849' },
      { name: 'form-data', version: '4.0.0', status: 'Secure' },
    ],
  },
  {
    ecosystem: 'npm',
    pkg: 'jsonwebtoken',
    minSafeVersion: '9.0.0',
    severity: 'Critical',
    cve: 'CVE-2022-23529 · Arbitrary File Write / Weak Key Verification',
    summary: 'Vulnerable jsonwebtoken version allows malicious secretOrPublicKey coercion.',
    whyDangerous:
      'If an attacker can influence token verification parameters or key retrieval, authentication checks can be bypassed completely.',
    recommendedFix: 'Upgrade jsonwebtoken to >= 9.0.0 and explicitly specify allowed signing algorithms.',
  },
  {
    ecosystem: 'npm',
    pkg: 'express',
    minSafeVersion: '4.19.2',
    severity: 'Medium',
    cve: 'CVE-2024-29041 · Open Redirect in res.location',
    summary: 'Older Express release susceptible to open redirect bypass via malformed URLs.',
    whyDangerous:
      'Attackers can craft phishing links using your trusted domain that redirect users to malicious external sites.',
    recommendedFix: 'Upgrade express to >= 4.19.2 (or 4.21.x).',
    transitiveChildren: [
      { name: 'qs', version: '6.11.0', status: 'Outdated' },
      { name: 'path-to-regexp', version: '0.1.7', status: 'Vulnerable', advisory: 'CVE-2024-45296' },
    ],
  },
  {
    ecosystem: 'npm',
    pkg: 'minimist',
    minSafeVersion: '1.2.6',
    severity: 'High',
    cve: 'CVE-2021-44906 · Prototype Pollution',
    summary: 'Outdated minimist allows __proto__ key injection during CLI argument parsing.',
    whyDangerous: 'Prototype pollution can corrupt global objects and escalate privileges in Node services.',
    recommendedFix: 'Upgrade minimist to >= 1.2.6 or remove unused legacy CLI dependencies.',
  },
  {
    ecosystem: 'npm',
    pkg: 'tar',
    minSafeVersion: '6.2.1',
    severity: 'High',
    cve: 'CVE-2024-28863 · Arbitrary Path Overwrite',
    summary: 'Vulnerable tar extraction package susceptible to symlink/path traversal.',
    whyDangerous: 'Processing untrusted archives could overwrite system or application files outside target directories.',
    recommendedFix: 'Upgrade tar to >= 6.2.1.',
  },
  {
    ecosystem: 'pip',
    pkg: 'urllib3',
    minSafeVersion: '2.0.7',
    severity: 'Medium',
    cve: 'CVE-2023-45803 · Cookie Leakage on Redirect',
    summary: 'Older urllib3 retains Cookie headers across cross-origin redirects.',
    whyDangerous: 'Session tokens can leak to external domains if HTTP requests follow untrusted redirects.',
    recommendedFix: 'Pin urllib3>=2.0.7 in requirements.txt.',
  },
  {
    ecosystem: 'pip',
    pkg: 'requests',
    minSafeVersion: '2.31.0',
    severity: 'Medium',
    cve: 'CVE-2023-32681 · Proxy-Authorization Leak',
    summary: 'Outdated requests version exposes Proxy-Authorization headers on redirect.',
    whyDangerous: 'Credentials sent to HTTP proxies can be leaked to third-party servers.',
    recommendedFix: 'Upgrade requests>=2.31.0 in requirements.txt.',
  },
  {
    ecosystem: 'pip',
    pkg: 'pyyaml',
    minSafeVersion: '6.0.1',
    severity: 'Critical',
    cve: 'CVE-2020-14343 · Arbitrary Code Execution via yaml.load',
    summary: 'Legacy PyYAML version encourages unsafe deserialization.',
    whyDangerous: 'Deserializing untrusted YAML without SafeLoader can execute arbitrary Python code on the server.',
    recommendedFix: 'Upgrade PyYAML>=6.0.1 and always use yaml.safe_load().',
  },
  {
    ecosystem: 'pip',
    pkg: 'django',
    minSafeVersion: '4.2.11',
    severity: 'High',
    cve: 'CVE-2024-27351 · Regular Expression Denial of Service',
    summary: 'Outdated Django version contains known ReDoS and SQL handling vulnerabilities.',
    whyDangerous: 'Attackers can exhaust server CPU with crafted inputs or exploit unpatched framework bugs.',
    recommendedFix: 'Upgrade Django to the latest patched LTS release (>= 4.2.11).',
  },
  {
    ecosystem: 'maven',
    pkg: 'log4j-core',
    minSafeVersion: '2.17.1',
    severity: 'Critical',
    cve: 'CVE-2021-44228 (Log4Shell) · Remote Code Execution',
    summary: 'Vulnerable Apache Log4j version allows JNDI lookup remote code execution.',
    whyDangerous:
      'Any logged user-controlled string (such as a User-Agent header) can trigger remote class loading and full server takeover.',
    recommendedFix: 'Upgrade org.apache.logging.log4j:log4j-core to >= 2.17.1 immediately.',
  },
  {
    ecosystem: 'maven',
    pkg: 'spring-web',
    minSafeVersion: '6.0.0',
    severity: 'High',
    cve: 'CVE-2024-22243 · Open Redirect / URL Parsing',
    summary: 'Older Spring Web module has URL host parsing discrepancies.',
    whyDangerous: 'Security filters validating URLs can be bypassed using crafted URI syntax.',
    recommendedFix: 'Upgrade spring-web to a supported patched release (>= 6.0.0).',
  },
];

function parseNumericVersion(raw: string): [number, number, number] | null {
  const cleaned = raw.replace(/^[^0-9]*/, '').trim();
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [Number(match[1] || 0), Number(match[2] || 0), Number(match[3] || 0)];
}

function isVersionLessThan(current: string, minimum: string): boolean {
  const a = parseNumericVersion(current);
  const b = parseNumericVersion(minimum);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return true;
    if (a[i] > b[i]) return false;
  }
  return false;
}

export function runDependencyScanner(
  files: Record<string, string>,
  projectName: string
): {
  findings: Finding[];
  dependencies: DependencyNode[];
  checksPerformed: number;
} {
  const findings: Finding[] = [];
  const dependencies: DependencyNode[] = [];
  let checksPerformed = 0;

  const rootId = 'node-app-root';
  dependencies.push({
    id: rootId,
    name: projectName,
    version: '1.0.0',
    ecosystem: 'runtime',
    relationship: 'root',
    parentId: null,
    status: 'Secure',
    vulnerabilityCount: 0,
    advisories: [],
  });

  const layerFrontendId = 'node-layer-app';
  let addedLayer = false;

  const ensureAppLayer = (label: string, ecosystem: DependencyNode['ecosystem']) => {
    if (!addedLayer) {
      dependencies.push({
        id: layerFrontendId,
        name: label,
        version: 'Runtime',
        ecosystem,
        relationship: 'layer',
        parentId: rootId,
        status: 'Secure',
        vulnerabilityCount: 0,
        advisories: [],
      });
      addedLayer = true;
    }
    return layerFrontendId;
  };

  for (const [filePath, content] of Object.entries(files)) {
    const normalized = filePath.replace(/\\/g, '/');
    const baseName = normalized.split('/').pop() || normalized;

    if (baseName === 'package.json') {
      checksPerformed += 1;
      try {
        const parsed = JSON.parse(content) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        const parentId = ensureAppLayer('Node.js / Frontend Dependencies', 'npm');
        const allDeps = {
          ...(parsed.dependencies || {}),
          ...(parsed.devDependencies || {}),
        };

        for (const [pkgName, pkgVersion] of Object.entries(allDeps)) {
          checksPerformed += 1;
          const advisory = KNOWN_ADVISORIES.find(
            (a) => a.ecosystem === 'npm' && a.pkg.toLowerCase() === pkgName.toLowerCase()
          );

          const isVulnerable = Boolean(
            advisory &&
              (pkgVersion === '*' ||
                pkgVersion === 'latest' ||
                isVersionLessThan(pkgVersion, advisory.minSafeVersion))
          );

          const depId = `dep-npm-${pkgName}`;
          const advisoriesList = isVulnerable && advisory ? [advisory.cve] : [];

          dependencies.push({
            id: depId,
            name: pkgName,
            version: pkgVersion,
            ecosystem: 'npm',
            relationship: 'direct',
            parentId,
            status: isVulnerable ? 'Vulnerable' : pkgVersion === 'latest' || pkgVersion === '*' ? 'Outdated' : 'Secure',
            severity: isVulnerable && advisory ? advisory.severity : pkgVersion === 'latest' || pkgVersion === '*' ? 'Low' : undefined,
            vulnerabilityCount: isVulnerable ? 1 : 0,
            advisories: advisoriesList,
            fixedVersion: advisory?.minSafeVersion,
            fixRecommendation: advisory?.recommendedFix || (pkgVersion === '*' || pkgVersion === 'latest' ? `Pin ${pkgName} to an explicit semver version.` : undefined),
          });

          if (advisory?.transitiveChildren && isVulnerable) {
            for (const child of advisory.transitiveChildren) {
              dependencies.push({
                id: `dep-trans-${pkgName}-${child.name}`,
                name: child.name,
                version: child.version,
                ecosystem: 'npm',
                relationship: 'transitive',
                parentId: depId,
                status: child.status,
                severity: child.status === 'Vulnerable' ? 'High' : child.status === 'Outdated' ? 'Low' : undefined,
                vulnerabilityCount: child.status === 'Vulnerable' ? 1 : 0,
                advisories: child.advisory ? [child.advisory] : [],
                fixRecommendation: child.status !== 'Secure' ? `Update parent package ${pkgName} to >= ${advisory.minSafeVersion} to resolve transitive dependency ${child.name}.` : undefined,
              });
            }
          }

          if (isVulnerable && advisory) {
            findings.push({
              id: `dep-${crypto.randomUUID().slice(0, 8)}`,
              title: `Vulnerable npm Dependency: ${pkgName}@${pkgVersion}`,
              severity: advisory.severity,
              category: 'Dependencies',
              file: normalized,
              line: null,
              snippet: `"${pkgName}": "${pkgVersion}"`,
              detectedIssue: `${advisory.summary} (${advisory.cve})`,
              whyDangerous: advisory.whyDangerous,
              potentialImpact:
                'Known public exploits exist for outdated versions of this package, increasing risk of remote compromise or data leakage.',
              recommendedFix: advisory.recommendedFix,
              reference: advisory.cve,
              status: 'Open',
              priority:
                advisory.severity === 'Critical' || advisory.severity === 'High'
                  ? 'Fix First'
                  : 'Fix Next',
            });
          } else if (pkgVersion === '*' || pkgVersion === 'latest') {
            findings.push({
              id: `dep-${crypto.randomUUID().slice(0, 8)}`,
              title: `Unpinned Dependency Version: ${pkgName}`,
              severity: 'Low',
              category: 'Dependencies',
              file: normalized,
              line: null,
              snippet: `"${pkgName}": "${pkgVersion}"`,
              detectedIssue: `Package ${pkgName} uses unpinned version range "${pkgVersion}".`,
              whyDangerous:
                'Unpinned versions can silently pull breaking or compromised releases during fresh CI/CD builds.',
              potentialImpact: 'Non-deterministic builds and heightened supply-chain exposure.',
              recommendedFix: `Pin ${pkgName} to a verified semver range and commit a lockfile.`,
              reference: 'SLSA / Supply Chain Hygiene',
              status: 'Open',
              priority: 'Review',
            });
          }
        }
      } catch {
        findings.push({
          id: `dep-${crypto.randomUUID().slice(0, 8)}`,
          title: 'Malformed package.json Manifest',
          severity: 'Informational',
          category: 'Dependencies',
          file: normalized,
          line: 1,
          detectedIssue: 'package.json could not be parsed as valid JSON.',
          whyDangerous: 'Broken manifests prevent automated dependency auditing and cause deployment build failures.',
          potentialImpact: 'Incomplete dependency visibility prior to release.',
          recommendedFix: 'Validate package.json syntax before deploying.',
          reference: 'Build Integrity',
          status: 'Open',
          priority: 'Review',
        });
      }
    }

    if (baseName === 'requirements.txt') {
      checksPerformed += 1;
      const parentId = ensureAppLayer('Python Dependencies', 'pip');
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        const clean = line.split('#')[0]?.trim();
        if (!clean) return;
        const match = clean.match(/^([A-Za-z0-9_.-]+)\s*(?:==|>=|<=|~=)?\s*([0-9][A-Za-z0-9_.-]*)?/);
        if (!match) return;
        const pkgName = match[1].toLowerCase();
        const pkgVersion = match[2] || 'unpinned';
        checksPerformed += 1;

        const advisory = KNOWN_ADVISORIES.find(
          (a) => a.ecosystem === 'pip' && a.pkg.toLowerCase() === pkgName
        );
        const isVulnerable = Boolean(
          advisory && pkgVersion !== 'unpinned' && isVersionLessThan(pkgVersion, advisory.minSafeVersion)
        );

        dependencies.push({
          id: `dep-pip-${pkgName}-${idx}`,
          name: pkgName,
          version: pkgVersion,
          ecosystem: 'pip',
          relationship: 'direct',
          parentId,
          status: isVulnerable ? 'Vulnerable' : pkgVersion === 'unpinned' ? 'Outdated' : 'Secure',
          severity: isVulnerable && advisory ? advisory.severity : pkgVersion === 'unpinned' ? 'Low' : undefined,
          vulnerabilityCount: isVulnerable ? 1 : 0,
          advisories: isVulnerable && advisory ? [advisory.cve] : [],
          fixedVersion: advisory?.minSafeVersion,
          fixRecommendation: advisory?.recommendedFix,
        });

        if (isVulnerable && advisory) {
          findings.push({
            id: `dep-${crypto.randomUUID().slice(0, 8)}`,
            title: `Vulnerable Python Package: ${pkgName}==${pkgVersion}`,
            severity: advisory.severity,
            category: 'Dependencies',
            file: normalized,
            line: idx + 1,
            snippet: clean,
            detectedIssue: `${advisory.summary} (${advisory.cve})`,
            whyDangerous: advisory.whyDangerous,
            potentialImpact: 'Known CVE exposure in Python runtime dependency.',
            recommendedFix: advisory.recommendedFix,
            reference: advisory.cve,
            status: 'Open',
            priority:
              advisory.severity === 'Critical' || advisory.severity === 'High'
                ? 'Fix First'
                : 'Fix Next',
          });
        }
      });
    }

    if (baseName === 'pom.xml') {
      checksPerformed += 1;
      const parentId = ensureAppLayer('Java / Maven Dependencies', 'maven');
      const depBlocks = content.match(/<dependency>[\s\S]*?<\/dependency>/g) || [];
      depBlocks.forEach((block, idx) => {
        const artifactMatch = block.match(/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/);
        const versionMatch = block.match(/<version>\s*([^<\s]+)\s*<\/version>/);
        if (!artifactMatch) return;
        const pkgName = artifactMatch[1];
        const pkgVersion = versionMatch ? versionMatch[1] : 'managed';
        checksPerformed += 1;

        const advisory = KNOWN_ADVISORIES.find(
          (a) => a.ecosystem === 'maven' && a.pkg.toLowerCase() === pkgName.toLowerCase()
        );
        const isVulnerable = Boolean(
          advisory && pkgVersion !== 'managed' && isVersionLessThan(pkgVersion, advisory.minSafeVersion)
        );

        dependencies.push({
          id: `dep-mvn-${pkgName}-${idx}`,
          name: pkgName,
          version: pkgVersion,
          ecosystem: 'maven',
          relationship: 'direct',
          parentId,
          status: isVulnerable ? 'Vulnerable' : 'Secure',
          severity: isVulnerable && advisory ? advisory.severity : undefined,
          vulnerabilityCount: isVulnerable ? 1 : 0,
          advisories: isVulnerable && advisory ? [advisory.cve] : [],
          fixedVersion: advisory?.minSafeVersion,
          fixRecommendation: advisory?.recommendedFix,
        });

        if (isVulnerable && advisory) {
          findings.push({
            id: `dep-${crypto.randomUUID().slice(0, 8)}`,
            title: `Vulnerable Maven Artifact: ${pkgName}:${pkgVersion}`,
            severity: advisory.severity,
            category: 'Dependencies',
            file: normalized,
            line: null,
            snippet: `<artifactId>${pkgName}</artifactId> <version>${pkgVersion}</version>`,
            detectedIssue: `${advisory.summary} (${advisory.cve})`,
            whyDangerous: advisory.whyDangerous,
            potentialImpact: 'Critical vulnerability in Java dependency.',
            recommendedFix: advisory.recommendedFix,
            reference: advisory.cve,
            status: 'Open',
            priority:
              advisory.severity === 'Critical' || advisory.severity === 'High'
                ? 'Fix First'
                : 'Fix Next',
          });
        }
      });
    }
  }

  return { findings, dependencies, checksPerformed };
}
