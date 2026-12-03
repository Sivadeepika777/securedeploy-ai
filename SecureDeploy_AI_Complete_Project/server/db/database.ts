import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  DependencyNode,
  DeploymentReadiness,
  Finding,
  HealthIndicator,
  RiskPolicyRules,
  ScanRecord,
  SeverityCounts,
  UserPreferences,
  UserProfile,
} from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'securedeploy.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Security Engineer',
    organization TEXT NOT NULL DEFAULT 'Independent Developer',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    reset_code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_name TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_ref TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    deployment_status TEXT NOT NULL,
    deployment_reason TEXT NOT NULL,
    files_scanned INTEGER NOT NULL,
    dependencies_scanned INTEGER NOT NULL,
    checks_performed INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    severity_counts_json TEXT NOT NULL,
    health_json TEXT NOT NULL,
    findings_json TEXT NOT NULL,
    dependencies_json TEXT NOT NULL,
    recommended_actions_json TEXT NOT NULL,
    ai_summary TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_policies (
    user_id TEXT PRIMARY KEY,
    policy_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY,
    preferences_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Safe schema migration for existing DBs missing ai_summary
const scanColumns = db.prepare(`PRAGMA table_info(scans)`).all() as Array<{ name: string }>;
if (!scanColumns.some((col) => col.name === 'ai_summary')) {
  db.exec(`ALTER TABLE scans ADD COLUMN ai_summary TEXT`);
}

export const DEFAULT_POLICY_RULES: RiskPolicyRules = {
  blockOnCritical: true,
  maxCriticalAllowed: 0,
  maxHighAllowed: 5,
  maxHighForReady: 1,
  warnOnSecrets: true,
  minScoreForReady: 80,
  minScoreForReview: 55,
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'dark',
  accentColor: 'cyber-blue',
  emailAlerts: true,
  blockNotifications: true,
  autoAiSummary: true,
  defaultSbomFormat: 'cyclonedx',
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  role?: string;
  organization?: string;
}): UserProfile {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  const role = (input.role || 'DevSecOps Engineer').trim();
  const organization = (input.organization || 'Engineering Team').trim();

  const stmt = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, organization, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(id, input.name.trim(), normalizedEmail, passwordHash, role, organization, createdAt);

  return { id, name: input.name.trim(), email: normalizedEmail, role, organization, createdAt };
}

export function findUserByEmail(email: string): (UserProfile & { passwordHash: string }) | null {
  const row = db
    .prepare(
      `SELECT id, name, email, password_hash, role, organization, created_at FROM users WHERE email = ?`
    )
    .get(email.trim().toLowerCase()) as
    | {
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: string;
        organization: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    organization: row.organization,
    createdAt: row.created_at,
  };
}

export function getUserById(userId: string): UserProfile | null {
  const row = db
    .prepare(`SELECT id, name, email, role, organization, created_at FROM users WHERE id = ?`)
    .get(userId) as
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        organization: string;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    organization: row.organization,
    createdAt: row.created_at,
  };
}

export function updateUserProfile(
  userId: string,
  updates: { name: string; role: string; organization: string }
): UserProfile | null {
  db.prepare(`UPDATE users SET name = ?, role = ?, organization = ? WHERE id = ?`).run(
    updates.name.trim(),
    updates.role.trim(),
    updates.organization.trim(),
    userId
  );
  return getUserById(userId);
}

