import { useEffect, useState } from 'react';
import { Maximize2, PlusCircle, RotateCcw, Shirt, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import DesignNav from './DesignNav';

// COLLECTIONS
export function CollectionsScreen() {
  const { navigate } = useRouter();
  const [cols, setCols] = useState([]);
  useEffect(() => {
    api.get('/api/designs/collections').then((d) => setCols(d.collections || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Bespoke Collections" subtitle="Curated seasonal, wedding, business, and exclusive tailoring collections" actions={<button type="button" className="btn-gold" onClick={() => navigate('/designs/collections/new')}><PlusCircle size={15} /> Create Collection</button>} />
      <DesignNav />
      <div className="hot-grid-3">
        {cols.map((c) => (
          <div key={c.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}>{c.collection_code}</strong>
              <StatusBadge status={c.status} />
            </div>
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.02rem' }}>{c.name}</h3>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: 8 }}>{c.type} · {c.designs_count} designs</div>
            <p style={{ fontSize: '0.82rem', color: '#52504A' }}>{c.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CollectionFormScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', type: 'Seasonal Collection', description: '', startDate: '2027-01-01', isFeatured: true });
  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/designs/collections', form);
    navigate('/designs/collections');
  }
  return (
    <div>
      <PageHeader title="Create Collection" subtitle="Launch a new seasonal, wedding, or bespoke edit" />
      <DesignNav />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Collection Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>For Him</option><option>For Her</option><option>Seasonal Collection</option><option>Wedding Collection</option><option>Business Collection</option><option>Occasion Collection</option><option>Exclusive Bespoke Collection</option>
            </select>
          </div>
          <div className="hot-field"><label>Start Date</label><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          <div className="hot-field full"><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 14 }}>Publish Collection</button>
      </form>
    </div>
  );
}

// CATEGORIES & SUBCATEGORIES
export function CategoriesScreen() {
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ audience: 'For Him', name: '', subcategories: '' });
  const load = () => api.get('/api/designs/categories').then((d) => setCats(d.categories || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function addCat(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    await api.post('/api/designs/categories', form);
    setForm({ audience: 'For Him', name: '', subcategories: '' });
    load();
  }

  return (
    <div>
      <PageHeader title="Categories & Subcategories" subtitle="Catalogue hierarchy for For Him and For Her" />
      <DesignNav />
      <form className="hot-card" onSubmit={addCat} style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
          <option value="For Him">For Him</option><option value="For Her">For Her</option>
        </select>
        <input placeholder="New category name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input placeholder="Subcategories (comma-separated)" value={form.subcategories} onChange={(e) => setForm({ ...form, subcategories: e.target.value })} style={{ flex: 1, minWidth: 220, height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <button type="submit" className="btn-gold btn-sm">+ Add Category</button>
      </form>
      <div className="hot-grid-2">
        {['For Him', 'For Her'].map((aud) => (
          <div key={aud} className="hot-card">
            <h3 style={{ marginTop: 0 }}>{aud}</h3>
            {cats.filter((c) => c.audience === aud).map((c) => (
              <div key={c.id} style={{ padding: '0.65rem 0', borderBottom: '1px solid #F0EDE6' }}>
                <strong>{c.name}</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                  {c.subcategories.map((s) => <span key={s} className="badge badge-gray">{s}</span>)}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// FABRICS
export function FabricsScreen() {
  const [fabrics, setFabrics] = useState([]);
  const [form, setForm] = useState({ name: '', fabricType: 'Wool', composition: '', weight: '', supplierName: '', costPerUnit: 3500 });
  const load = () => api.get('/api/designs/fabrics').then((d) => setFabrics(d.fabrics || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function addFabric(e) {
    e.preventDefault();
    if (!form.name) return;
    await api.post('/api/designs/fabrics', form);
    setForm({ name: '', fabricType: 'Wool', composition: '', weight: '', supplierName: '', costPerUnit: 3500 });
    load();
  }

  return (
    <div>
      <PageHeader title="Fabrics Management" subtitle="Fabric reference library linked with Materials & Stock" />
      <DesignNav />
      <form className="hot-card" onSubmit={addFabric} style={{ marginBottom: '1rem', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
        <input placeholder="Fabric name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ height: 36, padding: '0 0.65rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input placeholder="Type (Wool/Silk)" value={form.fabricType} onChange={(e) => setForm({ ...form, fabricType: e.target.value })} style={{ height: 36, padding: '0 0.65rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input placeholder="Weight (260 gsm)" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} style={{ height: 36, padding: '0 0.65rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input type="number" placeholder="Cost / unit" value={form.costPerUnit} onChange={(e) => setForm({ ...form, costPerUnit: e.target.value })} style={{ height: 36, padding: '0 0.65rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <button type="submit" className="btn-gold btn-sm">+ Add Fabric</button>
      </form>
      <DataTable
        rows={fabrics}
        exportName="fabrics.csv"
        columns={[
          { header: 'Code', accessor: 'fabric_code', render: (r) => <strong>{r.fabric_code}</strong> },
          { header: 'Fabric Name', accessor: 'name' },
          { header: 'Type', accessor: 'fabric_type' },
          { header: 'Composition', accessor: 'composition' },
          { header: 'Weight', accessor: 'weight' },
          { header: 'Supplier', accessor: 'supplier_name' },
          { header: 'Stock Ref', render: (r) => r.stock_qty != null ? `${r.stock_qty} ${r.stock_unit}` : 'Unlinked' },
          { header: 'Cost/Unit', accessor: 'cost_per_unit', render: (r) => formatLKR(r.cost_per_unit) },
        ]}
      />
    </div>
  );
}

// COLOURS
export function ColoursScreen() {
  const [colours, setColours] = useState([]);
  const [form, setForm] = useState({ name: '', family: 'Neutrals', swatchHex: '#C49A3A' });
  const load = () => api.get('/api/designs/colours').then((d) => setColours(d.colours || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function addColour(e) {
    e.preventDefault();
    if (!form.name) return;
    await api.post('/api/designs/colours', form);
    setForm({ name: '', family: 'Neutrals', swatchHex: '#C49A3A' });
    load();
  }

  return (
    <div>
      <PageHeader title="Colours Management" subtitle="Bespoke colour swatches and availability" />
      <DesignNav />
      <form className="hot-card" onSubmit={addColour} style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <input placeholder="Colour name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input placeholder="Family" value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value })} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
        <input type="color" value={form.swatchHex} onChange={(e) => setForm({ ...form, swatchHex: e.target.value })} style={{ height: 36, width: 52, border: 'none', background: 'none', cursor: 'pointer' }} />
        <button type="submit" className="btn-gold btn-sm">+ Add Swatch</button>
      </form>
      <div className="hot-grid-4">
        {colours.map((c) => (
          <div key={c.id} className="hot-card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, background: c.swatch_hex, border: '1px solid #E8E5DE', flexShrink: 0 }} />
            <div>
              <strong>{c.name}</strong>
              <div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>{c.colour_code} · {c.family}</div>
              <div style={{ fontSize: '0.72rem', color: '#9B7520' }}>{c.swatch_hex}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// GALLERY
export function DesignGalleryScreen() {
  const { navigate } = useRouter();
  const [designs, setDesigns] = useState([]);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    api.get('/api/designs').then((d) => setDesigns(d.designs || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Design Gallery" subtitle="Visual showcase of bespoke House of Tailors designs" />
      <DesignNav />
      <div className="hot-grid-3">
        {designs.map((d) => (
          <div key={d.id} className="hot-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ position: 'relative', height: 210, background: d.audience === 'For Her' ? 'linear-gradient(135deg, #2A1E24, #4A2B36)' : 'linear-gradient(135deg, #171717, #2D2618)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#C49A3A' }}>
              <Shirt size={54} strokeWidth={1.3} />
              <span style={{ fontSize: '0.76rem', letterSpacing: '0.1em', marginTop: 8 }}>{d.design_code}</span>
              <button type="button" onClick={() => setPreview(d)} style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(255,255,255,0.12)', border: 'none', color: '#FFF', borderRadius: 6, padding: 6, cursor: 'pointer' }} title="Fullscreen preview">
                <Maximize2 size={14} />
              </button>
            </div>
            <div style={{ padding: '0.9rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><strong>{d.name}</strong><div style={{ fontSize: '0.76rem', color: '#6B6A65' }}>{d.category}</div></div>
              <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/designs/${d.id}`)}>Details</button>
            </div>
          </div>
        ))}
      </div>
      {preview && (
        <div className="hot-modal-backdrop" onClick={() => setPreview(null)}>
          <div className="hot-modal" style={{ maxWidth: 680, background: '#171717', color: '#FFFFFF', textAlign: 'center', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreview(null)} style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', color: '#FFF', cursor: 'pointer' }}><X size={20} /></button>
            <Shirt size={100} color="#C49A3A" strokeWidth={1.1} />
            <h2 style={{ marginBottom: 4 }}>{preview.name}</h2>
            <div style={{ color: '#C49A3A', marginBottom: 10 }}>{preview.design_code} · {preview.category} · {formatLKR(preview.base_price)}</div>
            <p style={{ color: '#D4D1C8', fontSize: '0.88rem' }}>{preview.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// HISTORY & ARCHIVE
export function DesignHistoryScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/designs/history').then((d) => setRows(d.history || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Design Modification History" subtitle="Price changes, specification edits, and catalogue approvals" />
      <DesignNav />
      <DataTable
        rows={rows}
        exportName="design-history.csv"
        columns={[
          { header: 'Code', accessor: 'design_code' },
          { header: 'Design', accessor: 'design_name' },
          { header: 'Action', accessor: 'action', render: (r) => <StatusBadge status={r.action} /> },
          { header: 'Summary', accessor: 'change_summary' },
          { header: 'Prev Price', accessor: 'prev_price', render: (r) => r.prev_price != null ? formatLKR(r.prev_price) : '—' },
          { header: 'New Price', accessor: 'new_price', render: (r) => r.new_price != null ? formatLKR(r.new_price) : '—' },
          { header: 'By', accessor: 'modified_by' },
          { header: 'Date', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}

export function ArchivedDesignsScreen() {
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/designs/archived').then((d) => setRows(d.designs || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function restore(id) {
    await api.patch(`/api/designs/${id}/restore`, {});
    load();
  }
  return (
    <div>
      <PageHeader title="Archived Designs" subtitle="Archived designs remain accessible to historical orders" />
      <DesignNav />
      <DataTable
        rows={rows}
        emptyText="No archived designs."
        columns={[
          { header: 'Code', accessor: 'design_code' },
          { header: 'Name', accessor: 'name' },
          { header: 'Category', accessor: 'category' },
          { header: 'Archived At', accessor: 'archived_at' },
          { header: 'Reason', accessor: 'archive_reason' },
          { header: 'Action', render: (r) => <button type="button" className="btn-gold btn-sm" onClick={() => restore(r.id)}><RotateCcw size={13} /> Restore</button> },
        ]}
      />
    </div>
  );
}
