import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Search,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Keyboard,
  Volume2,
  Loader2,
  ExternalLink,
  Download,
  Lightbulb,
  Copy,
  Check,
  History,
  X,
} from 'lucide-react';
import './App.css';
import { ComplianceAndHistory } from './components/ComplianceAndHistory';
import { LegalModal, type LegalDocKey } from './components/LegalModal';
import { PricingModal } from './components/PricingModal';

interface AccessibilityIssue {
  id: string;
  persona: string;
  wcag_ref: string;
  priority_score: number;
  selector: string;
  description: string;
  suggested_fix: string;
}

interface ScanReport {
  id: string;
  target_url: string;
  status: string;
  overall_score: number | null;
  persona_summary: Record<string, string> | null;
  issues: AccessibilityIssue[];
}

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000';

const PERSONA_META: Record<
  string,
  { title: string; icon: typeof Eye; passNote: string; failNote: string }
> = {
  low_vision: {
    title: 'Low Vision',
    icon: Eye,
    passNote: 'Contrast ratios and scalable layout checks passed.',
    failNote: 'Contrast or visual legibility barriers detected.',
  },
  keyboard_only: {
    title: 'Keyboard Only',
    icon: Keyboard,
    passNote: 'Focus sequence and interactive navigation validated.',
    failNote: 'Keyboard focus or tab-order barriers detected.',
  },
  screen_reader: {
    title: 'Screen Reader',
    icon: Volume2,
    passNote: 'Semantic landmarks and non-text labels verified.',
    failNote: 'Missing alternative text or semantic labels detected.',
  },
};

