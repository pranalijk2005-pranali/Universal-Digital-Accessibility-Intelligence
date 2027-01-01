import { useEffect } from 'react';
import { Check, Sparkles, X } from 'lucide-react';

interface PricingModalProps {
  open: boolean;
  onClose: () => void;
  onSelectFree: () => void;
}

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '₹0 / $0',
    period: 'forever',
    description: 'For developers, students, and site owners testing live URLs.',
    features: [
      'Up to 10 accessibility scans per month',
      'Low Vision, Keyboard Only & Screen Reader checks',
      'Basic WCAG 2.2 AA overview',
      'Recent scan history & JSON report download',
      'Documentation & community support',
    ],
    cta: 'Start Free',
    highlight: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '₹799 / $12',
    period: 'per month',
    description: 'For freelancers, agencies, and teams maintaining accessible sites.',
    features: [
      'High-volume scans & priority audit queue',
      'Full persona breakdown with deeper issue details',
      'Full WCAG 2.2 AA, Section 508 & EN 301 549 / EAA matrix',
      'Full scan history + CSV & compliance exports',
      'Priority email support',
    ],
    cta: 'Upgrade to Pro',
    highlight: true,
  },
];

export function PricingModal({ open, onClose, onSelectFree }: PricingModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
        aria-labelledby="pricing-modal-title"
        style={{
          position: 'relative',
          zIndex: 10,
          width: 'min(780px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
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
            marginBottom: '1.25rem',
            borderBottom: '1px solid #e2e8f0',
            paddingBottom: '0.75rem',
          }}
        >
          <div>
            <h2 id="pricing-modal-title" style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a' }}>
              Simple, Transparent Pricing
            </h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: '#64748b' }}>
              Start auditing for free and upgrade when you need compliance exports and higher volume.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="export-btn"
            aria-label="Close pricing dialog"
          >
            <X size={16} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1rem',
          }}
        >
          {PLANS.map((plan) => (
            <article
              key={plan.id}
              style={{
                border: plan.highlight ? '2px solid #2563eb' : '1px solid #cbd5e1',
                borderRadius: '12px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                backgroundColor: plan.highlight ? '#f8fafc' : '#ffffff',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>{plan.name}</h3>
                  {plan.highlight && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '999px',
                        backgroundColor: '#dbeafe',
                        color: '#1d4ed8',
                      }}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      Popular
                    </span>
                  )}
                </div>

                <div style={{ margin: '0.75rem 0 0.5rem', display: 'flex', alignItems: 'baseline', gap: '0.35rem' }}>
                  <span style={{ fontSize: '1.6rem', fontWeight: 700, color: '#0f172a' }}>
                    {plan.price}
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>/ {plan.period}</span>
                </div>

                <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#475569' }}>
                  {plan.description}
                </p>

                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.5rem',
                        fontSize: '0.86rem',
                        color: '#334155',
                      }}
                    >
                      <Check size={16} color="#15803d" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.id === 'free' ? (
                <button
                  type="button"
                  onClick={onSelectFree}
                  className="export-btn"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {plan.cta}
                </button>
              ) : (
                <a
                  href="mailto:support@yourdomain.com?subject=Pro%20Plan%20Upgrade%20Request"
                  className="primary-btn"
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    textDecoration: 'none',
                    boxSizing: 'border-box',
                  }}
                >
                  {plan.cta}
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}