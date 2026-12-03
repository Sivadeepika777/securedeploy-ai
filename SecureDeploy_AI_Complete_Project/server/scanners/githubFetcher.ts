const ALLOWED_EXTENSIONS = [
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
  '.java',
  '.json',
  '.yaml',
  '.yml',
  '.tf',
  '.env',
  '.properties',
  '.xml',
  '.conf',
  '.sh',
];

const PRIORITY_FILENAMES = [
  'package.json',
  'requirements.txt',
  'pom.xml',
  'dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
  '.env',
  '.env.local',
  '.env.production',
];

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

export function validateGitHubUrl(rawUrl: string): ParsedGitHubRepo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid GitHub repository URL (e.g., https://github.com/owner/repo).');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS GitHub repository URLs are permitted.');
  }

  // Strict hostname allowlist to prevent SSRF
  if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
    throw new Error('Only public github.com repository URLs are supported.');
  }

  const segments = parsed.pathname
    .replace(/\.git$/i, '')
    .split('/')
    .filter(Boolean);

  if (segments.length < 2) {
    throw new Error('Repository URL must include both owner and repository name.');
  }

  const owner = segments[0];
  const repo = segments[1];
  const validName = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!validName.test(owner) || !validName.test(repo)) {
    throw new Error('Invalid GitHub owner or repository name.');
  }

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}

function isScannablePath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  if (
    lower.includes('node_modules/') ||
    lower.includes('.git/') ||
    lower.includes('dist/') ||
    lower.includes('build/') ||
    lower.includes('__pycache__/')
  ) {
    return false;
  }
  const baseName = lower.split('/').pop() || lower;
  if (PRIORITY_FILENAMES.includes(baseName) || baseName.startsWith('dockerfile')) {
    return true;
  }
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export async function fetchPublicGitHubRepoFiles(
  rawUrl: string
): Promise<{ projectName: string; canonicalUrl: string; files: Record<string, string> }> {
  const { owner, repo, canonicalUrl } = validateGitHubUrl(rawUrl);

  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'SecureDeploy-AI-Scanner',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (repoRes.status === 404) {
    throw new Error(`Public repository "${owner}/${repo}" was not found or is private.`);
  }
  if (repoRes.status === 403) {
    throw new Error('GitHub API rate limit reached. Try uploading a project ZIP archive or using Demo Mode.');
  }
  if (!repoRes.ok) {
    throw new Error(`Failed to fetch GitHub repository metadata (HTTP ${repoRes.status}).`);
  }

  const repoMeta = (await repoRes.json()) as { default_branch?: string; full_name?: string };
  const branch = repoMeta.default_branch || 'main';

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SecureDeploy-AI-Scanner',
      },
      signal: AbortSignal.timeout(12000),
    }
  );

  if (!treeRes.ok) {
    throw new Error(`Unable to read file tree for ${owner}/${repo} (HTTP ${treeRes.status}).`);
  }

  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const candidates = (treeData.tree || [])
    .filter((item) => item.type === 'blob' && (item.size ?? 0) < 150_000 && isScannablePath(item.path))
    .sort((a, b) => {
      const aBase = (a.path.split('/').pop() || '').toLowerCase();
      const bBase = (b.path.split('/').pop() || '').toLowerCase();
      const aPri = PRIORITY_FILENAMES.includes(aBase) || aBase.startsWith('dockerfile') ? 0 : 1;
      const bPri = PRIORITY_FILENAMES.includes(bBase) || bBase.startsWith('dockerfile') ? 0 : 1;
      return aPri - bPri;
    })
    .slice(0, 35);

  const files: Record<string, string> = {};

  await Promise.all(
    candidates.map(async (item) => {
      try {
        const rawRes = await fetch(
          `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${item.path
            .split('/')
            .map(encodeURIComponent)
            .join('/')}`,
          {
            headers: { 'User-Agent': 'SecureDeploy-AI-Scanner' },
            signal: AbortSignal.timeout(8000),
          }
        );
        if (rawRes.ok) {
          const text = await rawRes.text();
          files[item.path] = text;
        }
      } catch {
        // Ignore individual file timeout
      }
    })
  );

  if (Object.keys(files).length === 0) {
    throw new Error('No scannable source, dependency, or configuration files were found in this repository.');
  }

  return {
    projectName: repoMeta.full_name || `${owner}/${repo}`,
    canonicalUrl,
    files,
  };
}