export default function App() {
  const [url, setUrl] = useState('https://example.com/');
  const [loading, setLoading] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [personaFilter, setPersonaFilter] = useState<string>('all');
  const [copiedIssueId, setCopiedIssueId] = useState<string | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [latestScanId, setLatestScanId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocKey | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);

  useEffect(() => {
    if (!historyOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setHistoryOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyOpen]);

  async function handleScanSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    setError(null);
    setReport(null);
    setLoading(true);
    setPersonaFilter('all');
    setStatusAnnouncement(`Running WCAG 2.2 AA accessibility audit for ${trimmedUrl}...`);

    try {
      const createRes = await fetch(`${API_BASE}/api/scans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.detail || `Scan failed (HTTP ${createRes.status})`);
      }

      if (createData?.scan_id) {
        setLatestScanId(createData.scan_id);
        setScanCount((prev) => prev + 1);
      }

      const reportRes = await fetch(`${API_BASE}/api/scans/${createData.scan_id}`);
      const reportData: ScanReport = await reportRes.json();
      if (!reportRes.ok) {
        throw new Error(`Could not load report (HTTP ${reportRes.status})`);
      }

      setReport(reportData);
      setStatusAnnouncement(
        `Audit complete for ${reportData.target_url}. Overall score ${
          reportData.overall_score ?? 'unavailable'
        }, ${reportData.issues.length} issue${reportData.issues.length === 1 ? '' : 's'} found.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected error while scanning';
      setError(message);
      setStatusAnnouncement(`Audit failed: ${message}`);
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `accessibility-report-${report.id.slice(0, 8)}.json`;
    link.click();
    URL.revokeObjectURL(downloadUrl);
  }

  async function handleCopySelector(issueId: string, selector: string) {
    try {
      await navigator.clipboard.writeText(selector);
      setCopiedIssueId(issueId);
      setTimeout(() => setCopiedIssueId(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked by browser permissions
    }
  }

  const filteredIssues = report
    ? report.issues.filter((issue) => personaFilter === 'all' || issue.persona === personaFilter)
    : [];

  const score = report?.overall_score ?? 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (Math.min(Math.max(score, 0), 100) / 100) * circumference;
  const scoreColor = score >= 90 ? '#15803d' : score >= 70 ? '#b45309' : '#b91c1c';
  const scoreLabel =
    report?.overall_score === null
      ? 'PENDING'
      : score >= 90
      ? 'COMPLIANT'
      : score >= 70
      ? 'NEEDS ATTENTION'
      : 'CRITICAL ISSUES';

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusAnnouncement}
      </div>

      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1>Universal Digital Accessibility Intelligence</h1>
              <p>WCAG 2.2 AA Persona Auditing Platform</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setPricingOpen(true)}
              className="export-btn"
            >
              <span>Pricing</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-expanded={historyOpen}
              aria-controls="history-drawer"
              className="export-btn"
            >
              <History size={16} aria-hidden="true" />
              <span>History{scanCount > 0 ? ` (${scanCount})` : ''}</span>
            </button>
            <span className="standard-badge">WCAG 2.2 AA • ISO/IEC 40500</span>
          </div>
        </div>
      </header>

      <main id="main-content" className="container" tabIndex={-1}>
        <section className="card scan-card" aria-labelledby="audit-heading">
          <div className="scan-card-header">
            <h2 id="audit-heading">Run Accessibility Audit</h2>
            <p>
              Evaluate live web pages across Low Vision, Keyboard Only, and Screen Reader personas.
            </p>
          </div>

          <form onSubmit={handleScanSubmit} className="scan-form" aria-busy={loading}>
            <div className="input-wrapper">
              <label htmlFor="target-url-input" className="sr-only">
                Target website URL
              </label>
              <Search size={18} className="input-icon" aria-hidden="true" />
              <input
                id="target-url-input"
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/"
                disabled={loading}
              />
            </div>
            <button type="submit" className="primary-btn" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" aria-hidden="true" />
                  <span>Auditing...</span>
                </>
              ) : (
                <>
                  <Search size={18} aria-hidden="true" />
                  <span>Run New Audit</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="alert error-alert" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {report && (
          <section className="results-stack" aria-label="Audit Results">
            <div className="overview-grid">
              <div className="card target-card">
                <div className="target-card-top">
                  <span className="eyebrow">TARGET URL</span>
                  <span
                    className={`status-pill ${
                      report.status.toLowerCase() === 'completed' ? 'completed' : 'other'
                    }`}
                  >
                    {report.status.toUpperCase()}
                  </span>
                </div>

                <div className="target-link">
                  <strong>{report.target_url}</strong>
                  <a
                    href={report.target_url}
                    target="_blank"
                    rel="noreferrer"
                    className="external-link-btn"
                    aria-label={`Open ${report.target_url} in a new tab`}
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                </div>

                <span className="meta">Scan ID: {report.id}</span>

                <div className="target-actions">
                  <button type="button" onClick={handleDownloadJson} className="export-btn">
                    <Download size={16} aria-hidden="true" />
                    <span>Download JSON Report</span>
                  </button>
                </div>
              </div>

              <div className="card score-card">
                <div
                  className="gauge-wrapper"
                  role="img"
                  aria-label={`Overall accessibility score ${
                    report.overall_score ?? 'pending'
                  } out of 100, ${scoreLabel}`}
                >
                  <svg width="136" height="136" viewBox="0 0 136 136" aria-hidden="true">
                    <circle
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="9"
                    />
                    <circle
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke={scoreColor}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                      transform="rotate(-90 68 68)"
                    />
                  </svg>
                  <div className="gauge-center" aria-hidden="true">
                    <span className="score-number">{report.overall_score ?? '—'}</span>
                    <span className="score-sub">Overall Score</span>
                  </div>
                </div>
                <span className="score-verdict" style={{ color: scoreColor }}>
                  {scoreLabel}
                </span>
              </div>
            </div>

            {report.persona_summary && (
              <section aria-label="Persona Evaluation Summary" className="persona-grid">
                {Object.entries(report.persona_summary).map(([key, status]) => {
                  const meta = PERSONA_META[key] ?? {
                    title: key.replace(/_/g, ' '),
                    icon: CheckCircle2,
                    passNote: 'All persona checks passed.',
                    failNote: 'Accessibility barriers detected.',
                  };
                  const Icon = meta.icon;
                  const passed = status.toLowerCase() === 'pass';

                  return (
                    <article
                      key={key}
                      className={`card persona-tile ${passed ? 'pass' : 'fail'}`}
                    >
                      <div className="persona-top">
                        <div className="persona-title">
                          <Icon size={18} className="persona-icon" aria-hidden="true" />
                          <h3>{meta.title}</h3>
                        </div>
                        <span className={`persona-badge ${passed ? 'pass' : 'fail'}`}>
                          {passed ? 'PASS' : 'NEEDS WORK'}
                        </span>
                      </div>
                      <p className="persona-note">
                        {passed ? meta.passNote : meta.failNote}
                      </p>
                    </article>
                  );
                })}
              </section>
            )}

            <section className="card issues-card" aria-labelledby="issues-heading">
              <div className="issues-header">
                <h3 id="issues-heading">
                  Accessibility Issues ({filteredIssues.length}
                  {personaFilter !== 'all' ? ` of ${report.issues.length}` : ''})
                </h3>
                {report.issues.length > 0 && (
                  <div className="filter-bar" role="group" aria-label="Filter issues by persona">
                    {(['all', 'low_vision', 'keyboard_only', 'screen_reader'] as const).map(
                      (key) => {
                        const count =
                          key === 'all'
                            ? report.issues.length
                            : report.issues.filter((i) => i.persona === key).length;
                        const active = personaFilter === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPersonaFilter(key)}
                            className={`filter-chip ${active ? 'active' : ''}`}
                          >
                            {key === 'all' ? 'All' : PERSONA_META[key]?.title ?? key} ({count})
                          </button>
                        );
                      }
                    )}
                  </div>
                )}
              </div>

              {filteredIssues.length === 0 ? (
                <div className="empty-state">
                  <CheckCircle2 size={22} aria-hidden="true" />
                  <span>
                    {report.issues.length === 0
                      ? 'No accessibility issues detected for this scan.'
                      : 'No issues match the selected persona filter.'}
                  </span>
                </div>
              ) : (
                <div className="issues-list">
                  {filteredIssues.map((issue) => {
                    const highPriority = issue.priority_score >= 80;
                    const trimmedSelector = issue.selector?.trim() ?? '';
                    const isCopied = copiedIssueId === issue.id;

                    return (
                      <article key={issue.id} className="issue-item">
                        <div className="issue-top">
                          <div className="issue-tags">
                            <span className="wcag-badge">{issue.wcag_ref}</span>
                            <span className="persona-tag">{issue.persona}</span>
                          </div>
                          <span
                            className={`priority-pill ${highPriority ? 'high' : 'medium'}`}
                          >
                            Priority: {issue.priority_score} ({highPriority ? 'High' : 'Medium'})
                          </span>
                        </div>

                        <p className="issue-desc">{issue.description}</p>

                        {trimmedSelector && (
                          <div className="selector-block">
                            <div className="selector-header">
                              <span className="block-label">Target Selector</span>
                              <button
                                type="button"
                                className="copy-btn"
                                onClick={() => handleCopySelector(issue.id, trimmedSelector)}
                                aria-label={`Copy selector ${trimmedSelector}`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check size={14} aria-hidden="true" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={14} aria-hidden="true" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <code className="selector-code">{trimmedSelector}</code>
                          </div>
                        )}

                        <div className="fix-callout">
                          <Lightbulb size={16} className="fix-icon" aria-hidden="true" />
                          <p className="issue-fix">
                            <strong>Suggested Fix:</strong> {issue.suggested_fix}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </section>
        )}
      </main>

      {historyOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={() => setHistoryOpen(false)}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.5)',
            }}
          />
          <aside
            id="history-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Compliance and Scan History"
            style={{
              position: 'relative',
              zIndex: 10,
              width: 'min(540px, 100vw)',
              height: '100%',
              backgroundColor: '#ffffff',
              overflowY: 'auto',
              padding: '1.25rem',
              boxShadow: '-12px 0 32px rgba(15, 23, 42, 0.18)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Compliance & Scan History</h2>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="export-btn"
                aria-label="Close history drawer"
              >
                <X size={16} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>
            <ComplianceAndHistory
              refreshTrigger={scanCount}
              selectedScanId={latestScanId}
            />
          </aside>
        </div>
      )}

      <footer
        style={{
          marginTop: '2rem',
          padding: '1.25rem',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          fontSize: '0.85rem',
          color: '#475569',
        }}
      >
        <span>© 2026 Pranali Mahadev Gade • Universal Digital Accessibility Intelligence</span>
        <nav aria-label="Legal links" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {(['license', 'privacy', 'terms', 'refund'] as LegalDocKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setLegalDoc(key)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: '#2563eb',
                cursor: 'pointer',
                fontSize: '0.85rem',
                textDecoration: 'underline',
              }}
            >
              {key === 'license'
                ? 'License'
                : key === 'privacy'
                ? 'Privacy Policy'
                : key === 'terms'
                ? 'Terms'
                : 'Refund Policy'}
            </button>
          ))}
        </nav>
      </footer>

      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} />
      <PricingModal
        open={pricingOpen}
        onClose={() => setPricingOpen(false)}
        onSelectFree={() => {
          setPricingOpen(false);
          document.getElementById('target-url-input')?.focus();
        }}
      />
    </div>
  );
}