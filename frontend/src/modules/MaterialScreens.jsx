import { useEffect, useState } from 'react';
import { AlertTriangle, Layers, PlusCircle } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';

const MATERIAL_TABS = [
  { label: 'Inventory Dashboard', path: '/materials/overview' },
  { label: 'Stock List', path: '/materials' },
  { label: 'Add Material', path: '/materials/new' },
  { label: 'Stock In', path: '/materials/stock-in' },
  { label: 'Stock Out', path: '/materials/stock-out' },
  { label: 'Adjustments', path: '/materials/adjustments' },
  { label: 'Movement History', path: '/materials/history' },
  { label: 'Low Stock Items', path: '/materials/low-stock' },
  { label: 'Categories', path: '/materials/categories' },
];

const MATERIAL_CATEGORIES = ['Fabrics', 'Threads', 'Buttons', 'Zippers', 'Linings', 'Accessories', 'Other Tailoring Materials'];

export function MaterialDashboardScreen() {
  const [data, setData] = useState({ materials: [], movements: [] });
  useEffect(() => {
    api.get('/api/materials').then(setData).catch(() => {});
  }, []);

  const valuation = data.materials.reduce((s, m) => s + Number(m.quantity) * Number(m.unit_cost), 0);
  const lowCount = data.materials.filter((m) => m.quantity <= m.reorder_level).length;

  return (
    <div>
      <PageHeader title="Inventory Dashboard" subtitle="Real-time fabric, thread, and accessory stock valuation" />
      <SubNavTabs items={MATERIAL_TABS} />
      <div className="hot-grid-4">
        <StatCard label="Total Material SKUs" value={data.materials.length} icon={Layers} />
        <StatCard label="Low Stock Alerts" value={lowCount} icon={AlertTriangle} />
        <StatCard label="Inventory Valuation" value={formatLKR(valuation)} />
        <StatCard label="Recent Movements" value={data.movements.length} />
      </div>
    </div>
  );
}

export function MaterialListScreen({ lowStockOnly = false }) {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setMaterials(d.materials || [])).catch(() => {});
  }, []);

  const rows = lowStockOnly ? materials.filter((m) => m.quantity <= m.reorder_level) : materials;

  return (
    <div>
      <PageHeader
        title={lowStockOnly ? 'Low Stock Items' : 'Materials & Stock List'}
        subtitle="Fabrics, threads, buttons, zippers, linings, and accessories"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/materials/new')}><PlusCircle size={15} /> Add Material</button>}
      />
      <SubNavTabs items={MATERIAL_TABS} />
      <DataTable
        rows={rows}
        exportName="house-of-tailors-inventory.csv"
        columns={[
          { header: 'Code', accessor: 'material_code', render: (r) => <strong>{r.material_code}</strong> },
          { header: 'Material Name', accessor: 'name' },
          { header: 'Category', accessor: 'category' },
          { header: 'Available', accessor: 'quantity', render: (r) => `${r.quantity} ${r.unit}` },
          { header: 'Min Level', accessor: 'reorder_level', render: (r) => `${r.reorder_level} ${r.unit}` },
          { header: 'Unit Cost', accessor: 'unit_cost', render: (r) => formatLKR(r.unit_cost) },
          { header: 'Supplier', accessor: 'supplier_name' },
          { header: 'Location', accessor: 'location' },
          { header: 'Status', render: (r) => <StatusBadge status={r.quantity <= r.reorder_level ? 'Low Stock' : 'Active'} /> },
        ]}
      />
    </div>
  );
}

export function MaterialFormScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', category: 'Fabrics', unit: 'meters', quantity: 20, reorderLevel: 10, unitCost: 2500, supplierName: '', location: 'Main Store' });

  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/materials', form);
    navigate('/materials');
  }

  return (
    <div>
      <PageHeader title="Add New Material" subtitle="Register fabric, trim, or tailoring accessory" />
      <SubNavTabs items={MATERIAL_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Material Name *</label><input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Unit (meters, pcs, spools)</label><input type="text" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
          <div className="hot-field"><label>Initial Quantity</label><input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="hot-field"><label>Minimum Stock Level</label><input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></div>
          <div className="hot-field"><label>Unit Cost (LKR)</label><input type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></div>
          <div className="hot-field"><label>Supplier</label><input type="text" value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
          <div className="hot-field"><label>Stock Location</label><input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem', display: 'flex', gap: '0.65rem' }}>
          <button type="submit" className="btn-gold">Save Material</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/materials')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function StockMovementScreen({ movementType = 'IN' }) {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState('');
  const [quantity, setQuantity] = useState(5);
  const [reason, setReason] = useState('');

  useEffect(() => {
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setMaterialId(d.materials[0].id);
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    await api.post(`/api/materials/${materialId}/move`, { movementType, quantity, reason });
    navigate('/materials/history');
  }

  const title = movementType === 'IN' ? 'Stock In (Purchase / Restock)' : movementType === 'OUT' ? 'Stock Out (Production Issue)' : 'Stock Adjustment (Audit)';

  return (
    <div>
      <PageHeader title={title} subtitle="Update inventory quantities and record movement audit trail" />
      <SubNavTabs items={MATERIAL_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Select Material</label>
            <select value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} · {m.name} (Current: {m.quantity} {m.unit})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>{movementType === 'ADJUST' ? 'New Adjusted Quantity' : 'Quantity'}</label>
            <input type="number" step="0.1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </div>
          <div className="hot-field full">
            <label>Reason / Reference</label>
            <input type="text" placeholder="e.g. Supplier delivery PO-204 / Issued to HOT-2026-1048" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        <div style={{ marginTop: '1.2rem' }}>
          <button type="submit" className="btn-gold">Record {movementType} Movement</button>
        </div>
      </form>
    </div>
  );
}

export function StockHistoryScreen() {
  const [movements, setMovements] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setMovements(d.movements || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Stock Movement History" subtitle="Complete ledger of stock-in, stock-out, and adjustments" />
      <SubNavTabs items={MATERIAL_TABS} />
      <DataTable
        rows={movements}
        exportName="stock-movements.csv"
        columns={[
          { header: 'Code', accessor: 'material_code' },
          { header: 'Material', accessor: 'material_name' },
          { header: 'Type', accessor: 'movement_type', render: (r) => <StatusBadge status={r.movement_type} /> },
          { header: 'Quantity', accessor: 'quantity' },
          { header: 'Reason', accessor: 'reason' },
          { header: 'Recorded By', accessor: 'recorded_by' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}

export function MaterialCategoriesScreen() {
  const [materials, setMaterials] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setMaterials(d.materials || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Material Categories" subtitle="Inventory grouped by tailoring material category" />
      <SubNavTabs items={MATERIAL_TABS} />
      <div className="hot-grid-3">
        {MATERIAL_CATEGORIES.map((cat) => {
          const count = materials.filter((m) => m.category === cat).length;
          return (
            <div key={cat} className="hot-card">
              <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem' }}>{cat}</h3>
              <div style={{ fontSize: '0.85rem', color: '#6B6A65' }}>{count} active items</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
