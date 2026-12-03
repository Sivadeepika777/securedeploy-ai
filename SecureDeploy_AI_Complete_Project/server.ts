import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  askSecurityAssistant,
  askSupportAssistant,
  generateScanAiSummary,
} from './server/ai/geminiService.ts';
import {
  createPasswordResetCode,
  createSession,
  createUser,
  deleteScanByIdForUser,
  deleteSession,
  ensureDemoUser,
  findUserByEmail,
  getScanByIdForUser,
  getScansByUser,
  getSessionUser,
  getUserPolicy,
  getUserPreferences,
  resetPasswordWithCode,
  saveScan,
  saveUserPolicy,
  saveUserPreferences,
  updateScanAiSummary,
  updateScanComputedFields,
  updateUserPassword,
  updateUserProfile,
  verifyPassword,
} from './server/db/database.ts';
import { buildDeterministicSummary, buildSecurityReport } from './server/reports/reportBuilder.ts';
import { generateCycloneDxSbom } from './server/reports/sbomBuilder.ts';
import { getHardenedDemoFiles, getVulnerableDemoFiles } from './server/scanners/demoProjects.ts';
import { fetchPublicGitHubRepoFiles } from './server/scanners/githubFetcher.ts';
import {
  evaluateDeploymentReadiness,
  executeSecurityScan,
  recalculateScanMetrics,
} from './server/scanners/orchestrator.ts';
import type { RiskPolicyRules, ScanRecord, UserProfile } from './server/types.ts';

interface AuthenticatedRequest extends Request {
  user?: UserProfile;
  authToken?: string;
}

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isZip =
      file.originalname.toLowerCase().endsWith('.zip') ||
      file.mimetype === 'application/zip' ||
      file.mimetype === 'application/x-zip-compressed';
    if (!isZip) {
      cb(new Error('Only .zip project archives are accepted.'));
      return;
    }
    cb(null, true);
  },
});

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = getSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function isStrongPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase letters, lowercase letters, and at least one number.';
  }
  return null;
}

const SCANNABLE_EXTENSIONS = new Set([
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
  '.txt',
]);

function isTextScannableEntry(entryName: string): boolean {
  const normalized = entryName.replace(/\\/g, '/');
  if (
    !normalized ||
    normalized.includes('..') ||
    normalized.includes('node_modules/') ||
    normalized.includes('.git/') ||
    normalized.includes('dist/') ||
    normalized.includes('__pycache__/')
  ) {
    return false;
  }
  const base = normalized.split('/').pop()?.toLowerCase() || '';
  if (
    base.startsWith('.env') ||
    base.startsWith('dockerfile') ||
    base === 'package.json' ||
    base === 'requirements.txt' ||
    base === 'pom.xml'
  ) {
    return true;
  }
  const ext = path.extname(base);
  return SCANNABLE_EXTENSIONS.has(ext);
}

async function attachInitialAiSummary(scan: ScanRecord, userId: string): Promise<ScanRecord> {
  const prefs = getUserPreferences(userId);
  if (!prefs.autoAiSummary) {
    return { ...scan, aiSummary: buildDeterministicSummary(scan) };
  }
  try {
    const summary = await generateScanAiSummary(scan);
    return { ...scan, aiSummary: summary };
  } catch {
    return { ...scan, aiSummary: buildDeterministicSummary(scan) };
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'SecureDeploy AI' });
});

