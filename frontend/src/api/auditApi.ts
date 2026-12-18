const API_BASE =
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000";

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

export interface ScanReport {
  id: string;
  target_url: string;
  status: string;
  overall_score: number | null;
  persona_summary: string | null;
  compliance_summary: ComplianceSummary;
  issues: Array<{
    id: string;
    persona: string;
    wcag_ref: string;
    priority_score: number;
    selector: string;
    description: string;
    suggested_fix: string;
  }>;
}

export async function fetchScanHistory(limit = 20): Promise<ScanHistoryItem[]> {
  const res = await fetch(`${API_BASE}/api/scans?limit=${limit}`);
  if (!res.ok) throw new Error(`Failed to load scan history (${res.status})`);
  return res.json();
}

export async function fetchScanReport(scanId: string): Promise<ScanReport> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}`);
  if (!res.ok) throw new Error(`Failed to load scan report (${res.status})`);
  return res.json();
}