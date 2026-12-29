import { useEffect, useState } from 'react';
import { Edit, Eye, PlusCircle, Shirt } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { PageHeader, StatusBadge, SubNavTabs } from '../components/ui';

const DESIGN_TABS = [
  { label: 'Design Catalogue', path: '/designs' },
  { label: 'Add Design', path: '/designs/new' },
  { label: 'Design Categories', path: '/designs/categories' },
];

const CATEGORIES = {
  'For Him': ['Formal Suits', 'Casual Shirts', 'Denims', 'Formal Trousers', 'Linen Shirts'],
  'For Her': ["Women's Designer Wear", "Women's Pants", "Women's Shirts", 'Blouses', 'Skirts'],
};

export function DesignCatalogueScreen() {
  const { navigate } = useRouter();
  const [designs, setDesigns] = useState([]);
  const [audience, setAudience] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/api/designs').then((d) => setDesigns(d.designs || [])).catch(() => {});
  }, []);

  const filtered = designs.filter((d) => {
    if (audience !== 'ALL' && d.audience !== audience) return false;
    if (search && !`${d.name} ${d.category} ${d.design_code}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Designs & Styles Catalogue"
        subtitle="Bespoke collections For Him and For Her"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/designs/new')}><PlusCircle size={15} /> Add Design</button>}
      />
      <SubNavTabs items={DESIGN_TABS} />

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {['ALL', 'For Him', 'For Her'].map((aud) => (
            <button key={aud} type="button" className={`hot-subnav-btn ${audience === aud ? 'active' : ''}`} onClick={() => setAudience(aud)}>
              {aud === 'ALL' ? 'All Collections' : aud}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Search designs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ height: 36, width: 240, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E8E5DE' }}
        />
      </div>

      <div className="hot-grid-3">
        {filtered.map((d) => (
          <div key={d.id} className="hot-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div
                style={{
                  height: 130,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #171717 0%, #2D2618 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#C49A3A',
                  marginBottom: '0.85rem',
                }}
              >
                <Shirt size={36} strokeWidth={1.5} />
                <span style={{ fontSize: '0.72rem', letterSpacing: '0.12em', marginTop: 6 }}>{d.design_code} · {d.audience}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
                <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>{d.name}</h3>
                <StatusBadge status={d.status || 'Active'} />
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9B7520', fontWeight: 600, marginBottom: '0.45rem' }}>{d.category}</div>
              <p style={{ fontSize: '0.82rem', color: '#6B6A65', margin: '0 0 0.75rem' }}>{d.description}</p>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E8E5DE', paddingTop: '0.75rem' }}>
                <strong style={{ fontSize: '1rem', color: '#171717' }}>{formatLKR(d.base_price)}</strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}`)}><Eye size={13} /> Details</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}/edit`)}><Edit size={13} /></button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DesignFormScreen({ designId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(designId);
  const [form, setForm] = useState({
    name: '',
    audience: 'For Him',
    category: 'Formal Suits',
    basePrice: 25000,
    defaultFabric: '',
    availableColors: '',
    status: 'Active',
    description: '',
  });

  useEffect(() => {
    if (isEdit) {
      api.get('/api/designs').then((d) => {
        const found = (d.designs || []).find((x) => x.id === designId);
        if (found) {
          setForm({
            name: found.name,
            audience: found.audience,
            category: found.category,
            basePrice: found.base_price,
            defaultFabric: found.default_fabric || '',
            availableColors: found.available_colors || '',
            status: found.status || 'Active',
            description: found.description || '',
          });
        }
      });
    }
  }, [designId, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isEdit) {
      await api.put(`/api/designs/${designId}`, form);
      navigate(`/designs/${designId}`);
    } else {
      await api.post('/api/designs', form);
      navigate('/designs');
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Design' : 'Add New Design'} subtitle="Configure garment style, pricing, and fabric recommendations" />
      <SubNavTabs items={DESIGN_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Design Name *</label><input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Collection</label>
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value, category: CATEGORIES[e.target.value][0] })}>
              <option value="For Him">For Him</option>
              <option value="For Her">For Her</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES[form.audience].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Base Price (LKR)</label><input type="number" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} /></div>
          <div className="hot-field"><label>Recommended Fabric</label><input type="text" value={form.defaultFabric} onChange={(e) => setForm({ ...form, defaultFabric: e.target.value })} /></div>
          <div className="hot-field"><label>Available Colours</label><input type="text" value={form.availableColors} onChange={(e) => setForm({ ...form, availableColors: e.target.value })} /></div>
          <div className="hot-field full"><label>Description</label><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem', display: 'flex', gap: '0.65rem' }}>
          <button type="submit" className="btn-gold">{isEdit ? 'Save Design' : 'Create Design'}</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/designs')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function DesignCategoriesScreen() {
  const { navigate } = useRouter();
  return (
    <div>
      <PageHeader title="Design Categories" subtitle="Structured tailoring categories For Him and For Her" />
      <SubNavTabs items={DESIGN_TABS} />
      <div className="hot-grid-2">
        {Object.entries(CATEGORIES).map(([aud, cats]) => (
          <div key={aud} className="hot-card">
            <h3 style={{ marginTop: 0 }}>{aud}</h3>
            {cats.map((c) => (
              <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.55rem 0', borderBottom: '1px solid #E8E5DE' }}>
                <span>{c}</span>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/designs')}>Browse</button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DesignDetailScreen({ designId }) {
  const { navigate } = useRouter();
  const [design, setDesign] = useState(null);
  useEffect(() => {
    api.get('/api/designs').then((d) => setDesign((d.designs || []).find((x) => x.id === designId) || null));
  }, [designId]);
  if (!design) return <div className="hot-card">Loading design details...</div>;

  return (
    <div>
      <PageHeader
        title={design.name}
        subtitle={`${design.design_code} · ${design.audience} · ${design.category}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/designs/${design.id}/edit`)}><Edit size={15} /> Edit Design</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/orders/new')}>Create Order with Design</button>
          </>
        }
      />
      <SubNavTabs items={DESIGN_TABS} />
      <div className="hot-card">
        <p><strong>Base Price:</strong> {formatLKR(design.base_price)}</p>
        <p><strong>Recommended Fabric:</strong> {design.default_fabric || '—'}</p>
        <p><strong>Available Colours:</strong> {design.available_colors || '—'}</p>
        <p><strong>Status:</strong> <StatusBadge status={design.status || 'Active'} /></p>
        <p><strong>Description:</strong> {design.description}</p>
      </div>
    </div>
  );
}
