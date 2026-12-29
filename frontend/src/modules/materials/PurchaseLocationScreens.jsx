import { useEffect, useState } from 'react';
import { Download, MapPin, PlusCircle, Printer, RotateCcw, ShoppingCart } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import MaterialNav from './MaterialNav';

const INVENTORY_REPORTS = [
  'Current Stock Report', 'Stock Valuation', 'Low Stock Report', 'Out-of-Stock Report',
  'Stock In Report', 'Stock Out Report', 'Stock Movement Report', 'Material Consumption',
  'Purchase Report', 'Supplier Report', 'Stock Adjustment Report', 'Stock by Location',
  'Damaged Stock Report', 'Material Usage by Order',
];

export function PurchaseOrdersScreen() {
  const { navigate } = useRouter();
  const [pos, setPos] = useState([]);
  const load = () => api.get('/api/materials/purchases').then((d) => setPos(d.purchases || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function setStatus(id, status) {
    await api.patch(`/api/materials/purchases/${id}/status`, { status });
    load();
  }

  return (
    <div>
      <PageHeader title="Purchase Management" subtitle="Purchase orders do not increase stock until received via Stock In (GRN)" actions={<button type="button" className="btn-gold" onClick={() => navigate('/materials/purchases/new')}><PlusCircle size={15} /> Create Purchase Order</button>} />
      <MaterialNav />
      <DataTable
        rows={pos}
        exportName="purchase-orders.csv"
        columns={[
          { header: 'PO Number', accessor: 'po_number', render: (r) => <strong>{r.po_number}</strong> },
          { header: 'Supplier', accessor: 'supplier_name' },
          { header: 'Order Date', accessor: 'order_date' },
          { header: 'Expected', accessor: 'expected_date' },
          { header: 'Total', accessor: 'total_amount', render: (r) => formatLKR(r.total_amount) },
          {
            header: 'Status',
            accessor: 'status',
            render: (r) => (
              <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} style={{ padding: '0.25rem', borderRadius: 6, border: '1px solid #E8E5DE' }}>
                {['Draft', 'Pending Approval', 'Approved', 'Sent to Supplier', 'Partially Received', 'Fully Received', 'Cancelled', 'Closed'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ),
          },
          { header: 'Receive', render: () => <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/materials/stock-in')}>GRN</button> },
        ]}
      />
    </div>
  );
}

export function PurchaseOrderFormScreen() {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({ supplierName: '', expectedDate: '2027-01-10', materialId: '', qty: 20, unitCost: 1850, notes: '' });

  useEffect(() => {
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setForm((f) => ({ ...f, materialId: d.materials[0].id, unitCost: d.materials[0].unit_cost }));
    });
    api.get('/api/suppliers').then((d) => {
      setSuppliers(d.suppliers || []);
      if (d.suppliers?.[0]) setForm((f) => ({ ...f, supplierName: d.suppliers[0].name }));
    });
  }, []);

  async function submit(e) {
    e.preventDefault();
    const mat = materials.find((m) => m.id === form.materialId);
    await api.post('/api/materials/purchases', {
      supplierName: form.supplierName,
      expectedDate: form.expectedDate,
      items: [{ materialId: form.materialId, name: mat?.name || 'Material', qty: Number(form.qty), unit: mat?.unit || 'meters', unitCost: Number(form.unitCost) }],
      notes: form.notes,
    });
    navigate('/materials/purchases');
  }

  return (
    <div>
      <PageHeader title="Create Purchase Order" subtitle="Submit PO for approval and supplier fulfillment" />
      <MaterialNav />
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Supplier</label>
            <select value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })}>
              {suppliers.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Expected Delivery Date</label><input type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} /></div>
          <div className="hot-field"><label>Material</label>
            <select value={form.materialId} onChange={(e) => {
              const m = materials.find((x) => x.id === e.target.value);
              setForm({ ...form, materialId: e.target.value, unitCost: m?.unit_cost || 0 });
            }}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} · {m.name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Quantity</label><input type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></div>
          <div className="hot-field"><label>Unit Cost (LKR)</label><input type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></div>
          <div className="hot-field"><label>Total PO Value</label><input value={formatLKR(Number(form.qty) * Number(form.unitCost))} disabled /></div>
          <div className="hot-field full"><label>Purchase Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 14 }}><ShoppingCart size={15} /> Create Purchase Order</button>
      </form>
    </div>
  );
}

