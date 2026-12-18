import { useEffect, useMemo, useState } from 'react';
import { History, ShieldCheck, CheckCircle2, XCircle, Clock } from 'lucide-react';
import {
  fetchScanHistory,
  fetchScanReport,
  type ScanHistoryItem,
  type ScanReport,
} from '../api/auditApi';

interface Props {
  selectedScanId?: string | null;
  refreshTrigger?: number;
}

type StatusFilter = 'all' | 'completed' | 'failed';

export function ComplianceAndHistory({ selectedScanId, refreshTrigger = 0 }: Props) {
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(selectedScanId ?? null);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedScanId) {
      setActiveId(selectedScanId);
    }
  }, [selectedScanId]);

  useEffect(() => {
    let cancelled = false;
    setLoadingHistory(true);
    setError(null);

    fetchScanHistory()
      .then((items) => {
        if (cancelled) return;
        setHistory(items);
        if (items.length === 0) {
          setActiveId(null);
          setReport(null);
        } else if (!activeId || !items.some((i) => i.id === activeId)) {
          setActiveId(selectedScanId ?? items[0].id);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedScanId, refreshTrigger]);

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    setLoadingReport(true);
    setError(null);

    fetchScanReport(activeId)
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingReport(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeId, refreshTrigger]);

  const filteredHistory = useMemo(() => {
    if (statusFilter === 'all') return history;
    return history.filter((item) => item.status.toLowerCase() === statusFilter);
  }, [history, statusFilter]);

  function getScoreTone(score: number | null) {
    if (score === null || score === undefined) return 'score-na';
    if (score >= 90) return 'score-high';
    if (score >= 70) return 'score-mid';
    return 'score-low';
  }

  function renderStatusBadge(status: string) {
    const normalized = status.toLowerCase();
    if (normalized === 'completed') {
      return (
        <span className="history-status completed">
          <CheckCircle2 size={13} aria-hidden="true" />
          Completed
        </span>
      );
    }
    if (normalized === 'failed') {
      return (
        <span className="history-status failed">
          <XCircle size={13} aria-hidden="true" />
          Failed
        </span>
      );
    }
    return (
      <span className="history-status pending">
        <Clock size={13} aria-hidden="true" />
        {status}
      </span>
    );
  }

  return (
    <div className="history-compliance-wrap">
      {error && (
        <div className="alert error-alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="history-panel" aria-labelledby="recent-history-heading">
        <div className="panel-header">
          <div className="panel-title-group">
            <History size={18} aria-hidden="true" />
            <div>
              <h2 id="recent-history-heading">Recent Scan History</h2>
              <p className="panel-subtitle">
                Select a scan to inspect its compliance matrix and accessibility report.
              </p>
            </div>
          </div>

          {history.length > 0 && (
            <div className="filter-bar" role="group" aria-label="Filter history by status">
              {(['all', 'completed', 'failed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={statusFilter === tab}
                  onClick={() => setStatusFilter(tab)}
                  className={`filter-chip ${statusFilter === tab ? 'active' : ''}`}
                >
                  {tab === 'all' ? `All (${history.length})` : tab[0].toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
          )}
        </div>

        {loadingHistory ? (
          <p className="panel-muted">Loading scan history...</p>
        ) : filteredHistory.length === 0 ? (
          <p className="panel-muted">No scans match this view yet.</p>
        ) : (
          <div className="history-list" role="list">
            {filteredHistory.map((item) => {
              const isSelected = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="listitem"
                  aria-pressed={isSelected}
                  onClick={() => setActiveId(item.id)}
                  className={`history-row ${isSelected ? 'selected' : ''}`}
                >
                  <div className="history-row-main">
                    <span className="history-url">{item.target_url}</span>
                    <span className="history-id">ID: {item.id.slice(0, 8)}</span>
                  </div>

                  <div className="history-row-meta">
                    <span className={`history-score ${getScoreTone(item.overall_score)}`}>
                      Score: {item.overall_score ?? 'N/A'}
                    </span>
                    {renderStatusBadge(item.status)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="compliance-panel" aria-labelledby="compliance-summary-heading">
        <div className="panel-header">
          <div className="panel-title-group">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <h2 id="compliance-summary-heading">Compliance Summary</h2>
              <p className="panel-subtitle">
                Standards mapping across WCAG 2.2 AA, Section 508, and EN 301 549 / EAA.
              </p>
            </div>
          </div>
        </div>

        {loadingReport ? (
          <p className="panel-muted">Loading compliance summary...</p>
        ) : !report?.compliance_summary ? (
          <p className="panel-muted">Select a completed scan to inspect standard mappings.</p>
        ) : (
          <div className="compliance-body">
            <div className="compliance-meta-strip">
              <div className="compliance-meta-item">
                <span className="meta-label">Overall Conformance</span>
                <strong className="meta-value">{report.compliance_summary.overall_conformance}</strong>
              </div>
              <div className="compliance-meta-item">
                <span className="meta-label">Standards</span>
                <strong className="meta-value">
                  {report.compliance_summary.standards.join(' • ')}
                </strong>
              </div>
            </div>

            <div className="compliance-table-wrap">
              <table className="compliance-table">
                <thead>
                  <tr>
                    <th scope="col">WCAG 2.2 AA</th>
                    <th scope="col">Section 508</th>
                    <th scope="col">EN 301 549 / EAA</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.compliance_summary.criteria_breakdown.map((row, idx) => (
                    <tr key={`${row.wcag_criterion}-${row.section_508}-${idx}`}>
                      <td><code>{row.wcag_criterion}</code></td>
                      <td>{row.section_508}</td>
                      <td>{row.eaa_en301549}</td>
                      <td>
                        <span
                          className={`conformance-pill ${
                            row.status.toLowerCase().includes('does not') ? 'fail' : 'pass'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}