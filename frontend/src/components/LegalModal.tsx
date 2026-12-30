import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type LegalDocKey = 'license' | 'privacy' | 'terms' | 'refund';

interface LegalModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

const LEGAL_DOCS: Record<LegalDocKey, { title: string; updated: string; sections: { heading: string; body: string }[] }> = {
  license: {
    title: 'Software License / Terms of Use Agreement',
    updated: 'Copyright © 2026 Pranali Mahadev Gade. All rights reserved.',
    sections: [
      {
        heading: 'Limited License',
        body: 'You are granted a limited, non-exclusive, non-transferable license to access and use the platform according to your plan (Free or Pro).',
      },
      {
        heading: 'Authorized Scanning Only',
        body: 'You may only submit URLs that you own or have explicit permission to audit.',
      },
      {
        heading: 'Restrictions',
        body: 'You may not abuse rate limits, attempt to bypass SSRF/security controls, scrape or disrupt the service, or resell access without permission.',
      },
      {
        heading: 'No Legal Guarantee',
        body: 'Automated WCAG 2.2 AA, Section 508, and EN 301 549 / EAA mappings assist technical remediation and do not constitute formal legal certification or legal advice.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Effective Date: December 2026',
    sections: [
      {
        heading: '1. Information Collected',
        body: 'We store submitted target URLs, scan results, issue records, and compliance summaries in our database to show your scan history and reports. If you subscribe to a paid plan, we store account/billing identifiers needed for access and support; payment card details are handled by our payment gateway.',
      },
      {
        heading: '2. How Information Is Used',
        body: 'To run requested accessibility audits, display scan history and compliance reports, enforce rate limits and security protections, and provide support.',
      },
      {
        heading: '3. Data Retention & Deletion',
        body: 'You may request deletion of your scan records or account data by contacting our support email.',
      },
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    updated: 'Effective Date: December 2026',
    sections: [
      {
        heading: '1. Service Availability',
        body: 'We aim for high reliability across our backend and frontend hosting, though maintenance, third-party site blocks, or timeouts on slow target pages may occasionally affect scans.',
      },
      {
        heading: '2. Acceptable Use',
        body: 'Automated scanning must not target internal/private networks or be used for denial-of-service or unauthorized probing.',
      },
      {
        heading: '3. Limitation of Liability',
        body: 'The platform is provided "as is" without warranties of uninterrupted availability or complete coverage of every manual accessibility check.',
      },
    ],
  },
  refund: {
    title: 'Refund Policy',
    updated: 'Effective Date: December 2026',
    sections: [
      {
        heading: 'Initial Subscriptions',
        body: 'We offer a 7-day refund on initial monthly subscriptions if the auditing service fails to work as described and our support team cannot resolve the issue.',
      },
      {
        heading: 'Renewals',
        body: 'Renewal charges are non-refundable once a billing cycle begins unless required by applicable law.',
      },
    ],
  },
};

export function LegalModal({ docKey, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!docKey) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [docKey, onClose]);

  if (!docKey) return null;
  const doc = LEGAL_DOCS[docKey];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        onClick={onClose}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        style={{
          position: 'relative',
          zIndex: 10,
          width: 'min(640px, 100%)',
          maxHeight: '85vh',
          overflowY: 'auto',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          padding: '1.5rem',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: '1rem',
            borderBottom: '1px solid #e2e8f0',
            paddingBottom: '0.75rem',
          }}
        >
          <div>
            <h2 id="legal-modal-title" style={{ margin: 0, fontSize: '1.2rem' }}>
              {doc.title}
            </h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              {doc.updated}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="export-btn"
            aria-label="Close legal document"
          >
            <X size={16} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.98rem', color: '#0f172a' }}>
                {section.heading}
              </h3>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: '#334155' }}>
                {section.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}