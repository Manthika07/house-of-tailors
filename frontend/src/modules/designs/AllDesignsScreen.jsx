import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Edit,
  Eye,
  Filter,
  FolderOpen,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Palette,
  PlusCircle,
  Printer,
  RotateCcw,
  Search,
  Shirt,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import DesignNav from './DesignNav';

function cardBannerBg(d) {
  const aud = String(d.audience || '').toLowerCase();
  const cat = String(d.category || '').toLowerCase();
  if (cat.includes('dress') || cat.includes('evening')) return 'linear-gradient(135deg, #102B24 0%, #1F5747 55%, #0D1F1A 100%)';
  if (cat.includes('blouse') || aud.includes('her')) return 'linear-gradient(135deg, #3A2C22 0%, #6B5340 55%, #241B15 100%)';
  if (cat.includes('denim')) return 'linear-gradient(135deg, #132238 0%, #24406A 55%, #0F1A2B 100%)';
  if (cat.includes('linen') || cat.includes('casual')) return 'linear-gradient(135deg, #3E3629 0%, #6B5E49 55%, #2B251D 100%)';
  if (cat.includes('trouser')) return 'linear-gradient(135deg, #25282E 0%, #444B56 55%, #1A1D21 100%)';
  return 'linear-gradient(135deg, #141926 0%, #26314A 55%, #111318 100%)';
}

