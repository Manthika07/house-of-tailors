import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader } from '../../components/ui';
import { SupplierPaymentsScreen } from '../payments/OutstandingSupplierRefundScreens';
import SupplierNav from './SupplierNav';

// ---------------- SUPPLIER PERFORMANCE ----------------
export function SupplierPerformanceScreen() {
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: '', qualityScore: 4, deliveryScore: 4, pricingScore: 4, communicationScore: 4, supportScore: 4, notes: '' });

  const load = () => {
    api.get('/api/suppliers-mgmt/performance').then((d) => {
      setRows(d.performance || []);
      if (!form.supplierId && d.performance?.[0]?.supplier_id) setForm((f) => ({ ...f, supplierId: d.performance[0].supplier_id }));
    }).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    await api.post('/api/suppliers-mgmt/evaluations', form);
    setModalOpen(false);
    setForm({ ...form, notes: '' });
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Supplier Performance" subtitle="Evidence-based metrics calculated strictly from confirmed GRNs, POs & recorded evaluations" actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Record Evaluation</button>} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Supplier</th><th>Category</th><th>POs</th><th>Accepted Qty</th><th>Rejected Qty</th><th>Acceptance Rate</th><th>Lead Time</th><th>Avg Evaluation</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.supplier_id}>
                <td>{r.supplier_code}</td>
                <td><strong>{r.name}</strong></td>
                <td>{r.category}</td>
                <td>{r.total_orders}</td>
                <td style={{ color: '#1F7A2B', fontWeight: 600 }}>{r.accepted_qty}</td>
                <td style={{ color: r.rejected_qty > 0 ? '#B42318' : '#6B6A65' }}>{r.rejected_qty}</td>
                <td>{r.acceptance_rate !== null ? <strong>{r.acceptance_rate}%</strong> : <span style={{ color: '#6B6A65' }}>No GRN data</span>}</td>
                <td>{r.lead_time_days} days</td>
                <td>{r.avg_score !== null ? <strong>{r.avg_score} / 5.0 ({r.eval_count})</strong> : <span style={{ color: '#6B6A65' }}>Not evaluated</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 460 }} onSubmit={save}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Supplier Evaluation</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Supplier *</label><select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>{rows.map((r) => <option key={r.supplier_id} value={r.supplier_id}>{r.name}</option>)}</select></div>
              {[['qualityScore', 'Quality (1-5)'], ['deliveryScore', 'Delivery (1-5)'], ['pricingScore', 'Pricing (1-5)'], ['communicationScore', 'Communication (1-5)'], ['supportScore', 'Support (1-5)']].map(([k, lbl]) => (
                <div key={k} className="hot-field"><label>{lbl}</label><input type="number" min={1} max={5} step="0.1" value={form[k]} onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })} /></div>
              ))}
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Evaluation Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save Evaluation</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- SUPPLIER HISTORY ----------------
export function SupplierHistoryScreen() {
  const [activities, setActivities] = useState([]);
  useEffect(() => { api.get('/api/suppliers-mgmt/history').then((d) => setActivities(d.activities || [])).catch(() => {}); }, []);

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Supplier History" subtitle="Complete audit timeline of registrations, approvals, GRNs, invoices, price changes & evaluations" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Supplier</th><th>Action</th><th>Details</th><th>Actor</th><th>Timestamp</th></tr></thead>
          <tbody>
            {activities.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.supplier_name || 'Supplier'}</strong> ({a.supplier_code || '—'})</td>
                <td>{a.action}</td>
                <td>{a.details}</td>
                <td>{a.actor}</td>
                <td>{String(a.created_at).slice(0, 16)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Reuse central Payments ledger supplier settlement UI with Supplier Management note
export function SupplierPaymentsBridgeScreen() {
  return <SupplierPaymentsScreen />;
}
