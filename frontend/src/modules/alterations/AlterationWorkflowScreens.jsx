import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, DollarSign, UserCheck, XCircle } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import AlterationNav from './AlterationNav';

const ALT_WORKFLOW = [
  'Requested',
  'Under Assessment',
  'Awaiting Customer Approval',
  'Assigned',
  'In Progress',
  'Quality Inspection',
  'Ready for Collection',
];

// SCREEN 04: ASSESSMENT
export function AlterationAssessmentScreen() {
  const [rows, setRows] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [result, setResult] = useState('Approved for Alteration');
  const [notes, setNotes] = useState('');
  const [compare, setCompare] = useState([{ field: 'Waist', original: '34 in', current: '36 in', required: '34 in' }]);
  const [feedback, setFeedback] = useState('');

  const load = () => {
    api.get('/api/alterations').then((d) => {
      const list = d.alterations || [];
      setRows(list);
      const first = list.find((x) => x.id === selectedId) || list[0];
      if (first) {
        setSelectedId(first.id);
        setCompare(first.measurement_compare?.length ? first.measurement_compare : [{ field: 'Waist', original: '', current: '', required: '' }]);
        setNotes(first.assessment_notes || '');
      }
    });
  };
  useEffect(() => { load(); }, []);

  async function save(nextStatus) {
    await api.put(`/api/alterations/${selectedId}`, {
      assessmentResult: result,
      assessmentNotes: notes,
      measurementCompare: compare,
      status: nextStatus,
      historyAction: 'Assessment Saved',
    });
    setFeedback(`Assessment saved (${result}).`);
    load();
  }

  return (
    <div>
      <PageHeader title="Alteration Assessment" subtitle="Inspect garments, compare original vs required measurements, and record feasibility" />
      <AlterationNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <div className="hot-card" style={{ marginBottom: '1rem' }}>
        <label style={{ fontWeight: 600, fontSize: '0.84rem', marginRight: 10 }}>Select Alteration:</label>
        <select value={selectedId} onChange={(e) => {
          setSelectedId(e.target.value);
          const a = rows.find((x) => x.id === e.target.value);
          if (a) setCompare(a.measurement_compare?.length ? a.measurement_compare : [{ field: 'Waist', original: '', current: '', required: '' }]);
        }} style={{ height: 36, minWidth: 300, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.7rem' }}>
          {rows.map((r) => <option key={r.id} value={r.id}>{r.alteration_no} · {r.customer_name} ({r.garment})</option>)}
        </select>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Measurement Comparison</h3>
          <table className="hot-table">
            <thead><tr><th>Field</th><th>Original</th><th>Current</th><th>Required</th></tr></thead>
            <tbody>
              {compare.map((row, idx) => (
                <tr key={idx}>
                  <td><input value={row.field} onChange={(e) => setCompare(compare.map((x, i) => i === idx ? { ...x, field: e.target.value } : x))} style={{ width: '100%', padding: 4, border: '1px solid #E8E5DE', borderRadius: 4 }} /></td>
                  <td><input value={row.original} onChange={(e) => setCompare(compare.map((x, i) => i === idx ? { ...x, original: e.target.value } : x))} style={{ width: '100%', padding: 4, border: '1px solid #E8E5DE', borderRadius: 4 }} /></td>
                  <td><input value={row.current} onChange={(e) => setCompare(compare.map((x, i) => i === idx ? { ...x, current: e.target.value } : x))} style={{ width: '100%', padding: 4, border: '1px solid #E8E5DE', borderRadius: 4 }} /></td>
                  <td><input value={row.required} onChange={(e) => setCompare(compare.map((x, i) => i === idx ? { ...x, required: e.target.value } : x))} style={{ width: '100%', padding: 4, border: '1px solid #E8E5DE', borderRadius: 4 }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => setCompare([...compare, { field: '', original: '', current: '', required: '' }])}>+ Add Row</button>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Assessment Result</h3>
          <div className="hot-field" style={{ marginBottom: 10 }}>
            <label>Result</label>
            <select value={result} onChange={(e) => setResult(e.target.value)}>
              <option>Approved for Alteration</option>
              <option>Requires Customer Clarification</option>
              <option>Requires Additional Charges</option>
              <option>Not Feasible</option>
              <option>Requires New Garment / Replacement</option>
            </select>
          </div>
          <div className="hot-field" style={{ marginBottom: 12 }}>
            <label>Inspector Comments</label>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn-gold" onClick={() => save('Awaiting Customer Approval')}>Approve & Move to Charges</button>
            <button type="button" className="btn-outline" onClick={() => save('Under Assessment')}>Save Draft Assessment</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// SCREEN 05: ASSIGN TAILOR
export function AlterationAssignScreen() {
  const [alts, setAlts] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [altId, setAltId] = useState('');
  const [tailorId, setTailorId] = useState('');
  const [hours, setHours] = useState(3);
  const [feedback, setFeedback] = useState('');

  const load = () => {
    api.get('/api/alterations').then((d) => {
      setAlts(d.alterations || []);
      if (!altId && d.alterations?.[0]) setAltId(d.alterations[0].id);
    });
    api.get('/api/production/workload').then((d) => {
      setTailors(d.tailors || []);
      if (!tailorId && d.tailors?.[0]) setTailorId(d.tailors[0].id);
    });
  };
  useEffect(() => { load(); }, []);

  async function assign(e) {
    e.preventDefault();
    await api.post(`/api/alterations/${altId}/assign`, { tailorId, estimatedHours: hours });
    setFeedback('Tailor assigned to alteration (history preserved).');
    load();
  }

  return (
    <div>
      <PageHeader title="Assign Tailor (Alterations)" subtitle="Allocate alteration work based on specialization and available hours" />
      <AlterationNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        {tailors.map((t) => (
          <div key={t.id} className="hot-card" onClick={() => setTailorId(t.id)} style={{ cursor: 'pointer', borderColor: tailorId === t.id ? '#C49A3A' : undefined, background: tailorId === t.id ? '#FAF5E8' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{t.full_name}</strong><StatusBadge status={t.availability} /></div>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', margin: '4px 0' }}>{t.specialization}</div>
            <div style={{ fontSize: '0.8rem' }}>Free: <strong>{t.available_hours} hrs</strong> · Active: {t.active_jobs}</div>
          </div>
        ))}
      </div>
      <form className="hot-card" onSubmit={assign}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Alteration Job</label><select value={altId} onChange={(e) => setAltId(e.target.value)}>{alts.map((a) => <option key={a.id} value={a.id}>{a.alteration_no} · {a.garment} ({a.tailor_name || 'Unassigned'})</option>)}</select></div>
          <div className="hot-field"><label>Estimated Hours</label><input type="number" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 12 }}><UserCheck size={15} /> Assign Tailor</button>
      </form>
    </div>
  );
}

// SCREEN 06: TRACKING
export function AlterationTrackingScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/alterations').then((d) => setRows(d.alterations || []));
  useEffect(() => { load(); }, []);

  async function setStage(a, status) {
    await api.put(`/api/alterations/${a.id}`, { status, historyAction: `Stage -> ${status}` });
    load();
  }

  return (
    <div>
      <PageHeader title="Alteration Tracking" subtitle="Visual 7-step lifecycle from Request Registered to Ready for Collection" />
      <AlterationNav />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {rows.map((a) => {
          const curIdx = Math.max(0, ALT_WORKFLOW.indexOf(a.status));
          return (
            <div key={a.id} className="hot-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <button type="button" className="om-link" onClick={() => navigate(`/alterations/${a.id}`)}>{a.alteration_no}</button>
                  <strong style={{ marginLeft: 8 }}>{a.customer_name}</strong> · {a.garment}
                </div>
                <StatusBadge status={a.status} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(90px, 1fr))', gap: 6, overflowX: 'auto' }}>
                {ALT_WORKFLOW.map((st, idx) => (
                  <button key={st} type="button" className={`om-stage-node ${idx < curIdx ? 'done' : idx === curIdx ? 'current' : ''}`} onClick={() => setStage(a, st)}>
                    <span className="om-stage-dot">{idx < curIdx ? '✓' : idx + 1}</span>
                    <span>{st}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// SCREEN 07: CHARGES & APPROVAL
export function AlterationChargesScreen() {
  const [rows, setRows] = useState([]);
  const [selId, setSelId] = useState('');
  const [form, setForm] = useState({ chargeType: 'Chargeable', labourCharge: 0, materialCharge: 0, accessoriesCharge: 0, otherCharge: 0, discount: 0, tax: 0, paidAmount: 0, approvalStatus: 'Pending' });
  const [feedback, setFeedback] = useState('');

  const load = () => {
    api.get('/api/alterations').then((d) => {
      const list = d.alterations || [];
      setRows(list);
      const cur = list.find((x) => x.id === selId) || list[0];
      if (cur) {
        setSelId(cur.id);
        setForm({
          chargeType: cur.charge_type || 'Chargeable',
          labourCharge: cur.labour_charge || 0,
          materialCharge: cur.material_charge || 0,
          accessoriesCharge: cur.accessories_charge || 0,
          otherCharge: cur.other_charge || 0,
          discount: cur.discount || 0,
          tax: cur.tax || 0,
          paidAmount: cur.paid_amount || 0,
          approvalStatus: cur.approval_status || 'Pending',
        });
      }
    });
  };
  useEffect(() => { load(); }, []);

  const total = form.chargeType === 'Warranty / Free'
    ? 0
    : Math.max(0, Number(form.labourCharge) + Number(form.materialCharge) + Number(form.accessoriesCharge) + Number(form.otherCharge) - Number(form.discount) + Number(form.tax));

  async function save(e) {
    e.preventDefault();
    await api.put(`/api/alterations/${selId}/charges`, form);
    setFeedback(`Charges saved (Total: ${formatLKR(total)}).`);
    load();
  }

  return (
    <div>
      <PageHeader title="Alteration Charges & Approvals" subtitle="Estimate labour, materials, accessories, apply free/warranty logic, and track payments" />
      <AlterationNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <form className="hot-card" onSubmit={save} style={{ marginBottom: '1rem' }}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Alteration</label>
            <select value={selId} onChange={(e) => {
              setSelId(e.target.value);
              const cur = rows.find((x) => x.id === e.target.value);
              if (cur) setForm({ chargeType: cur.charge_type || 'Chargeable', labourCharge: cur.labour_charge || 0, materialCharge: cur.material_charge || 0, accessoriesCharge: cur.accessories_charge || 0, otherCharge: cur.other_charge || 0, discount: cur.discount || 0, tax: cur.tax || 0, paidAmount: cur.paid_amount || 0, approvalStatus: cur.approval_status || 'Pending' });
            }}>
              {rows.map((r) => <option key={r.id} value={r.id}>{r.alteration_no} · {r.customer_name} ({r.garment})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Charge Type</label><select value={form.chargeType} onChange={(e) => setForm({ ...form, chargeType: e.target.value })}><option value="Chargeable">Chargeable</option><option value="Warranty / Free">Warranty / Free</option></select></div>
          <div className="hot-field"><label>Labour Charge</label><input type="number" value={form.labourCharge} onChange={(e) => setForm({ ...form, labourCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Material Charge</label><input type="number" value={form.materialCharge} onChange={(e) => setForm({ ...form, materialCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Accessories Charge</label><input type="number" value={form.accessoriesCharge} onChange={(e) => setForm({ ...form, accessoriesCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Other Charges</label><input type="number" value={form.otherCharge} onChange={(e) => setForm({ ...form, otherCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Discount</label><input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
          <div className="hot-field"><label>Tax</label><input type="number" value={form.tax} onChange={(e) => setForm({ ...form, tax: e.target.value })} /></div>
          <div className="hot-field"><label>Paid Amount</label><input type="number" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} /></div>
          <div className="hot-field"><label>Customer Approval</label><select value={form.approvalStatus} onChange={(e) => setForm({ ...form, approvalStatus: e.target.value })}><option>Pending</option><option>Approved</option><option>Rejected</option></select></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTop: '1px solid #E8E5DE' }}>
          <div style={{ fontSize: '1.1rem' }}>Calculated Total: <strong>{formatLKR(total)}</strong></div>
          <button type="submit" className="btn-gold"><DollarSign size={15} /> Save Estimate & Payment</button>
        </div>
      </form>
    </div>
  );
}

// SCREEN 08: SCHEDULE
export function AlterationScheduleScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/alterations').then((d) => setRows(d.alterations || []));
  }, []);
  return (
    <div>
      <PageHeader title="Alteration Schedule" subtitle="Planned customer fittings and alteration deadlines" />
      <AlterationNav />
      <div className="hot-grid-3">
        {rows.map((a) => (
          <div key={a.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}><Calendar size={14} style={{ verticalAlign: 'middle' }} /> {a.appointment_date || a.deadline} {a.appointment_time || ''}</strong>
              <StatusBadge status={a.status} />
            </div>
            <strong>{a.alteration_no} · {a.customer_name}</strong>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', marginTop: 4 }}>{a.garment} · {a.tailor_name || 'Unassigned'}</div>
            <div style={{ fontSize: '0.78rem', marginTop: 6 }}>Due: <strong>{a.deadline}</strong></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// SCREEN 09: QUALITY INSPECTION
export function AlterationQCScreen() {
  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState({});
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = () => api.get('/api/alterations').then((d) => setRows(d.alterations || []));
  useEffect(() => { load(); }, []);

  async function inspect(a, result) {
    setError('');
    setFeedback('');
    try {
      await api.post(`/api/alterations/${a.id}/qc`, { result, notes: notes[a.id] || '' });
      setFeedback(`${a.alteration_no} marked QC ${result}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title="Alteration Quality Inspection" subtitle="Do not mark ready for collection until quality inspection passes" />
      <AlterationNav />
      {error && <div className="hot-alert-error">{error}</div>}
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {rows.map((a) => (
          <div key={a.id} className="hot-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div>
                <strong>{a.alteration_no}</strong> · {a.customer_name} ({a.garment})
                <div style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{a.requirements}</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <StatusBadge status={`QC: ${a.qc_status}`} />
                <StatusBadge status={a.status} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input placeholder="Inspection notes / rejection reason..." value={notes[a.id] || ''} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} style={{ flex: 1, minWidth: 220, height: 34, padding: '0 0.7rem', borderRadius: 6, border: '1px solid #E8E5DE' }} />
              <button type="button" className="btn-gold btn-sm" onClick={() => inspect(a, 'Passed')}><CheckCircle2 size={13} /> Pass QC</button>
              <button type="button" className="btn-outline btn-sm" style={{ color: '#991B1B' }} onClick={() => inspect(a, 'Failed')}><XCircle size={13} /> Fail & Rework</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// SCREEN 10: HISTORY
export function AlterationHistoryScreen() {
  const [data, setData] = useState({ alterations: [], history: [] });
  useEffect(() => {
    api.get('/api/alterations/history').then(setData).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Alteration History" subtitle="Complete historical records and chronological staff activity log" />
      <AlterationNav />
      <DataTable
        rows={data.history}
        exportName="alteration-history.csv"
        columns={[
          { header: 'Alt ID', accessor: 'alteration_no', render: (r) => <strong>{r.alteration_no}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Action', accessor: 'action', render: (r) => <StatusBadge status={r.action} /> },
          { header: 'Note', accessor: 'note' },
          { header: 'By', accessor: 'actor' },
          { header: 'Date', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}
