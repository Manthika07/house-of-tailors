import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, DollarSign, Layers, PackageCheck, PlusCircle, ShoppingCart, SlidersHorizontal, Store } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import MaterialNav from './MaterialNav';

export default function InventoryDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get('/api/materials/dashboard').then(setData).catch(() => {});
  }, []);
  if (!data) return <div className="hot-card">Loading Inventory Dashboard...</div>;
  const { summary, byCategory, lowStock, recentMovements, pendingPOs } = data;

  const kpis = [
    { label: 'Total Materials', val: summary.totalMaterials, icon: Layers, to: '/materials' },
    { label: 'Total Stock Value', val: formatLKR(summary.totalStockValue), icon: DollarSign, to: '/materials/reports' },
    { label: 'Available Stock', val: summary.availableStock, icon: PackageCheck, to: '/materials' },
    { label: 'Low Stock Items', val: summary.lowStockItems, icon: AlertTriangle, to: '/materials/low-stock', overdue: summary.lowStockItems > 0 },
    { label: 'Out of Stock', val: summary.outOfStock, icon: AlertTriangle, to: '/materials/low-stock', overdue: summary.outOfStock > 0 },
    { label: 'Pending Purchases', val: summary.pendingPurchases, icon: ShoppingCart, to: '/materials/purchases' },
    { label: 'Stock In Today', val: summary.stockInToday, icon: ArrowDownLeft, to: '/materials/stock-in' },
    { label: 'Stock Out Today', val: summary.stockOutToday, icon: ArrowUpRight, to: '/materials/stock-out' },
  ];

  return (
    <div>
      <PageHeader
        title="Inventory Dashboard"
        subtitle="Fabrics, threads, buttons, zippers, linings, and tailoring accessories overview"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/materials/stock-in')}><ArrowDownLeft size={14} /> Stock In</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/materials/stock-out')}><ArrowUpRight size={14} /> Issue</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/materials/purchases/new')}><ShoppingCart size={14} /> New PO</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/materials/adjustments')}><SlidersHorizontal size={14} /> Adjust</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/suppliers/new')}><Store size={14} /> Add Supplier</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/materials/new')}><PlusCircle size={15} /> Add Material</button>
          </div>
        }
      />
      <MaterialNav />

      <div className="om-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className={`om-kpi-card ${k.overdue ? 'overdue' : ''}`} onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value" style={{ fontSize: typeof k.val === 'string' ? '1.05rem' : undefined }}>{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Stock & Valuation by Category</h3>
          {byCategory.map((c) => (
            <div key={c.category} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <span>{c.category} ({c.count})</span>
              <strong>{formatLKR(c.value)}</strong>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem', color: '#991B1B' }}>Low Stock Alerts ({lowStock.length})</h3>
          {lowStock.length === 0 ? <p style={{ fontSize: '0.82rem', color: '#166534' }}>All materials healthy.</p> : lowStock.map((m) => (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/materials/${m.id}`)}>{m.name}</button>
              <span className="badge badge-red">{m.available_qty} / {m.reorder_level} {m.unit}</span>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Pending Purchase Orders</h3>
          {pendingPOs.length === 0 ? <p style={{ fontSize: '0.82rem', color: '#6B6A65' }}>No pending POs.</p> : pendingPOs.map((po) => (
            <div key={po.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <strong>{po.po_number}</strong> · {po.supplier_name}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                <span style={{ color: '#6B6A65' }}>{formatLKR(po.total_amount)}</span>
                <StatusBadge status={po.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recent Stock Movements</h3>
          <button type="button" className="om-link" onClick={() => navigate('/materials/history')}>Full Ledger →</button>
        </div>
        <table className="hot-table">
          <thead><tr><th>Ref</th><th>Material</th><th>Type</th><th>Qty</th><th>Prev → New</th><th>Reason</th><th>By</th></tr></thead>
          <tbody>
            {recentMovements.map((x) => (
              <tr key={x.id}>
                <td><strong>{x.reference_no || x.id}</strong></td>
                <td>{x.material_name}</td>
                <td><StatusBadge status={x.movement_type} /></td>
                <td>{x.quantity} {x.unit}</td>
                <td>{x.previous_qty ?? '-'} → <strong>{x.new_qty ?? '-'}</strong></td>
                <td>{x.reason || x.issue_type}</td>
                <td>{x.recorded_by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
