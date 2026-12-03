import type {
  ChatTurn,
  CycloneDxBom,
  Finding,
  RiskPolicyRules,
  ScanRecord,
  SecurityReportPayload,
  UserPreferences,
  UserProfile,
} from '../types';

// Keep auth token strictly in memory (never in localStorage or sessionStorage).
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('Network connection error. Please check your connection and retry.');
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const api = {
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    role?: string;
    organization?: string;
  }) =>
    requestJson<{ token: string; user: UserProfile; preferences: UserPreferences }>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: UserProfile; preferences: UserPreferences }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  loginDemo: () =>
    requestJson<{ token: string; user: UserProfile; preferences: UserPreferences }>(
      '/api/auth/demo',
      {
        method: 'POST',
      }
    ),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateProfile: (payload: { name: string; role: string; organization: string }) =>
    requestJson<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    requestJson<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forgotPassword: (email: string) =>
    requestJson<{ message: string; sandboxVerificationCode?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    ),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    requestJson<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPreferences: () => requestJson<{ preferences: UserPreferences }>('/api/preferences'),

  updatePreferences: (prefs: Partial<UserPreferences>) =>
    requestJson<{ preferences: UserPreferences }>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  getPolicy: () => requestJson<{ policy: RiskPolicyRules }>('/api/policy'),

  updatePolicy: (policy: RiskPolicyRules) =>
    requestJson<{ policy: RiskPolicyRules; scans: ScanRecord[] }>('/api/policy', {
      method: 'PUT',
      body: JSON.stringify(policy),
    }),

  listScans: () => requestJson<{ scans: ScanRecord[] }>('/api/scans'),

  getScan: (id: string) => requestJson<{ scan: ScanRecord }>(`/api/scans/${encodeURIComponent(id)}`),

  deleteScan: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getReport: (id: string) =>
    requestJson<{ report: SecurityReportPayload }>(`/api/scans/${encodeURIComponent(id)}/report`),

  getSbom: (id: string) =>
    requestJson<{ sbom: CycloneDxBom }>(`/api/scans/${encodeURIComponent(id)}/sbom`),

  updateFindingStatus: (scanId: string, findingId: string, status: Finding['status']) =>
    requestJson<{ scan: ScanRecord }>(
      `/api/scans/${encodeURIComponent(scanId)}/findings/${encodeURIComponent(findingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    ),

  suppressFinding: (
    scanId: string,
    findingId: string,
    suppressionType: 'False Positive' | 'Ignore for Project',
    reason: string
  ) =>
    requestJson<{ scan: ScanRecord }>(
      `/api/scans/${encodeURIComponent(scanId)}/findings/${encodeURIComponent(findingId)}/suppress`,
      {
        method: 'POST',
        body: JSON.stringify({ suppressionType, reason }),
      }
    ),

  restoreFinding: (scanId: string, findingId: string) =>
    requestJson<{ scan: ScanRecord }>(
      `/api/scans/${encodeURIComponent(scanId)}/findings/${encodeURIComponent(findingId)}/restore`,
      {
        method: 'POST',
      }
    ),

  evaluatePolicy: (scanId: string, rules: RiskPolicyRules) =>
    requestJson<{
      evaluation: { status: ScanRecord['deploymentStatus']; reason: string };
      policy: RiskPolicyRules;
    }>(`/api/scans/${encodeURIComponent(scanId)}/evaluate-policy`, {
      method: 'POST',
      body: JSON.stringify(rules),
    }),

  scanZip: (file: File, projectName?: string) => {
    const formData = new FormData();
    formData.append('projectZip', file);
    if (projectName?.trim()) {
      formData.append('projectName', projectName.trim());
    }
    return requestJson<{ scan: ScanRecord }>('/api/scans/zip', {
      method: 'POST',
      body: formData,
    });
  },

  scanGithub: (repoUrl: string) =>
    requestJson<{ scan: ScanRecord }>('/api/scans/github', {
      method: 'POST',
      body: JSON.stringify({ repoUrl }),
    }),

  scanDemo: (variant: 'vulnerable' | 'hardened' = 'vulnerable') =>
    requestJson<{ scan: ScanRecord }>('/api/scans/demo', {
      method: 'POST',
      body: JSON.stringify({ variant }),
    }),

  generateScanSummary: (scanId: string) =>
    requestJson<{ aiSummary: string }>('/api/ai/scan-summary', {
      method: 'POST',
      body: JSON.stringify({ scanId }),
    }),

  askSecurityAssistant: (payload: {
    scanId: string;
    message: string;
    history: ChatTurn[];
    focusedFindingId?: string;
  }) =>
    requestJson<{ reply: string }>('/api/ai/security-assistant', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askSupportChat: (payload: { message: string; history: ChatTurn[] }) =>
    requestJson<{ reply: string }>('/api/ai/support-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
