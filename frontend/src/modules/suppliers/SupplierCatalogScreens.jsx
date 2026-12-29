import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SupplierNav from './SupplierNav';

// ---------------- SUPPLIER CATEGORIES ----------------
export function SupplierCategoriesScreen() {
  const [cats, setCats] = useState([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', associatedMaterialTypes: '', description: '' });

  const load = () => api.get('/api/suppliers-mgmt/categories').then((d) => setCats(d.categories || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    await api.post('/api/suppliers-mgmt/categories', form);
    setAdding(false);
    setForm({ name: '', associatedMaterialTypes: '', description: '' });
    load();
  }

  async function toggle(c) {
    await api.put(`/api/suppliers-mgmt/categories/${c.id}`, { status: c.status === 'Active' ? 'Inactive' : 'Active' });
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Supplier Categories" subtitle="Classify fabric mills, thread, button, zipper, lining, trim & service vendors" actions={<button type="button" className="btn-gold" onClick={() => setAdding((a) => !a)}><Plus size={14} /> Add Category</button>} />
      {adding && (
        <form className="hot-card" style={{ marginBottom: '1rem', maxWidth: 640 }} onSubmit={save}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Category Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Material Types</label><input value={form.associatedMaterialTypes} onChange={(e) => setForm({ ...form, associatedMaterialTypes: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: '0.8rem' }}><button type="submit" className="btn-gold btn-sm">Save Category</button></div>
        </form>
      )}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Category Name</th><th>Material Types</th><th>Description</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.code}</strong></td>
                <td>{c.name}</td>
                <td>{c.associated_material_types || '—'}</td>
                <td style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{c.description}</td>
                <td><StatusBadge status={c.status} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => toggle(c)}>{c.status === 'Active' ? 'Disable' : 'Enable'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- SUPPLIER MATERIALS ----------------
export function SupplierMaterialsScreen() {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [masterMats, setMasterMats] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: '', materialId: '', supplierProductCode: '', productName: '', category: 'Fabrics', unit: 'meters', unitPrice: '', minOrderQty: 10, leadTimeDays: 7 });

  const load = () => {
    Promise.all([
      api.get('/api/suppliers-mgmt/materials'),
      api.get('/api/suppliers-mgmt/suppliers'),
      api.get('/api/materials'),
    ]).then(([sm, s, m]) => {
      setMaterials(sm.materials || []);
      setSuppliers(s.suppliers || []);
      setMasterMats(m.materials || []);
      if (!form.supplierId && s.suppliers?.[0]?.id) setForm((f) => ({ ...f, supplierId: s.suppliers[0].id }));
    }).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    await api.post('/api/suppliers-mgmt/materials', { ...form, unitPrice: Number(form.unitPrice) });
    setModalOpen(false);
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Supplier Materials" subtitle="Vendor-specific catalogues linked to master Materials & Stock (no duplicate inventory items)" actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Add Supplier Material</button>} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Vendor Code</th><th>Material</th><th>Supplier</th><th>Master Stock Link</th><th>Unit</th><th>Quoted Price</th><th>MOQ</th><th>Lead Time</th><th>Availability</th><th>Action</th></tr></thead>
          <tbody>
            {materials.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.supplier_product_code}</strong></td>
                <td>{m.product_name}</td>
                <td>{m.supplier_name}</td>
                <td>{m.master_code ? `${m.master_code} (${m.stock_qty} ${m.unit})` : 'Unlinked'}</td>
                <td>{m.unit}</td>
                <td style={{ fontWeight: 700 }}>{formatLKR(m.unit_price)}</td>
                <td>{m.min_order_qty}</td>
                <td>{m.lead_time_days}d</td>
                <td><StatusBadge status={m.availability === 'Available' ? 'Active' : 'Inactive'} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/suppliers/materials/${m.id}`)}>Details / Price History</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 500 }} onSubmit={save}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Add Supplier Material</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Supplier *</label><select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Link Master Material (prevents duplicates)</label><select value={form.materialId} onChange={(e) => { const mm = masterMats.find((x) => x.id === e.target.value); setForm({ ...form, materialId: e.target.value, productName: mm ? mm.name : form.productName, category: mm ? mm.category : form.category, unit: mm ? mm.unit : form.unit }); }}><option value="">None (custom vendor item)</option>{masterMats.map((m) => <option key={m.id} value={m.id}>{m.material_code} — {m.name}</option>)}</select></div>
              <div className="hot-field"><label>Vendor Code *</label><input required value={form.supplierProductCode} onChange={(e) => setForm({ ...form, supplierProductCode: e.target.value })} placeholder="V-WOOL-120" /></div>
              <div className="hot-field"><label>Product Name *</label><input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} /></div>
              <div className="hot-field"><label>Unit Price (LKR) *</label><input type="number" required min={0} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></div>
              <div className="hot-field"><label>MOQ</label><input type="number" min={1} value={form.minOrderQty} onChange={(e) => setForm({ ...form, minOrderQty: Number(e.target.value) })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save Material</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function SupplierMaterialDetailScreen({ materialId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [newPrice, setNewPrice] = useState('');
  const [reason, setReason] = useState('');

  const load = () => api.get(`/api/suppliers-mgmt/materials/${materialId}`).then((d) => { setData(d); setNewPrice(String(d.material.unit_price)); }).catch(() => {});
  useEffect(() => { load(); }, [materialId]);

  if (!data) return <div className="hot-card">Loading material...</div>;
  const { material: m, priceHistory } = data;

  async function updatePrice(e) {
    e.preventDefault();
    await api.put(`/api/suppliers-mgmt/materials/${m.id}`, { unitPrice: Number(newPrice), priceChangeReason: reason });
    setReason('');
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title={`${m.product_name} (${m.supplier_product_code})`} subtitle={`Supplier: ${m.supplier_name}`} actions={<button type="button" className="btn-outline" onClick={() => navigate('/suppliers/materials')}>Back</button>} />
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Quoted Pricing & Update</h3>
          <p><strong>Current Quoted Price:</strong> {formatLKR(m.unit_price)} / {m.unit}</p>
          <p><strong>Master Stock Link:</strong> {m.master_code ? `${m.master_code} (${m.stock_qty} ${m.unit} on hand)` : 'Not linked'}</p>
          <form onSubmit={updatePrice} className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '1rem' }}>
            <div className="hot-field"><label>New Price (LKR)</label><input type="number" required value={newPrice} onChange={(e) => setNewPrice(e.target.value)} /></div>
            <div className="hot-field"><label>Reason</label><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="FX change / mill revision" /></div>
            <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn-gold btn-sm">Update Price (Logs History)</button></div>
          </form>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Historical Price Changes</h3>
          {priceHistory.length === 0 ? <p style={{ color: '#6B6A65' }}>No price revisions logged yet.</p> : (
            <table className="hot-table">
              <thead><tr><th>Old</th><th>New</th><th>Reason</th><th>By</th><th>Date</th></tr></thead>
              <tbody>{priceHistory.map((h) => <tr key={h.id}><td>{formatLKR(h.old_price)}</td><td><strong>{formatLKR(h.new_price)}</strong></td><td>{h.reason}</td><td>{h.changed_by}</td><td>{String(h.created_at).slice(0, 10)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
