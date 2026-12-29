import { useEffect, useState } from 'react';
import { Archive, Edit, Eye, Layers, LayoutGrid, List, PlusCircle } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import MaterialNav from './MaterialNav';

const CAT_SPECS = {
  Fabrics: ['Width', 'GSM', 'Composition', 'Pattern', 'Roll Number'],
  Threads: ['Thread Type', 'Thickness', 'Spool Size', 'Brand'],
  Buttons: ['Button Type', 'Diameter', 'Material', 'Hole Count'],
  Zippers: ['Zipper Type', 'Length', 'Teeth Material', 'Closure Style'],
  Linings: ['Lining Type', 'Composition', 'Width', 'Texture'],
  Accessories: ['Accessory Type', 'Size', 'Material', 'Specifications'],
};

const CAT_UNITS = {
  Fabrics: 'meters',
  Threads: 'spools',
  Buttons: 'pcs',
  Zippers: 'pcs',
  Linings: 'meters',
  Accessories: 'pcs',
};

export function AllMaterialsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [view, setView] = useState('table');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const load = () => {
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    if (category) p.set('category', category);
    if (status) p.set('status', status);
    api.get(`/api/materials?${p.toString()}`).then((d) => setRows(d.materials || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function archive(m) {
    await api.patch(`/api/materials/${m.id}/archive`, {});
    load();
  }

  return (
    <div>
      <PageHeader
        title="All Materials"
        subtitle="Physical, reserved, and available tailoring inventory across all categories"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline" onClick={() => exportCSV('materials.csv', rows)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/materials/new')}><PlusCircle size={15} /> Add New Material</button>
          </div>
        }
      />
      <MaterialNav />

      <div className="hot-card no-print" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input placeholder="Search code, name, colour..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ height: 36, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
          <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
            <option value="">All Categories</option>
            {Object.keys(CAT_SPECS).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
            <option value="">All Stock Status</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}>Apply</button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={`btn-sm ${view === 'table' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('table')}><List size={14} /> Table</button>
          <button type="button" className={`btn-sm ${view === 'grid' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('grid')}><LayoutGrid size={14} /> Grid</button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="hot-grid-3">
          {rows.map((m) => (
            <div key={m.id} className="hot-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <strong style={{ color: '#9B7520' }}>{m.material_code}</strong>
                <StatusBadge status={m.stock_status} />
              </div>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>{m.name}</h3>
              <div style={{ fontSize: '0.8rem', color: '#6B6A65', marginBottom: 8 }}>{m.category} · {m.colour || '—'} · {m.location}</div>
              <div style={{ fontSize: '0.85rem', marginBottom: 10 }}>
                Available: <strong>{m.available_qty} {m.unit}</strong> (Reserved: {m.reserved_qty})
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/materials/${m.id}`)}>Details</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}/edit`)}>Edit</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="hot-card">
          <div className="hot-table-wrap">
            <table className="hot-table">
              <thead><tr><th>Code</th><th>Material Name</th><th>Category</th><th>Colour</th><th>Unit</th><th>Physical</th><th>Reserved</th><th>Available</th><th>Reorder</th><th>Unit Cost</th><th>Value</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td><button type="button" className="om-link" onClick={() => navigate(`/materials/${m.id}`)}>{m.material_code}</button></td>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.category}</td>
                    <td>{m.colour || '—'}</td>
                    <td>{m.unit}</td>
                    <td>{m.quantity}</td>
                    <td>{m.reserved_qty}</td>
                    <td><strong>{m.available_qty}</strong></td>
                    <td>{m.reorder_level}</td>
                    <td>{formatLKR(m.unit_cost)}</td>
                    <td>{formatLKR(m.stock_value)}</td>
                    <td><StatusBadge status={m.stock_status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 3 }}>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}`)}><Eye size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => archive(m)}><Archive size={13} /></button>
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

export function MaterialFormScreen({ materialId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(materialId);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    materialCode: '',
    name: '',
    category: 'Fabrics',
    subcategory: '',
    colour: '',
    unit: 'meters',
    quantity: 0,
    reorderLevel: 10,
    maxLevel: 200,
    reorderQty: 30,
    unitCost: 0,
    supplierName: '',
    location: 'Fabric Store',
    binRef: '',
    specs: {},
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/api/materials/${materialId}`).then(({ material: m }) => {
        setForm({
          materialCode: m.material_code || '',
          name: m.name || '',
          category: m.category || 'Fabrics',
          subcategory: m.subcategory || '',
          colour: m.colour || '',
          unit: m.unit || 'meters',
          quantity: m.quantity || 0,
          reorderLevel: m.reorder_level || 10,
          maxLevel: m.max_level || 200,
          reorderQty: m.reorder_qty || 30,
          unitCost: m.unit_cost || 0,
          supplierName: m.supplier_name || '',
          location: m.location || 'Main Store',
          binRef: m.bin_ref || '',
          specs: m.specs || {},
        });
      });
    }
  }, [materialId, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const res = isEdit
        ? await api.put(`/api/materials/${materialId}`, form)
        : await api.post('/api/materials', form);
      navigate(`/materials/${res.material.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Material' : 'Add New Material'} subtitle="Dynamic category-specific specifications and unit of measure" />
      <MaterialNav />
      {error && <div className="hot-alert-error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">A</span>Basic Information</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Material Code (blank = auto)</label><input value={form.materialCode} disabled={isEdit} onChange={(e) => setForm({ ...form, materialCode: e.target.value })} /></div>
            <div className="hot-field"><label>Material Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value, unit: CAT_UNITS[e.target.value] || 'pcs', specs: {} })}>
                {Object.keys(CAT_SPECS).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Subcategory</label><input value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} /></div>
            <div className="hot-field"><label>Colour</label><input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} /></div>
            <div className="hot-field"><label>Unit of Measurement</label>
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                <option value="meters">Meters</option><option value="yards">Yards</option><option value="rolls">Rolls</option><option value="spools">Spools</option><option value="cones">Cones</option><option value="pcs">Pieces</option><option value="packs">Packs</option>
              </select>
            </div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">B</span>{form.category} Specifications</span></h3>
          <div className="hot-grid-3">
            {(CAT_SPECS[form.category] || []).map((field) => {
              const key = field.toLowerCase().replace(/\s+/g, '_');
              return (
                <div key={key} className="hot-field">
                  <label>{field}</label>
                  <input value={form.specs[key] || ''} onChange={(e) => setForm({ ...form, specs: { ...form.specs, [key]: e.target.value } })} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">C</span>Stock & Purchase Information</span></h3>
          <div className="hot-form-grid">
            {!isEdit && <div className="hot-field"><label>Opening Stock ({form.unit})</label><input type="number" step="0.1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>}
            <div className="hot-field"><label>Minimum / Reorder Level</label><input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></div>
            <div className="hot-field"><label>Suggested Reorder Qty</label><input type="number" value={form.reorderQty} onChange={(e) => setForm({ ...form, reorderQty: e.target.value })} /></div>
            <div className="hot-field"><label>Unit Cost (LKR)</label><input type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></div>
            <div className="hot-field"><label>Supplier</label><input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
            <div className="hot-field"><label>Stock Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          </div>
        </div>

        <button type="submit" className="btn-gold">{isEdit ? 'Save Material Changes' : 'Register Material'}</button>
      </form>
    </div>
  );
}

export function MaterialDetailScreen({ materialId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');
  useEffect(() => {
    api.get(`/api/materials/${materialId}`).then(setData).catch(() => {});
  }, [materialId]);
  if (!data) return <div className="hot-card">Loading material profile...</div>;
  const { material: m, movements } = data;
  const tabs = ['Overview', 'Specifications', 'Stock Info', 'Stock Movements', 'Suppliers'];

  return (
    <div>
      <PageHeader
        title={`${m.name} (${m.material_code})`}
        subtitle={`${m.category} · ${m.location} · ${m.supplier_name || 'No supplier'}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={m.stock_status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}/edit`)}>Edit</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/materials/stock-in')}>Stock In</button>
            <button type="button" className="btn-dark btn-sm" onClick={() => navigate('/materials/stock-out')}>Issue Stock</button>
          </div>
        }
      />
      <MaterialNav />
      <div className="hot-grid-4">
        <div className="hot-card"><div className="om-kpi-label">Physical Stock</div><div className="om-kpi-value">{m.quantity} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Reserved</div><div className="om-kpi-value">{m.reserved_qty} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Available</div><div className="om-kpi-value">{m.available_qty} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Stock Value</div><div className="om-kpi-value" style={{ fontSize: '1.05rem' }}>{formatLKR(m.stock_value)}</div></div>
      </div>
      <div className="hot-subnav">
        {tabs.map((t) => <button key={t} type="button" className={`hot-subnav-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Overview' && <div className="hot-card"><p><strong>Colour:</strong> {m.colour || '—'}</p><p><strong>Subcategory:</strong> {m.subcategory || '—'}</p><p><strong>Unit Cost:</strong> {formatLKR(m.unit_cost)}</p></div>}
      {tab === 'Specifications' && <div className="hot-card">{Object.entries(m.specs || {}).map(([k, v]) => <p key={k} style={{ textTransform: 'capitalize' }}><strong>{k.replace(/_/g, ' ')}:</strong> {v}</p>)}</div>}
      {tab === 'Stock Info' && <div className="hot-card"><p><strong>Reorder Level:</strong> {m.reorder_level} {m.unit}</p><p><strong>Max Level:</strong> {m.max_level} {m.unit}</p><p><strong>Location:</strong> {m.location}</p></div>}
      {tab === 'Suppliers' && <div className="hot-card"><p><strong>Preferred Supplier:</strong> {m.supplier_name || '—'}</p></div>}
      {tab === 'Stock Movements' && (
        <div className="hot-card">
          <table className="hot-table">
            <thead><tr><th>Ref</th><th>Type</th><th>Qty</th><th>Prev → New</th><th>Reason</th><th>By</th><th>Date</th></tr></thead>
            <tbody>{movements.map((x) => <tr key={x.id}><td>{x.reference_no || x.id}</td><td><StatusBadge status={x.movement_type} /></td><td>{x.quantity}</td><td>{x.previous_qty ?? '-'} → {x.new_qty ?? '-'}</td><td>{x.reason}</td><td>{x.recorded_by}</td><td>{x.created_at}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function MaterialCategoriesScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setRows(d.materials || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Material Categories" subtitle="Category-specific inventory fields and units" />
      <MaterialNav />
      <div className="hot-grid-3">
        {Object.entries(CAT_SPECS).map(([cat, fields]) => (
          <div key={cat} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><Layers size={16} color="#C49A3A" /> {cat}</h3>
              <span className="badge badge-gold">{rows.filter((m) => m.category === cat).length} items</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: 8 }}>Default unit: <strong>{CAT_UNITS[cat]}</strong></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{fields.map((f) => <span key={f} className="badge badge-gray">{f}</span>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