// Authentication routes
app.post('/api/auth/signup', (req, res) => {
  const { name, email, password, role, organization } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (typeof password !== 'string') {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }
  const pwError = isStrongPassword(password);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }
  if (findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = createUser({ name, email, password, role, organization });
  const token = createSession(user.id);
  const preferences = getUserPreferences(user.id);
  res.status(201).json({ token, user, preferences });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const record = findUserByEmail(email);
  if (!record || !verifyPassword(password, record.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = createSession(record.id);
  const { passwordHash: _ignored, ...user } = record;
  const preferences = getUserPreferences(user.id);
  res.json({ token, user, preferences });
});

app.post('/api/auth/demo', (_req, res) => {
  const demoUser = ensureDemoUser();
  const existingScans = getScansByUser(demoUser.id);
  if (existingScans.length === 0) {
    const initialScan = executeSecurityScan({
      userId: demoUser.id,
      projectName: 'finledger-cloud-api',
      sourceType: 'demo',
      sourceRef: 'demo://finledger-cloud-api@v1.4.2-rc1',
      files: getVulnerableDemoFiles(),
      policyRules: getUserPolicy(demoUser.id),
    });
    initialScan.createdAt = new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString();
    initialScan.aiSummary = buildDeterministicSummary(initialScan);
    saveScan(initialScan);
  }
  const token = createSession(demoUser.id);
  const preferences = getUserPreferences(demoUser.id);
  res.json({ token, user: demoUser, preferences });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authToken) {
    deleteSession(req.authToken);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const preferences = getUserPreferences(req.user!.id);
  res.json({ user: req.user, preferences });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, role, organization } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters.' });
    return;
  }
  const updated = updateUserProfile(req.user!.id, {
    name,
    role: typeof role === 'string' && role.trim() ? role : req.user!.role,
    organization:
      typeof organization === 'string' && organization.trim()
        ? organization
        : req.user!.organization,
  });
  res.json({ user: updated });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (
    typeof currentPassword !== 'string' ||
    typeof newPassword !== 'string' ||
    typeof confirmPassword !== 'string'
  ) {
    res.status(400).json({ error: 'All password fields are required.' });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'New password and confirmation do not match.' });
    return;
  }
  const pwError = isStrongPassword(newPassword);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }
  const result = updateUserPassword(req.user!.id, currentPassword, newPassword, req.authToken);
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'Unable to update password.' });
    return;
  }
  res.json({
    message: 'Password updated successfully. All other active sessions have been signed out.',
  });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body || {};
  if (typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ error: 'Please enter your account email.' });
    return;
  }
  const code = createPasswordResetCode(email);
  res.json({
    message:
      'If an account exists for that email, a 6-digit verification code has been generated.',
    sandboxVerificationCode: code || undefined,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { email, code, newPassword } = req.body || {};
  if (typeof email !== 'string' || typeof code !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'Email, verification code, and new password are required.' });
    return;
  }
  const pwError = isStrongPassword(newPassword);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }
  const ok = resetPasswordWithCode(email, code, newPassword);
  if (!ok) {
    res.status(400).json({ error: 'Invalid or expired verification code.' });
    return;
  }
  res.json({ message: 'Password updated successfully. You may now log in.' });
});

// User Preferences & Theme persistence
app.get('/api/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ preferences: getUserPreferences(req.user!.id) });
});

const VALID_ACCENT_COLORS = new Set([
  'cyber-blue',
  'neon-purple',
  'emerald-green',
  'ocean-cyan',
  'ruby-red',
  'golden-amber',
  'electric-violet',
  'teal',
  'rose-pink',
  'arctic-blue',
]);

app.put('/api/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body || {};
  const updates: Record<string, unknown> = {};
  if (body.theme === 'light' || body.theme === 'dark' || body.theme === 'system') {
    updates.theme = body.theme;
  }
  if (typeof body.accentColor === 'string' && VALID_ACCENT_COLORS.has(body.accentColor)) {
    updates.accentColor = body.accentColor;
  }
  if (typeof body.emailAlerts === 'boolean') updates.emailAlerts = body.emailAlerts;
  if (typeof body.blockNotifications === 'boolean') {
    updates.blockNotifications = body.blockNotifications;
  }
  if (typeof body.autoAiSummary === 'boolean') updates.autoAiSummary = body.autoAiSummary;
  if (body.defaultSbomFormat === 'cyclonedx' || body.defaultSbomFormat === 'spdx') {
    updates.defaultSbomFormat = body.defaultSbomFormat;
  }

  const preferences = saveUserPreferences(req.user!.id, updates);
  res.json({ preferences });
});

// Custom Security Policy routes
app.get('/api/policy', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ policy: getUserPolicy(req.user!.id) });
});

