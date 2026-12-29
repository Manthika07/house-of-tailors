import { useEffect, useState } from 'react';
import { Copy, Edit, GitCompare, Printer, RotateCcw } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import BrandLogo from '../../components/BrandLogo';
import MeasurementNav from './MeasurementNav';

function TailoringDiagram({ gender }) {
  return (
    <svg viewBox="0 0 180 230" style={{ width: '100%', maxWidth: 180, height: 'auto' }}>
      <g stroke="#171717" strokeWidth="1.6" fill="#FAF5E8">
        <circle cx="90" cy="24" r="14" />
        {gender === 'Women' ? (
          <path d="M62 50 Q90 42 118 50 L124 85 L108 112 L122 152 L58 152 L72 112 L56 85 Z" />
        ) : (
          <path d="M54 50 Q90 42 126 50 L132 105 L118 145 L114 212 L94 212 L90 155 L86 212 L66 212 L62 145 L48 105 Z" />
        )}
      </g>
      <g stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2">
        <line x1="56" y1="68" x2="124" y2="68" />
        <line x1="66" y1="108" x2="114" y2="108" />
        <line x1="58" y1="138" x2="122" y2="138" />
      </g>
      <g fontSize="8" fill="#9B7520" fontWeight="700">
        <text x="130" y="71">Chest/Bust</text>
        <text x="122" y="111">Waist</text>
        <text x="126" y="141">Hip</text>
      </g>
    </svg>
  );
}

export default function MeasurementDetailScreen({ measurementId, isPrint = false }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [feedback, setFeedback] = useState('');

  const load = () => api.get(`/api/measurements/${measurementId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [measurementId]);

  if (!data) return <div className="hot-card">Loading measurement profile...</div>;
  const { measurement: m, versions } = data;
  const entries = Object.entries(m.values || {});

  async function duplicate() {
    const res = await api.post(`/api/measurements/${m.id}/duplicate`, {});
    navigate(`/measurements/${res.measurement.id}`);
  }

  async function restoreVersion(verId, verNo) {
    await api.post(`/api/measurements/${m.id}/restore-version/${verId}`, {});
    setFeedback(`Restored values from V${verNo} as a new version.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  if (isPrint) {
    return (
      <div>
        <PageHeader
          title={`Measurement Sheet — ${m.measurement_code}`}
          actions={
            <div className="hot-actions-row">
              <button type="button" className="btn-outline" onClick={() => navigate(`/measurements/${m.id}`)}>Back to Profile</button>
              <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>
            </div>
          }
        />
        <div className="print-sheet">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #C49A3A', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <BrandLogo variant="full" size={48} />
              <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: 4 }}>Official Tailoring Measurement Sheet · Sri Lanka</div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '0.84rem' }}>
              <div><strong>ID:</strong> {m.measurement_code} (V{m.current_version || 1})</div>
              <div><strong>Date:</strong> {m.measured_date}</div>
              <div><strong>Unit:</strong> {m.unit}</div>
            </div>
          </div>

          <div className="hot-grid-2" style={{ marginBottom: '1.2rem', fontSize: '0.88rem' }}>
            <div>
              <div><strong>Customer:</strong> {m.customer_name} ({m.customer_code})</div>
              <div><strong>Phone:</strong> {m.customer_phone}</div>
            </div>
            <div>
              <div><strong>Garment:</strong> {m.gender} · {m.garment_type}</div>
              <div><strong>Profile:</strong> {m.profile_name} · <strong>Fit:</strong> {m.fit_preference}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
            <table className="hot-table" style={{ flex: 1 }}>
              <thead><tr><th>Measurement</th><th>Value ({m.unit})</th></tr></thead>
              <tbody>
                {entries.map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</td>
                    <td><strong>{v} {m.unit}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <TailoringDiagram gender={m.gender} />
          </div>

          <div style={{ padding: '0.75rem', background: '#F8F7F3', borderRadius: 8, fontSize: '0.84rem', marginBottom: '2rem' }}>
            <strong>Posture & Tailor Notes:</strong> {m.posture_notes || '—'} {m.notes ? `| ${m.notes}` : ''}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px solid #E8E5DE', fontSize: '0.82rem' }}>
            <div>Recorded By: <strong>{m.recorded_by}</strong></div>
            <div>Customer Approval / Signature: _________________________</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`${m.profile_name} (${m.measurement_code})`}
        subtitle={`${m.customer_name} · ${m.gender} · ${m.garment_type} · V${m.current_version || 1}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={m.status || 'Active'} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${m.id}/edit`)}><Edit size={14} /> Edit / New Ver.</button>
            <button type="button" className="btn-outline btn-sm" onClick={duplicate}><Copy size={14} /> Duplicate</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/compare')}><GitCompare size={14} /> Compare</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/measurements/${m.id}/print`)}><Printer size={14} /> Print / PDF Sheet</button>
          </div>
        }
      />
      <MeasurementNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card" style={{ gridColumn: 'span 2' }}>
          <h3 style={{ marginTop: 0 }}>Body Measurement Values ({m.unit})</h3>
          <div className="hot-grid-3">
            {entries.map(([k, v]) => (
              <div key={k} style={{ padding: '0.65rem', border: '1px solid #E8E5DE', borderRadius: 8 }}>
                <div style={{ fontSize: '0.74rem', color: '#6B6A65', textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{v} {m.unit}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h3 style={{ marginTop: 0, alignSelf: 'flex-start' }}>Measurement Guide</h3>
          <TailoringDiagram gender={m.gender} />
          <div style={{ fontSize: '0.8rem', color: '#6B6A65', marginTop: 8 }}><strong>Fit:</strong> {m.fit_preference}</div>
        </div>
      </div>

      {/* Immutable Version History */}
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Measurement Version History (Non-Destructive)</h3>
        <table className="hot-table">
          <thead><tr><th>Version</th><th>Date</th><th>Values Snapshot</th><th>Updated By</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.id}>
                <td><StatusBadge status={`V${v.version_no}`} /></td>
                <td>{v.created_at}</td>
                <td style={{ fontSize: '0.78rem' }}>
                  {Object.entries(v.values).map(([k, val]) => `${k}: ${val}`).join(' · ')}
                </td>
                <td>{v.updated_by}</td>
                <td>{v.change_reason}</td>
                <td>
                  {v.version_no !== m.current_version && (
                    <button type="button" className="btn-outline btn-sm" onClick={() => restoreVersion(v.id, v.version_no)}>
                      <RotateCcw size={12} /> Restore
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
