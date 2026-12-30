const rawApiBase =
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000";

const API_BASE = rawApiBase.replace(/\/+$/, "");
const DEFAULT_TIMEOUT_MS = 120_000;

export interface ScanHistoryItem {
  id: string;
  target_url: string;
  status: string;
  overall_score: number | null;
  persona_summary: string | null;
}

export interface CriterionStatus {
  wcag_criterion: string;
  section_508: string;
  eaa_en301549: string;
  status: "Supports" | "Does Not Support" | string;
}

export interface ComplianceSummary {
  standards: string[];
  overall_conformance: string;
  criteria_breakdown: CriterionStatus[];
}

export interface ScanIssue {
  id: string;
  persona: string;
  wcag_ref: string;
  priority_score: number;
  selector: string;
  description: string;
  suggested_fix: string;
}

export interface ScanReport {
  id: string;
  target_url: string;
  status: string;
  overall_score: number | null;
  persona_summary: string | null;
  compliance_summary: ComplianceSummary | null;
  issues: ScanIssue[];
}

export interface StartScanRequest {
  target_url: string;
  standards?: string[];
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });

    const rawText = await res.text();
    if (!res.ok) {
      let detail = rawText;
      try {
        const parsed = JSON.parse(rawText) as { detail?: string; message?: string };
        detail = parsed.detail || parsed.message || rawText;
      } catch {
        // Keep plain text body if not JSON
      }
      throw new Error(
        `API request failed (${res.status} ${res.statusText})${detail ? `: ${detail}` : ""}`
      );
    }

    if (!rawText) {
      return {} as T;
    }

    return JSON.parse(rawText) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s (${path})`);
    }
    if (err instanceof TypeError) {
      throw new Error(`Network or CORS error reaching ${API_BASE}${path}`);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function startScan(payload: StartScanRequest): Promise<ScanReport> {
  const normalizedUrl = payload.target_url.trim();
  if (!normalizedUrl) {
    throw new Error("Target URL is required to start a scan.");
  }

  const report = await requestJson<ScanReport>("/api/scans", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      target_url: normalizedUrl,
    }),
  });

  return {
    ...report,
    issues: Array.isArray(report.issues) ? report.issues : [],
  };
}

export async function fetchScanHistory(limit = 20): Promise<ScanHistoryItem[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const data = await requestJson<ScanHistoryItem[]>(`/api/scans?limit=${safeLimit}`);
  return Array.isArray(data) ? data : [];
}

export async function fetchScanReport(scanId: string): Promise<ScanReport> {
  const cleanedId = scanId.trim();
  if (!cleanedId) {
    throw new Error("Scan ID is required.");
  }

  const report = await requestJson<ScanReport>(
    `/api/scans/${encodeURIComponent(cleanedId)}`
  );

  return {
    ...report,
    issues: Array.isArray(report.issues) ? report.issues : [],
  };
}