app.put('/api/policy', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = (req.body || {}) as Partial<RiskPolicyRules>;
  const current = getUserPolicy(req.user!.id);
  const nextPolicy: RiskPolicyRules = {
    blockOnCritical: body.blockOnCritical ?? current.blockOnCritical,
    maxCriticalAllowed: Number.isFinite(body.maxCriticalAllowed)
      ? Math.max(0, Number(body.maxCriticalAllowed))
      : current.maxCriticalAllowed,
    maxHighAllowed: Number.isFinite(body.maxHighAllowed)
      ? Math.max(0, Number(body.maxHighAllowed))
      : current.maxHighAllowed,
    maxHighForReady: Number.isFinite(body.maxHighForReady)
      ? Math.max(0, Number(body.maxHighForReady))
      : current.maxHighForReady,
    warnOnSecrets: body.warnOnSecrets ?? current.warnOnSecrets,
    minScoreForReady: Number.isFinite(body.minScoreForReady)
      ? Math.min(100, Math.max(0, Number(body.minScoreForReady)))
      : current.minScoreForReady,
    minScoreForReview: Number.isFinite(body.minScoreForReview)
      ? Math.min(100, Math.max(0, Number(body.minScoreForReview)))
      : current.minScoreForReview,
  };

  saveUserPolicy(req.user!.id, nextPolicy);

  // Recalculate deployment readiness across user's saved scans under updated policy
  const userScans = getScansByUser(req.user!.id);
  const updatedScans = userScans.map((s) => {
    const recalculated = recalculateScanMetrics(s, nextPolicy);
    return updateScanComputedFields(recalculated);
  });

  res.json({ policy: nextPolicy, scans: updatedScans });
});

// Scan endpoints
app.get('/api/scans', requireAuth, (req: AuthenticatedRequest, res) => {
  const scans = getScansByUser(req.user!.id);
  res.json({ scans });
});

app.get('/api/scans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan report not found.' });
    return;
  }
  res.json({ scan });
});

app.delete('/api/scans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const deleted = deleteScanByIdForUser(String(req.params.id), req.user!.id);
  if (!deleted) {
    res.status(404).json({ error: 'Scan report not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/scans/:id/report', requireAuth, (req: AuthenticatedRequest, res) => {
  const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan report not found.' });
    return;
  }
  const allScans = getScansByUser(req.user!.id);
  const previousSameProject = allScans.find(
    (s) =>
      s.id !== scan.id &&
      s.projectName === scan.projectName &&
      new Date(s.createdAt).getTime() < new Date(scan.createdAt).getTime()
  );
  res.json({ report: buildSecurityReport(scan, previousSameProject) });
});

app.get('/api/scans/:id/sbom', requireAuth, (req: AuthenticatedRequest, res) => {
  const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found.' });
    return;
  }
  res.json({ sbom: generateCycloneDxSbom(scan) });
});

app.patch('/api/scans/:id/findings/:findingId', requireAuth, (req: AuthenticatedRequest, res) => {
  const { status } = req.body || {};
  if (status !== 'Open' && status !== 'Acknowledged' && status !== 'Resolved') {
    res.status(400).json({ error: 'Invalid finding status.' });
    return;
  }
  const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found.' });
    return;
  }
  const exists = scan.findings.some((f) => f.id === String(req.params.findingId));
  if (!exists) {
    res.status(404).json({ error: 'Finding not found.' });
    return;
  }
  const updatedFindings = scan.findings.map((f) =>
    f.id === String(req.params.findingId) ? { ...f, status } : f
  );
  const recalculated = recalculateScanMetrics(
    { ...scan, findings: updatedFindings },
    getUserPolicy(req.user!.id)
  );
  updateScanComputedFields(recalculated);
  res.json({ scan: recalculated });
});