export function updateUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepSessionToken?: string
): { ok: boolean; error?: string } {
  const row = db
    .prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .get(userId) as { password_hash: string } | undefined;

  if (!row) {
    return { ok: false, error: 'Account not found.' };
  }
  if (!verifyPassword(currentPassword, row.password_hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (verifyPassword(newPassword, row.password_hash)) {
    return { ok: false, error: 'New password must differ from your current password.' };
  }

  const newHash = hashPassword(newPassword);
  db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(newHash, userId);

  // Invalidate all other sessions for security
  if (keepSessionToken) {
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND token != ?`).run(
      userId,
      keepSessionToken
    );
  } else {
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
  }

  return { ok: true };
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`).run(
    token,
    userId,
    expiresAt
  );
  return token;
}

export function getSessionUser(token: string): UserProfile | null {
  const row = db
    .prepare(`SELECT user_id, expires_at FROM sessions WHERE token = ?`)
    .get(token) as { user_id: string; expires_at: string } | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return null;
  }
  return getUserById(row.user_id);
}

export function deleteSession(token: string): void {
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

export function createPasswordResetCode(email: string): string | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  const code = String(crypto.randomInt(100000, 999999));
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 15).toISOString();
  db.prepare(
    `INSERT INTO password_resets (id, email, reset_code, expires_at, used) VALUES (?, ?, ?, ?, 0)`
  ).run(id, user.email, code, expiresAt);
  return code;
}

export function resetPasswordWithCode(email: string, code: string, newPassword: string): boolean {
  const normalized = email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, expires_at, used FROM password_resets WHERE email = ? AND reset_code = ? ORDER BY expires_at DESC LIMIT 1`
    )
    .get(normalized, code.trim()) as
    | { id: string; expires_at: string; used: number }
    | undefined;

  if (!row || row.used === 1 || new Date(row.expires_at).getTime() < Date.now()) {
    return false;
  }

  const newHash = hashPassword(newPassword);
  db.prepare(`UPDATE users SET password_hash = ? WHERE email = ?`).run(newHash, normalized);
  db.prepare(`UPDATE password_resets SET used = 1 WHERE id = ?`).run(row.id);
  return true;
}

export function getUserPolicy(userId: string): RiskPolicyRules {
  const row = db
    .prepare(`SELECT policy_json FROM user_policies WHERE user_id = ?`)
    .get(userId) as { policy_json: string } | undefined;
  if (!row) return { ...DEFAULT_POLICY_RULES };
  try {
    return { ...DEFAULT_POLICY_RULES, ...(JSON.parse(row.policy_json) as Partial<RiskPolicyRules>) };
  } catch {
    return { ...DEFAULT_POLICY_RULES };
  }
}

export function saveUserPolicy(userId: string, policy: RiskPolicyRules): RiskPolicyRules {
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_policies (user_id, policy_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET policy_json = excluded.policy_json, updated_at = excluded.updated_at`
  ).run(userId, JSON.stringify(policy), updatedAt);
  return policy;
}

