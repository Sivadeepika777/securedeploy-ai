import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Finding, ScanRecord } from '../types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets to use the AI Security Assistant.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

const UNAVAILABLE_AI_MESSAGE =
  'AI Assistant is temporarily unavailable. Please check the AI configuration and try again.';

function formatFriendlyGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (
    raw.includes('GEMINI_API_KEY is not configured') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429') ||
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand')
  ) {
    return new Error(UNAVAILABLE_AI_MESSAGE);
  }
  return new Error(UNAVAILABLE_AI_MESSAGE);
}

async function generateWithRetry(params: {
  contents: string;
  systemInstruction: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', delayMs: 0 },
    { model: 'gemini-4-hydrogen', delayMs: 650 },
    { model: 'gemini-3.1-flash-lite', delayMs: 900 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient) {
        throw formatFriendlyGeminiError(err);
      }
    }
  }

  throw formatFriendlyGeminiError(lastError);
}

function buildScanContextSummary(
  scan: ScanRecord,
  focusedFinding?: Finding | null,
  recentScans?: Array<{
    id: string;
    projectName: string;
    riskScore: number;
    deploymentStatus: string;
    critical: number;
    high: number;
    createdAt: string;
  }>
): string {
  const activeFindings = scan.findings.filter((f) => !f.suppressed);
  const findingsCompact = activeFindings.slice(0, 30).map((f) => ({
    id: f.id,
    title: f.title,
    severity: f.severity,
    category: f.category,
    file: f.file,
    line: f.line,
    detectedIssue: f.detectedIssue,
    whyDangerous: f.whyDangerous,
    potentialImpact: f.potentialImpact,
    recommendedFix: f.recommendedFix,
    priority: f.priority,
    priorityRank: f.priorityRank,
    priorityReason: f.priorityReason,
    status: f.status,
    reference: f.reference,
  }));

  const depsCompact = scan.dependencies
    .filter((d) => d.relationship === 'direct' || d.relationship === 'transitive')
    .map((d) => ({
      name: d.name,
      version: d.version,
      ecosystem: d.ecosystem,
      relationship: d.relationship,
      status: d.status,
      severity: d.severity,
      vulnerabilityCount: d.vulnerabilityCount,
      advisories: d.advisories,
      fixedVersion: d.fixedVersion,
    }));

  return JSON.stringify(
    {
      projectName: scan.projectName,
      sourceType: scan.sourceType,
      sourceRef: scan.sourceRef,
      scanTimestamp: scan.createdAt,
      riskScore: scan.riskScore,
      deploymentStatus: scan.deploymentStatus,
      deploymentReason: scan.deploymentReason,
      filesScanned: scan.filesScanned,
      dependenciesScanned: scan.dependenciesScanned,
      checksPerformed: scan.checksPerformed,
      severityCounts: scan.severityCounts,
      healthIndicators: scan.healthIndicators,
      recommendedActions: scan.recommendedActions,
      focusedFinding: focusedFinding || null,
      findings: findingsCompact,
      dependencies: depsCompact,
      recentScanHistory: recentScans || [],
    },
    null,
    2
  );
}

export async function askSecurityAssistant(params: {
  scan: ScanRecord;
  message: string;
  history?: ChatTurn[];
  focusedFindingId?: string;
  recentScans?: Array<{
    id: string;
    projectName: string;
    riskScore: number;
    deploymentStatus: string;
    critical: number;
    high: number;
    createdAt: string;
  }>;
}): Promise<string> {
  const focusedFinding = params.focusedFindingId
    ? params.scan.findings.find((f) => f.id === params.focusedFindingId) || null
    : null;

  const scanContext = buildScanContextSummary(params.scan, focusedFinding, params.recentScans);

  const focusedInstructions = focusedFinding
    ? `\nWhen explaining the focused finding (${focusedFinding.title} in ${focusedFinding.file}${focusedFinding.line ? `, line ${focusedFinding.line}` : ''}), structure your response clearly with:
1. What the issue means & Why it happened
2. Why it is dangerous (Risk & Possible impact)
3. Recommended fix (practical steps)
4. Example secure approach (safe configuration/code pattern without modifying user files automatically)
5. Verification steps & Recommended security practice\n`
    : '';

  const systemInstruction = `You are the SecureDeploy AI Security Assistant, an expert DevSecOps engineer helping a developer understand their pre-deployment scan results.

STRICT GROUNDING RULES:
1. Base every answer ONLY on the verified scan results JSON provided below.
2. NEVER invent vulnerabilities, CVE IDs, file names, line numbers, dependencies, or scores that are not in the scan results.
3. If the user asks about something not present in the scan, explicitly state that the current scan did not detect or cover that item.
4. Keep explanations practical, clear, and developer-friendly.
5. End with a brief reminder that AI remediation suggestions should be reviewed by an engineer before applying them to production.
${focusedInstructions}
CURRENT PROJECT SCAN CONTEXT:
${scanContext}`;

  const conversationLines = (params.history || [])
    .slice(-10)
    .map((turn) => `${turn.role === 'user' ? 'Developer' : 'Assistant'}: ${turn.content}`)
    .join('\n\n');

  const prompt = conversationLines
    ? `${conversationLines}\n\nDeveloper: ${params.message}`
    : params.message;

  return generateWithRetry({ contents: prompt, systemInstruction });
}

export async function generateScanAiSummary(scan: ScanRecord): Promise<string> {
  const scanContext = buildScanContextSummary(scan);
  const systemInstruction = `You are SecureDeploy AI. Write a concise, scannable "Security Overview" summary of the project's pre-deployment scan results.
Rules:
- Mention the exact Security Score (${scan.riskScore}/100) and deployment status (${scan.deploymentStatus}).
- List up to 3 top risk groups based ONLY on actual findings in the JSON (never invent findings).
- Give 1 concrete "Recommended action:" sentence prioritizing the highest-risk category.
- Keep the entire response under 110 words in plain readable prose/numbered list.`;

  return generateWithRetry({
    contents: `Summarize this pre-deployment scan:\n${scanContext}`,
    systemInstruction,
  });
}

export async function askSupportAssistant(params: {
  message: string;
  history?: ChatTurn[];
}): Promise<string> {
  const systemInstruction = `You are the SecureDeploy AI Support Specialist. Help developers and judges understand:
- How SecureDeploy AI works (One-Click Pre-Deployment Scanner with 6 modular engines: Secret Scanner, Dependency Scanner, Configuration Scanner, Code/Misconfiguration Scanner, Docker Scanner, Infrastructure/IaC Scanner).
- How Risk Scores (0-100), SBOM (CycloneDX 1.5), Custom Security Policies, Suppression/False Positives, and Deployment Readiness gates (READY TO DEPLOY, REVIEW BEFORE DEPLOYMENT, DEPLOYMENT BLOCKED) work.
- Supported inputs: ZIP archive upload (up to 15 MB), public GitHub repository URLs, and Demo Mode.
- Be accurate, concise, and practical. State clearly that SecureDeploy AI provides automated pre-deployment recommendations rather than a guarantee of complete cybersecurity.`;

  const conversationLines = (params.history || [])
    .slice(-10)
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Support'}: ${turn.content}`)
    .join('\n\n');

  const prompt = conversationLines
    ? `${conversationLines}\n\nUser: ${params.message}`
    : params.message;

  return generateWithRetry({ contents: prompt, systemInstruction });
}