app.post(
  '/api/scans/:id/findings/:findingId/suppress',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const { suppressionType, reason } = req.body || {};
    if (suppressionType !== 'False Positive' && suppressionType !== 'Ignore for Project') {
      res.status(400).json({ error: 'Invalid suppression type.' });
      return;
    }
    if (typeof reason !== 'string' || reason.trim().length < 5) {
      res.status(400).json({ error: 'Please enter a suppression reason (minimum 5 characters).' });
      return;
    }
    const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
    if (!scan) {
      res.status(404).json({ error: 'Scan not found.' });
      return;
    }
    const exists = scan.findings.some((f) => f.id === String(req.params.findingId));
    if (!exists) {
      res.status(404).json({ error: 'Finding not found.' });
      return;
    }
    const updatedFindings = scan.findings.map((f) =>
      f.id === String(req.params.findingId)
        ? {
            ...f,
            suppressed: true,
            suppressionType,
            suppressionReason: reason.trim(),
            suppressedAt: new Date().toISOString(),
          }
        : f
    );
    const recalculated = recalculateScanMetrics(
      { ...scan, findings: updatedFindings },
      getUserPolicy(req.user!.id)
    );
    updateScanComputedFields(recalculated);
    res.json({ scan: recalculated });
  }
);

app.post(
  '/api/scans/:id/findings/:findingId/restore',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
    if (!scan) {
      res.status(404).json({ error: 'Scan not found.' });
      return;
    }
    const updatedFindings = scan.findings.map((f) =>
      f.id === String(req.params.findingId)
        ? {
            ...f,
            suppressed: false,
            suppressionType: undefined,
            suppressionReason: undefined,
            suppressedAt: undefined,
          }
        : f
    );
    const recalculated = recalculateScanMetrics(
      { ...scan, findings: updatedFindings },
      getUserPolicy(req.user!.id)
    );
    updateScanComputedFields(recalculated);
    res.json({ scan: recalculated });
  }
);

app.post('/api/scans/:id/evaluate-policy', requireAuth, (req: AuthenticatedRequest, res) => {
  const scan = getScanByIdForUser(String(req.params.id), req.user!.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found.' });
    return;
  }
  const rules = req.body as Partial<RiskPolicyRules>;
  const policy: RiskPolicyRules = {
    blockOnCritical: rules.blockOnCritical ?? true,
    maxCriticalAllowed: Number.isFinite(rules.maxCriticalAllowed)
      ? Number(rules.maxCriticalAllowed)
      : 0,
    maxHighAllowed: Number.isFinite(rules.maxHighAllowed) ? Number(rules.maxHighAllowed) : 5,
    maxHighForReady: Number.isFinite(rules.maxHighForReady) ? Number(rules.maxHighForReady) : 1,
    warnOnSecrets: rules.warnOnSecrets ?? true,
    minScoreForReady: Number.isFinite(rules.minScoreForReady) ? Number(rules.minScoreForReady) : 80,
    minScoreForReview: Number.isFinite(rules.minScoreForReview)
      ? Number(rules.minScoreForReview)
      : 55,
  };
  const activeSecretsCount = scan.findings.filter(
    (f) => !f.suppressed && f.status !== 'Resolved' && f.category === 'Secrets'
  ).length;
  const evaluated = evaluateDeploymentReadiness(
    scan.riskScore,
    scan.severityCounts,
    policy,
    activeSecretsCount
  );
  res.json({ evaluation: evaluated, policy });
});

app.post(
  '/api/scans/zip',
  requireAuth,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    upload.single('projectZip')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Invalid ZIP upload.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please select or drop a .zip project archive to scan.' });
        return;
      }

      const zip = await JSZip.loadAsync(req.file.buffer);
      const files: Record<string, string> = {};
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);

      let processed = 0;
      for (const entry of entries) {
        if (processed >= 90) break;
        if (!isTextScannableEntry(entry.name)) continue;
        const content = await entry.async('string');
        if (content.length > 220_000) continue;
        files[entry.name] = content;
        processed += 1;
      }

      if (Object.keys(files).length === 0) {
        res.status(400).json({
          error:
            'No scannable source, dependency, Docker, or configuration files were found inside the ZIP archive.',
        });
        return;
      }

      const projectName =
        (typeof req.body?.projectName === 'string' && req.body.projectName.trim()) ||
        req.file.originalname.replace(/\.zip$/i, '');

      const rawScan = executeSecurityScan({
        userId: req.user!.id,
        projectName,
        sourceType: 'zip',
        sourceRef: req.file.originalname,
        files,
        policyRules: getUserPolicy(req.user!.id),
      });

      const scan = await attachInitialAiSummary(rawScan, req.user!.id);
      saveScan(scan);
      res.status(201).json({ scan });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse ZIP archive.';
      res.status(400).json({ error: message });
    }
  }
);