export default function AllDesignsScreen({ audienceFilter = '', featuredOnly = false }) {
  const { navigate } = useRouter();
  const [designs, setDesigns] = useState([]);
  const [dash, setDash] = useState(null);
  const [view, setView] = useState('grid');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [gender, setGender] = useState(audienceFilter);
  const [status, setStatus] = useState('');
  const [collection, setCollection] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => { setGender(audienceFilter); }, [audienceFilter]);

  const load = () => {
    const p = new URLSearchParams();
    if (audienceFilter) p.set('audience', audienceFilter);
    if (featuredOnly) p.set('featured', 'true');
    if (search) p.set('search', search);
    if (category) p.set('category', category);
    if (status) p.set('status', status);
    api.get(`/api/designs?${p.toString()}`).then((d) => setDesigns(d.designs || [])).catch(() => {});
    api.get('/api/designs/dashboard').then(setDash).catch(() => {});
  };
  useEffect(() => { load(); }, [audienceFilter, featuredOnly]);

  const categories = useMemo(() => [...new Set(designs.map((d) => d.category).filter(Boolean))], [designs]);
  const collections = useMemo(() => [...new Set(designs.map((d) => d.collection_name || d.audience).filter(Boolean))], [designs]);

  const filtered = useMemo(() => designs.filter((d) => {
    if (search.trim() && !`${d.design_code} ${d.name} ${d.category} ${d.subcategory || ''} ${d.description || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (category && d.category !== category) return false;
    if (gender && d.audience !== gender) return false;
    if (status && (d.status || 'Active') !== status) return false;
    if (collection && (d.collection_name || d.audience) !== collection) return false;
    return true;
  }), [designs, search, category, gender, status, collection]);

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

  function resetFilters() {
    setSearch(''); setCategory(''); setGender(audienceFilter); setStatus(''); setCollection('');
  }

  const totalCount = dash?.kpis?.total ?? designs.length;
  const himCount = dash?.kpis?.forHim ?? designs.filter((d) => d.audience === 'For Him').length;
  const herCount = dash?.kpis?.forHer ?? designs.filter((d) => d.audience === 'For Her').length;
  const activeCount = dash?.kpis?.active ?? designs.filter((d) => (d.status || 'Active') === 'Active').length;
  const featCount = dash?.kpis?.featured ?? designs.filter((d) => d.is_featured).length;
  const archCount = dash?.kpis?.archived ?? 0;
  const pct = (n) => (totalCount ? `${((n / totalCount) * 100).toFixed(1)}%` : '0.0%');

  const kpiCards = [
    { label: 'Total Designs', value: totalCount, sub: 'Catalogue', icon: Shirt, cls: 'gold', tint: 'tint-cream' },
    { label: 'For Him', value: himCount, sub: `(${pct(himCount)})`, icon: User, cls: 'bronze', tint: 'tint-warm' },
    { label: 'For Her', value: herCount, sub: `(${pct(herCount)})`, icon: Sparkles, cls: 'red', tint: 'tint-red' },
    { label: 'Collections', value: collections.length || 2, sub: 'Active lines', icon: FolderOpen, cls: 'gold', tint: 'tint-cream' },
    { label: 'Fabrics Linked', value: dash?.kpis?.fabrics ?? new Set(designs.map((d) => d.default_fabric).filter(Boolean)).size, sub: 'Options', icon: Layers, cls: 'amber', tint: 'tint-yellow' },
    { label: 'Colours', value: dash?.kpis?.colours ?? new Set(designs.map((d) => d.default_colour).filter(Boolean)).size, sub: 'Swatches', icon: Palette, cls: 'gold', tint: 'tint-sand' },
    { label: 'Featured', value: featCount, sub: 'Highlighted', icon: Star, cls: 'gold', tint: 'tint-yellow' },
    { label: 'Active Designs', value: activeCount, sub: `(${pct(activeCount)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Archived', value: archCount, sub: 'Inactive', icon: Archive, cls: 'bronze', tint: 'tint-sand' },
  ];

  const title = featuredOnly
    ? 'Featured Designs'
    : audienceFilter === 'For Him'
    ? "For Him – Men's Bespoke Collection"
    : audienceFilter === 'For Her'
    ? "For Her – Women's Bespoke Collection"
    : 'All Designs';

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/designs/dashboard')}>Designs & Styles</span>
        <span>›</span>
        <strong>{title}</strong>
      </div>

      {/* Horizontal Nav */}
      <DesignNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">{title}</h1>
          <div className="mbd-subtitle">Manage bespoke garment collections, styles, pricing, and fabric options</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/designs/dashboard')}><BarChart3 size={14} /> Design Analytics</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-catalogue.csv', filtered)}><Download size={14} /> Export</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/designs/new')}><PlusCircle size={15} /> Add New Design</button>
        </div>
      </div>

      {feedback && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{feedback}</div>}

      {/* 9 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))', gap: '0.52rem', marginBottom: '0.9rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default', padding: '0.68rem 0.65rem' }}>
              <div className={`mbm-kpi-icon ${c.cls}`} style={{ width: 31, height: 31 }}><Icon size={15} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label" style={{ fontSize: '0.64rem' }}>{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: '1.12rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" placeholder="Search design name, code..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="mbm-filter-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Category: All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="mbm-filter-select" value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">Gender: All</option>
            <option value="For Him">For Him</option>
            <option value="For Her">For Her</option>
          </select>
          <select className="mbm-filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Status: All</option>
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select className="mbm-filter-select" value={collection} onChange={(e) => setCollection(e.target.value)}>
            <option value="">Collection: All</option>
            {collections.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
          <div className="mbm-view-toggle">
            <button type="button" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} title="Grid View"><LayoutGrid size={15} /></button>
            <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} title="List View"><List size={15} /></button>
          </div>
        </div>
      </div>

      {/* Grid or List View */}
      {view === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '0.95rem' }}>
          {filtered.map((d) => (
            <div
              key={d.id}
              style={{
                background: '#FFFFFF',
                border: '1px solid #EAE5DA',
                borderRadius: 15,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 4px 16px rgba(23,23,23,0.04)',
              }}
            >
              {/* Luxury Card Banner */}
              <div
                onClick={() => navigate(`/designs/${d.id}`)}
                style={{
                  position: 'relative',
                  height: 152,
                  background: cardBannerBg(d),
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#E8C968',
                  cursor: 'pointer',
                }}
              >
                <span style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(17,17,17,0.78)', color: '#FFFFFF', padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 800, fontFamily: 'monospace', border: '1px solid rgba(255,255,255,0.16)' }}>
                  {d.design_code}
                </span>
                {Boolean(d.is_featured) && (
                  <span style={{ position: 'absolute', top: 10, right: 10, background: 'linear-gradient(135deg, #F3D97E, #C49A3A)', color: '#171717', padding: '0.2rem 0.58rem', borderRadius: 999, fontSize: '0.7rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Star size={11} fill="#171717" /> Featured
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); toggleFeatured(d.id); }}
                  title="Toggle Featured"
                  style={{ position: 'absolute', bottom: 10, right: 10, width: 32, height: 32, borderRadius: '50%', background: '#FFFFFF', border: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
                >
                  <Heart size={15} fill={d.is_featured ? '#C49A3A' : 'none'} color={d.is_featured ? '#C49A3A' : '#171717'} />
                </button>
                <Shirt size={48} strokeWidth={1.35} />
                <span style={{ fontSize: '0.7rem', letterSpacing: '0.14em', marginTop: 6, color: '#E5DCC8', textTransform: 'uppercase' }}>{d.audience}</span>
              </div>

              {/* Card Content */}
              <div style={{ padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#171717', lineHeight: 1.2 }}>{d.name}</h3>
                  <span className={`mbm-status-pill ${(d.status || 'Active') === 'Active' ? 'active' : 'expired'}`}>
                    <span className="mbm-status-dot" />
                    <span>{d.status || 'Active'}</span>
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#9B7520', fontWeight: 700, marginTop: 4 }}>
                  {d.category}{d.subcategory ? ` • ${d.subcategory}` : ''}
                </div>
                <p style={{ fontSize: '0.79rem', color: '#6B6A65', margin: '0.45rem 0 0.85rem', lineHeight: 1.4, flex: 1 }}>
                  {d.description || 'Bespoke House of Tailors creation'}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F0ECE1', paddingTop: '0.68rem' }}>
                  <strong style={{ fontSize: '1.02rem', fontWeight: 800, color: '#171717' }}>{formatLKR(d.base_price)}</strong>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="mbm-icon-btn" onClick={() => navigate(`/designs/${d.id}`)} title="View"><Eye size={13} /></button>
                    <button type="button" className="mbm-icon-btn" onClick={() => navigate(`/designs/${d.id}/edit`)} title="Edit"><Edit size={13} /></button>
                    <button type="button" className="mbm-icon-btn" onClick={() => duplicate(d)} title="Duplicate"><Copy size={13} /></button>
                    <button type="button" className="mbm-icon-btn" onClick={() => toggleFeatured(d.id)} title="Feature"><Star size={13} /></button>
                    <button type="button" className="mbm-icon-btn" style={{ color: '#B42318' }} onClick={() => archive(d)} title="Archive"><Archive size={13} /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mbm-table-card">
          <div className="mbm-table-wrap">
            <table className="mbm-table">
              <thead>
                <tr><th>Code</th><th>Design Name</th><th>Collection</th><th>Category</th><th>Fabric</th><th style={{ textAlign: 'right' }}>Base Price</th><th>Featured</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id}>
                    <td><button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/designs/${d.id}`)}>{d.design_code}</button></td>
                    <td><strong>{d.name}</strong></td>
                    <td>{d.audience}</td>
                    <td>{d.category}{d.subcategory ? ` · ${d.subcategory}` : ''}</td>
                    <td>{d.default_fabric || '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#9B7520' }}>{formatLKR(d.base_price)}</td>
                    <td>{d.is_featured ? <span className="badge badge-gold">★ Featured</span> : '—'}</td>
                    <td><span className={`mbm-status-pill ${(d.status || 'Active') === 'Active' ? 'active' : 'expired'}`}><span className="mbm-status-dot" /><span>{d.status || 'Active'}</span></span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="mbm-actions">
                        <button type="button" className="mbm-icon-btn" onClick={() => navigate(`/designs/${d.id}`)} title="View"><Eye size={13} /></button>
                        <button type="button" className="mbm-icon-btn" onClick={() => navigate(`/designs/${d.id}/edit`)} title="Edit"><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" style={{ color: '#B42318' }} onClick={() => archive(d)} title="Archive"><Archive size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