export function StockLocationsScreen() {
  const [locs, setLocs] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [newLoc, setNewLoc] = useState({ name: '', type: 'Branch Store', binsInfo: '' });
  const [transfer, setTransfer] = useState({ materialId: '', toLocation: 'Production Store', reason: '' });

  const load = () => {
    api.get('/api/materials/locations').then((d) => setLocs(d.locations || []));
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setTransfer((t) => ({ ...t, materialId: d.materials[0].id }));
    });
  };
  useEffect(() => { load(); }, []);

  async function addLocation(e) {
    e.preventDefault();
    if (!newLoc.name) return;
    await api.post('/api/materials/locations', newLoc);
    setNewLoc({ name: '', type: 'Branch Store', binsInfo: '' });
    load();
  }

  async function doTransfer(e) {
    e.preventDefault();
    await api.post('/api/materials/transfer', transfer);
    load();
  }

  return (
    <div>
      <PageHeader title="Stock Locations & Transfers" subtitle="Manage stores, racks, bins, and inter-store material transfers" />
      <MaterialNav />
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        {locs.map((l) => (
          <div key={l.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong style={{ color: '#9B7520' }}><MapPin size={14} style={{ verticalAlign: 'middle' }} /> {l.location_code}</strong>
              <span className="badge badge-gold">{l.items_count} SKUs</span>
            </div>
            <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>{l.name}</h3>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{l.type} · {l.bins_info}</div>
            <div style={{ fontSize: '0.84rem', marginTop: 6 }}>Valuation: <strong>{formatLKR(l.stock_value)}</strong></div>
          </div>
        ))}
      </div>

      <div className="hot-grid-2">
        <form className="hot-card" onSubmit={addLocation}>
          <h3 style={{ marginTop: 0 }}>Add Stock Location</h3>
          <div className="hot-field" style={{ marginBottom: 8 }}><label>Location Name</label><input value={newLoc.name} onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })} required /></div>
          <div className="hot-field" style={{ marginBottom: 8 }}><label>Bins / Shelves</label><input value={newLoc.binsInfo} onChange={(e) => setNewLoc({ ...newLoc, binsInfo: e.target.value })} /></div>
          <button type="submit" className="btn-gold btn-sm">+ Add Location</button>
        </form>

        <form className="hot-card" onSubmit={doTransfer}>
          <h3 style={{ marginTop: 0 }}>Transfer Material Between Locations</h3>
          <div className="hot-field" style={{ marginBottom: 8 }}><label>Material</label>
            <select value={transfer.materialId} onChange={(e) => setTransfer({ ...transfer, materialId: e.target.value })}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.location})</option>)}
            </select>
          </div>
          <div className="hot-field" style={{ marginBottom: 8 }}><label>Destination Store</label>
            <select value={transfer.toLocation} onChange={(e) => setTransfer({ ...transfer, toLocation: e.target.value })}>
              {locs.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-dark btn-sm">Transfer Stock</button>
        </form>
      </div>
    </div>
  );
}

export function InventoryReportsScreen() {
  const [mats, setMats] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setMats(d.materials || []));
  }, []);
  return (
    <div>
      <PageHeader
        title="Inventory Reports & Analytics"
        subtitle="14 dedicated inventory, valuation, consumption, and location reports"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline" onClick={() => exportCSV('inventory-report.csv', mats)}><Download size={15} /> Export Excel/CSV</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print / PDF</button>
          </div>
        }
      />
      <MaterialNav />
      <div className="hot-grid-3">
        {INVENTORY_REPORTS.map((r) => (
          <div key={r} className="hot-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.88rem' }}>{r}</strong>
            <button type="button" className="btn-outline btn-sm" onClick={() => exportCSV(`${r.toLowerCase().replace(/\s+/g, '-')}.csv`, mats)}>Export</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArchivedMaterialsScreen() {
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/materials/archived').then((d) => setRows(d.materials || []));
  useEffect(() => { load(); }, []);
  async function restore(id) {
    await api.patch(`/api/materials/${id}/restore`, {});
    load();
  }
  return (
    <div>
      <PageHeader title="Archived Materials" subtitle="Archived materials cannot be used in new transactions unless restored" />
      <MaterialNav />
      <DataTable
        rows={rows}
        emptyText="No archived materials."
        columns={[
          { header: 'Code', accessor: 'material_code' },
          { header: 'Name', accessor: 'name' },
          { header: 'Category', accessor: 'category' },
          { header: 'Last Stock', render: (r) => `${r.quantity} ${r.unit}` },
          { header: 'Archived At', accessor: 'archived_at' },
          { header: 'Reason', accessor: 'archive_reason' },
          { header: 'Action', render: (r) => <button type="button" className="btn-gold btn-sm" onClick={() => restore(r.id)}><RotateCcw size={13} /> Restore</button> },
        ]}
      />
    </div>
  );
}