app.post('/api/scans/github', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { repoUrl } = req.body || {};
    if (typeof repoUrl !== 'string' || !repoUrl.trim()) {
      res.status(400).json({ error: 'Please provide a public GitHub repository URL.' });
      return;
    }

    const fetched = await fetchPublicGitHubRepoFiles(repoUrl);
    const rawScan = executeSecurityScan({
      userId: req.user!.id,
      projectName: fetched.projectName,
      sourceType: 'github',
      sourceRef: fetched.canonicalUrl,
      files: fetched.files,
      policyRules: getUserPolicy(req.user!.id),
    });

    const scan = await attachInitialAiSummary(rawScan, req.user!.id);
    saveScan(scan);
    res.status(201).json({ scan });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to scan GitHub repository.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/scans/demo', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const variant = req.body?.variant === 'hardened' ? 'hardened' : 'vulnerable';
  const files = variant === 'hardened' ? getHardenedDemoFiles() : getVulnerableDemoFiles();
  const rawScan = executeSecurityScan({
    userId: req.user!.id,
    projectName: 'finledger-cloud-api',
    sourceType: 'demo',
    sourceRef:
      variant === 'hardened'
        ? 'demo://finledger-cloud-api@v1.5.0-hardened'
        : 'demo://finledger-cloud-api@v1.4.2-rc1',
    files,
    policyRules: getUserPolicy(req.user!.id),
  });

  const scan = await attachInitialAiSummary(rawScan, req.user!.id);
  saveScan(scan);
  res.status(201).json({ scan });
});

// Gemini AI Assistant routes
app.post('/api/ai/scan-summary', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { scanId } = req.body || {};
    if (typeof scanId !== 'string') {
      res.status(400).json({ error: 'scanId is required.' });
      return;
    }
    const scan = getScanByIdForUser(scanId, req.user!.id);
    if (!scan) {
      res.status(404).json({ error: 'Scan not found.' });
      return;
    }
    const summary = await generateScanAiSummary(scan);
    updateScanAiSummary(scan.id, req.user!.id, summary);
    res.json({ aiSummary: summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate AI summary.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/security-assistant', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { scanId, message, history, focusedFindingId } = req.body || {};
    if (typeof scanId !== 'string' || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'scanId and question message are required.' });
      return;
    }

    const scan = getScanByIdForUser(scanId, req.user!.id);
    if (!scan) {
      res.status(404).json({ error: 'Referenced scan was not found.' });
      return;
    }

    const recentScans = getScansByUser(req.user!.id)
      .slice(0, 5)
      .map((s) => ({
        id: s.id,
        projectName: s.projectName,
        riskScore: s.riskScore,
        deploymentStatus: s.deploymentStatus,
        critical: s.severityCounts.Critical,
        high: s.severityCounts.High,
        createdAt: s.createdAt,
      }));

    const reply = await askSecurityAssistant({
      scan,
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      focusedFindingId: typeof focusedFindingId === 'string' ? focusedFindingId : undefined,
      recentScans,
    });

    res.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Security Assistant request failed.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/support-chat', async (req, res) => {
  try {
    const { message, history } = req.body || {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Question message is required.' });
      return;
    }

    const reply = await askSupportAssistant({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
    });

    res.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Support AI request failed.';
    res.status(502).json({ error: message });
  }
});

app.get('/SecureDeploy_AI_Complete_Project.zip', (_req, res) => {
  const zipPath = path.resolve(process.cwd(), 'SecureDeploy_AI_Complete_Project.zip');
  if (!fs.existsSync(zipPath)) {
    res.status(404).json({ error: 'Project export archive is not available yet.' });
    return;
  }
  res.download(zipPath, 'SecureDeploy_AI_Complete_Project.zip');
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SecureDeploy AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
