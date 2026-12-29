import { useEffect, useState } from 'react';
import { Copy, Edit, PlusCircle, Shirt, Star } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import DesignNav from './DesignNav';

const TABS = [
  'Overview',
  'Images',
  'Specifications',
  'Fabrics & Materials',
  'Colours',
  'Measurements',
  'Pricing',
  'Orders',
  'History',
  'Activity',
];

export default function DesignDetailScreen({ designId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');

  const load = () => api.get(`/api/designs/${designId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [designId]);

  if (!data) return <div className="hot-card">Loading design profile...</div>;
  const { design: d, relatedOrders, history, template } = data;
  const estMargin = Number(d.base_price || 0) - Number(d.estimated_material_cost || 0) - Number(d.estimated_labour_cost || 0);

  async function toggleFeatured() {
    await api.patch(`/api/designs/${d.id}/featured`, {});
    load();
  }

  async function duplicate() {
    const res = await api.post(`/api/designs/${d.id}/duplicate`, {});
    navigate(`/designs/${res.design.id}`);
  }

  return (
    <div>
      <PageHeader
        title={`${d.name} (${d.design_code})`}
        subtitle={`${d.audience} · ${d.category}${d.subcategory ? ` / ${d.subcategory}` : ''}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={d.status} />
            <button type="button" className="btn-outline btn-sm" onClick={toggleFeatured}><Star size={14} /> {d.is_featured ? 'Unfeature' : 'Feature'}</button>
            <button type="button" className="btn-outline btn-sm" onClick={duplicate}><Copy size={14} /> Variant</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}/edit`)}><Edit size={14} /> Edit</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/orders/create')}><PlusCircle size={14} /> Create Order Using Design</button>
          </div>
        }
      />
      <DesignNav />

      <div className="hot-subnav">
        {TABS.map((t) => (
          <button key={t} type="button" className={`hot-subnav-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="hot-grid-2">
          <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#171717', color: '#C49A3A', minHeight: 200 }}>
            <Shirt size={64} strokeWidth={1.3} />
            <div style={{ marginTop: 10, fontSize: '0.82rem', letterSpacing: '0.12em' }}>{d.design_code} · {d.audience}</div>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Design Summary</h3>
            <p><strong>Selling Price:</strong> {formatLKR(d.base_price)}</p>
            <p><strong>Fit Type:</strong> {d.fit_type || 'Tailored Fit'}</p>
            <p><strong>Type:</strong> {d.design_type || 'Standard'}</p>
            <p><strong>Tags:</strong> {d.tags || '—'}</p>
            <p><strong>Description:</strong> {d.description}</p>
          </div>
        </div>
      )}

      {tab === 'Images' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Design Gallery Views</h3>
          <div className="hot-grid-3">
            {['Front View', 'Back View', 'Detail View'].map((v) => (
              <div key={v} style={{ height: 150, borderRadius: 10, background: '#171717', color: '#C49A3A', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <Shirt size={36} /><span style={{ fontSize: '0.78rem', marginTop: 8 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'Specifications' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Garment Specifications</h3>
          <p><strong>Fit:</strong> {d.fit_type}</p>
          {Object.entries(d.specs || {}).map(([k, v]) => (
            <p key={k} style={{ textTransform: 'capitalize' }}><strong>{k}:</strong> {v}</p>
          ))}
        </div>
      )}

      {tab === 'Fabrics & Materials' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recommended Fabric & Materials</h3>
          <p><strong>Primary Fabric:</strong> {d.default_fabric || '—'}</p>
          <p><strong>Linked Stock Module:</strong> Managed in Materials & Stock</p>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/materials')}>Open Inventory</button>
        </div>
      )}

      {tab === 'Colours' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Available Colour Options</h3>
          <p>{d.available_colors || 'Custom colours available upon request'}</p>
        </div>
      )}

      {tab === 'Measurements' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Linked Measurement Template</h3>
          {template ? (
            <>
              <p><strong>{template.template_code} · {template.name}</strong> ({template.gender})</p>
              <p>{template.instructions}</p>
              <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/measurements/new')}>Record Measurement</button>
            </>
          ) : <p style={{ color: '#6B6A65' }}>No default template linked yet.</p>}
        </div>
      )}

      {tab === 'Pricing' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Cost & Margin Breakdown</h3>
          <p><strong>Selling Price:</strong> {formatLKR(d.base_price)}</p>
          <p><strong>Est. Material Cost:</strong> {formatLKR(d.estimated_material_cost)}</p>
          <p><strong>Est. Labour Cost:</strong> {formatLKR(d.estimated_labour_cost)}</p>
          <p><strong>Est. Margin:</strong> <strong style={{ color: '#166534' }}>{formatLKR(estMargin)}</strong></p>
        </div>
      )}

      {tab === 'Orders' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Orders Using This Design ({relatedOrders.length})</h3>
          {relatedOrders.length === 0 ? <p style={{ color: '#6B6A65' }}>No orders linked yet.</p> : relatedOrders.map((o) => (
            <div key={o.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', display: 'flex', justifyContent: 'space-between' }}>
              <span><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button> · {o.customer_name}</span>
              <StatusBadge status={o.status} />
            </div>
          ))}
        </div>
      )}

      {(tab === 'History' || tab === 'Activity') && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Design Modification History</h3>
          {history.length === 0 ? <p style={{ color: '#6B6A65' }}>No history entries.</p> : history.map((h) => (
            <div key={h.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <strong>{h.action}</strong> · {h.change_summary}
              <div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>{h.modified_by} · {h.created_at}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
