import { useEffect, useState } from 'react';
import { Archive, Copy, Download, Edit, Eye, LayoutGrid, List, PlusCircle, Printer, Shirt, Star } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import DesignNav from './DesignNav';

export default function AllDesignsScreen({ audienceFilter = '', featuredOnly = false }) {
  const { navigate } = useRouter();
  const [designs, setDesigns] = useState([]);
  const [view, setView] = useState('grid');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = () => {
    const p = new URLSearchParams();
    if (audienceFilter) p.set('audience', audienceFilter);
    if (featuredOnly) p.set('featured', 'true');
    if (search) p.set('search', search);
    if (category) p.set('category', category);
    if (status) p.set('status', status);
    api.get(`/api/designs?${p.toString()}`).then((d) => setDesigns(d.designs || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [audienceFilter, featuredOnly]);

  async function toggleFeatured(id) {
    await api.patch(`/api/designs/${id}/featured`, {});
    load();
  }

  async function duplicate(d) {
    await api.post(`/api/designs/${d.id}/duplicate`, {});
    setFeedback(`Created bespoke variant from ${d.name}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  async function archive(d) {
    await api.patch(`/api/designs/${d.id}/archive`, {});
    setFeedback(`Archived ${d.design_code}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  const title = featuredOnly
    ? 'Featured Designs'
    : audienceFilter === 'For Him'
    ? "For Him – Men's Bespoke Collection"
    : audienceFilter === 'For Her'
    ? "For Her – Women's Bespoke Collection"
    : 'All Designs';

  return (
    <div>
      <PageHeader
        title={title}
        subtitle="Manage bespoke garment collections, styles, pricing, and fabric options"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-catalogue.csv', designs)}><Download size={15} /> Export</button>
            <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={15} /> Print</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/designs/new')}><PlusCircle size={15} /> Add New Design</button>
          </div>
        }
      />
      <DesignNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      <div className="hot-card no-print" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input placeholder="Search name, code..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
          <input placeholder="Filter category..." value={category} onChange={(e) => setCategory(e.target.value)} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}>Apply</button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={`btn-sm ${view === 'grid' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('grid')}><LayoutGrid size={14} /> Grid</button>
          <button type="button" className={`btn-sm ${view === 'list' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('list')}><List size={14} /> List</button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="hot-grid-3">
          {designs.map((d) => (
            <div key={d.id} className="hot-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ position: 'relative', height: 138, borderRadius: 10, background: d.audience === 'For Her' ? 'linear-gradient(135deg, #2A1E24 0%, #4A2B36 100%)' : 'linear-gradient(135deg, #171717 0%, #2D2618 100%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#C49A3A', marginBottom: '0.85rem' }}>
                  <Shirt size={36} strokeWidth={1.5} />
                  <span style={{ fontSize: '0.72rem', letterSpacing: '0.1em', marginTop: 6 }}>{d.design_code} · {d.audience}</span>
                  {Boolean(d.is_featured) && (
                    <span className="badge badge-gold" style={{ position: 'absolute', top: 8, right: 8 }}><Star size={11} style={{ marginRight: 3 }} /> Featured</span>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>{d.name}</h3>
                  <StatusBadge status={d.status || 'Active'} />
                </div>
                <div style={{ fontSize: '0.78rem', color: '#9B7520', fontWeight: 600, marginBottom: 4 }}>{d.category}{d.subcategory ? ` · ${d.subcategory}` : ''}</div>
                <p style={{ fontSize: '0.8rem', color: '#6B6A65', margin: '0 0 0.75rem' }}>{d.description}</p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F0EDE6', paddingTop: 10 }}>
                <strong style={{ fontSize: '0.98rem' }}>{formatLKR(d.base_price)}</strong>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}`)} title="View"><Eye size={13} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}/edit`)} title="Edit"><Edit size={13} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => duplicate(d)} title="Duplicate"><Copy size={13} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => toggleFeatured(d.id)} title="Feature"><Star size={13} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => archive(d)} title="Archive"><Archive size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="hot-card">
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Name</th><th>Collection</th><th>Category</th><th>Fabric</th><th>Price</th><th>Featured</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {designs.map((d) => (
                <tr key={d.id}>
                  <td><button type="button" className="om-link" onClick={() => navigate(`/designs/${d.id}`)}>{d.design_code}</button></td>
                  <td><strong>{d.name}</strong></td>
                  <td>{d.audience}</td>
                  <td>{d.category}</td>
                  <td>{d.default_fabric}</td>
                  <td>{formatLKR(d.base_price)}</td>
                  <td>{d.is_featured ? 'Yes' : 'No'}</td>
                  <td><StatusBadge status={d.status} /></td>
                  <td>
                    <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}`)}>Open</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