export function getUserPreferences(userId: string): UserPreferences {
  const row = db
    .prepare(`SELECT preferences_json FROM user_preferences WHERE user_id = ?`)
    .get(userId) as { preferences_json: string } | undefined;
  if (!row) return { ...DEFAULT_USER_PREFERENCES };
  try {
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...(JSON.parse(row.preferences_json) as Partial<UserPreferences>),
    };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function saveUserPreferences(
  userId: string,
  prefs: Partial<UserPreferences>
): UserPreferences {
  const merged = { ...getUserPreferences(userId), ...prefs };
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_preferences (user_id, preferences_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET preferences_json = excluded.preferences_json, updated_at = excluded.updated_at`
  ).run(userId, JSON.stringify(merged), updatedAt);
  return merged;
}

export function saveScan(scan: ScanRecord): ScanRecord {
  db.prepare(
    `
    INSERT INTO scans (
      id, user_id, project_name, source_type, source_ref, risk_score,
      deployment_status, deployment_reason, files_scanned, dependencies_scanned,
      checks_performed, duration_ms, severity_counts_json, health_json,
      findings_json, dependencies_json, recommended_actions_json, ai_summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    scan.id,
    scan.userId,
    scan.projectName,
    scan.sourceType,
    scan.sourceRef,
    scan.riskScore,
    scan.deploymentStatus,
    scan.deploymentReason,
    scan.filesScanned,
    scan.dependenciesScanned,
    scan.checksPerformed,
    scan.durationMs,
    JSON.stringify(scan.severityCounts),
    JSON.stringify(scan.healthIndicators),
    JSON.stringify(scan.findings),
    JSON.stringify(scan.dependencies),
    JSON.stringify(scan.recommendedActions),
    scan.aiSummary || null,
    scan.createdAt
  );
  return scan;
}

export function updateScanComputedFields(scan: ScanRecord): ScanRecord {
  db.prepare(
    `
    UPDATE scans SET
      risk_score = ?,
      deployment_status = ?,
      deployment_reason = ?,
      severity_counts_json = ?,
      health_json = ?,
      findings_json = ?,
      recommended_actions_json = ?,
      ai_summary = ?
    WHERE id = ? AND user_id = ?
  `
  ).run(
    scan.riskScore,
    scan.deploymentStatus,
    scan.deploymentReason,
    JSON.stringify(scan.severityCounts),
    JSON.stringify(scan.healthIndicators),
    JSON.stringify(scan.findings),
    JSON.stringify(scan.recommendedActions),
    scan.aiSummary || null,
    scan.id,
    scan.userId
  );
  return scan;
}

export function updateScanAiSummary(scanId: string, userId: string, aiSummary: string): void {
  db.prepare(`UPDATE scans SET ai_summary = ? WHERE id = ? AND user_id = ?`).run(
    aiSummary,
    scanId,
    userId
  );
}

function rowToScan(row: Record<string, unknown>): ScanRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectName: String(row.project_name),
    sourceType: row.source_type as ScanRecord['sourceType'],
    sourceRef: String(row.source_ref),
    riskScore: Number(row.risk_score),
    deploymentStatus: row.deployment_status as DeploymentReadiness,
    deploymentReason: String(row.deployment_reason),
    filesScanned: Number(row.files_scanned),
    dependenciesScanned: Number(row.dependencies_scanned),
    checksPerformed: Number(row.checks_performed),
    durationMs: Number(row.duration_ms),
    severityCounts: JSON.parse(String(row.severity_counts_json)) as SeverityCounts,
    healthIndicators: JSON.parse(String(row.health_json)) as HealthIndicator[],
    findings: JSON.parse(String(row.findings_json)) as Finding[],
    dependencies: JSON.parse(String(row.dependencies_json)) as DependencyNode[],
    recommendedActions: JSON.parse(String(row.recommended_actions_json)) as string[],
    aiSummary: row.ai_summary ? String(row.ai_summary) : undefined,
    createdAt: String(row.created_at),
  };
}

export function getScansByUser(userId: string): ScanRecord[] {
  const rows = db
    .prepare(`SELECT * FROM scans WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as Record<string, unknown>[];
  return rows.map(rowToScan);
}

export function getScanByIdForUser(scanId: string, userId: string): ScanRecord | null {
  const row = db
    .prepare(`SELECT * FROM scans WHERE id = ? AND user_id = ?`)
    .get(scanId, userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return rowToScan(row);
}

export function deleteScanByIdForUser(scanId: string, userId: string): boolean {
  const result = db.prepare(`DELETE FROM scans WHERE id = ? AND user_id = ?`).run(scanId, userId);
  return Number(result.changes || 0) > 0;
}

export function ensureDemoUser(): UserProfile {
  const demoEmail = 'alex.mercer@securedeploy.dev';
  const existing = findUserByEmail(demoEmail);
  if (existing) {
    return {
      id: existing.id,
      name: existing.name,
      email: existing.email,
      role: existing.role,
      organization: existing.organization,
      createdAt: existing.createdAt,
    };
  }
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const unusableHash = hashPassword(crypto.randomBytes(24).toString('hex'));
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, organization, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    'Alex Mercer',
    demoEmail,
    unusableHash,
    'Lead DevSecOps Engineer',
    'FinLedger Cloud',
    createdAt
  );
  return {
    id,
    name: 'Alex Mercer',
    email: demoEmail,
    role: 'Lead DevSecOps Engineer',
    organization: 'FinLedger Cloud',
    createdAt,
  };
}
