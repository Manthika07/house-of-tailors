import { useEffect, useState } from 'react';
import { Archive, Layers, Palette, PlusCircle, Shirt, Sparkles, Star, Users } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import DesignNav from './DesignNav';

export default function DesignsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/designs/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="hot-card">Loading Catalogue Dashboard...</div>;
  const { summary, byCategory, collections, featured, popular, lowStockMaterials } = data;

  const kpis = [
    { label: 'Total Designs', val: summary.totalDesigns, icon: Shirt, to: '/designs' },
    { label: "Men's (For Him)", val: summary.mensDesigns, icon: Users, to: '/designs/for-him' },
    { label: "Women's (For Her)", val: summary.womensDesigns, icon: Users, to: '/designs/for-her' },
    { label: 'Active Designs', val: summary.activeDesigns, icon: Sparkles, to: '/designs' },
    { label: 'Featured Designs', val: summary.featuredDesigns, icon: Star, to: '/designs/featured' },
    { label: 'New Arrivals', val: summary.newDesigns, icon: PlusCircle, to: '/designs/gallery' },
    { label: 'Custom / Bespoke', val: summary.customDesigns, icon: Layers, to: '/designs' },
    { label: 'Archived', val: summary.archivedDesigns, icon: Archive, to: '/designs/archived' },
  ];

  return (
    <div>
      <PageHeader
        title="Catalogue Dashboard"
        subtitle="Bespoke collections, categories, fabrics, colours, and design popularity analytics"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/designs/collections/new')}>+ Collection</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/designs/fabrics')}><Layers size={14} /> Fabrics</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/designs/colours')}><Palette size={14} /> Colours</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/designs/new')}><PlusCircle size={15} /> Add New Design</button>
          </div>
        }
      />
      <DesignNav />

      <div className="om-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className="om-kpi-card" onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value">{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Designs by Category</h3>
          {byCategory.map((c) => (
            <div key={c.category} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
              <span>{c.category}</span>
              <strong>{c.count}</strong>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Most Selected Designs</h3>
          {popular.map((d) => (
            <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/designs/${d.id}`)}>{d.name}</button>
              <span className="badge badge-gold">{d.orders_count} orders</span>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem', color: '#991B1B' }}>Low Availability Materials</h3>
          {lowStockMaterials.length === 0 ? (
            <p style={{ color: '#166534', fontSize: '0.82rem' }}>All design fabrics in stock.</p>
          ) : lowStockMaterials.map((m) => (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <span>{m.name}</span>
              <span className="badge badge-red">{m.quantity} {m.unit}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Featured Collections</h3>
          {collections.map((c) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <div><strong>{c.name}</strong><div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{c.type}</div></div>
              <StatusBadge status={c.status} />
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Featured Designs</h3>
          {featured.map((d) => (
            <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <div>
                <button type="button" className="om-link" onClick={() => navigate(`/designs/${d.id}`)}>{d.name}</button>
                <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{d.design_code} · {d.audience}</div>
              </div>
              <strong>{formatLKR(d.base_price)}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
