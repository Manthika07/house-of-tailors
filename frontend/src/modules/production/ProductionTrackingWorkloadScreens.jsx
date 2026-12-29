import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import ProductionNav from './ProductionNav';

export function ProductionTrackingScreen({ productionId = null }) {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  const [selectedId, setSelectedId] = useState(productionId || '');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [returnStage, setReturnStage] = useState('Stitching');

  const load = () => {
    api.get('/api/production').then((d) => {
      const list = d.tasks || [];
      setTasks(list);
      if (!selectedId && list[0]) setSelectedId(productionId || list[0].id);
    });
  };
  useEffect(() => { load(); }, [productionId]);

  const activeTask = tasks.find((t) => t.id === selectedId) || tasks[0];

  async function updateStage(stageName, status, extra = {}) {
    setError('');
    setFeedback('');
    try {
      await api.patch(`/api/production/${activeTask.id}/stages/${encodeURIComponent(stageName)}`, { status, ...extra });
      setFeedback(`${activeTask.production_code}: "${stageName}" updated to ${status}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function failQC(e) {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    await updateStage('Quality Inspection', 'Failed', { delayReason: rejectReason, returnToStage: returnStage });
    setRejectModal(null);
    setRejectReason('');
  }

  return (
    <div>
      <PageHeader title="7-Stage Production Tracking" subtitle="Order Preparation → Material Prep → Cutting → Stitching → Finishing → Quality Inspection → Handover" />
      <ProductionNav />
      {error && <div className="hot-alert-error">{error}</div>}
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ fontWeight: 600, fontSize: '0.84rem' }}>Production Job:</label>
          <select value={activeTask?.id || ''} onChange={(e) => setSelectedId(e.target.value)} style={{ height: 36, minWidth: 280, padding: '0 0.7rem', borderRadius: 8, border: '1px solid #E8E5DE' }}>
            {tasks.map((t) => <option key={t.id} value={t.id}>{t.production_code} · {t.garment_name} ({t.progress_pct}%)</option>)}
          </select>
        </div>
        {activeTask && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <StatusBadge status={activeTask.status} />
            <StatusBadge status={`QC: ${activeTask.qc_status}`} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/orders/${activeTask.id}`)}>Open Details</button>
          </div>
        )}
      </div>

      {activeTask && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {activeTask.stages.map((s) => (
            <div key={s.id} className="hot-card" style={{ borderLeft: `4px solid ${s.status === 'Completed' ? '#16A34A' : s.status === 'Failed' ? '#DC2626' : s.status === 'In Progress' ? '#C49A3A' : '#E8E5DE'}` }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: '0.96rem' }}>Stage 0{s.stage_order} — {s.stage_name}</strong>
                  <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: 2 }}>
                    Assigned: {s.assigned_employee || activeTask.tailor_name || 'Unassigned'} · Est: {s.estimated_hours}h · Started: {s.started_at || '—'} · Done: {s.completed_at || '—'}
                  </div>
                  {s.delay_reason && <div style={{ fontSize: '0.78rem', color: '#991B1B', marginTop: 4 }}><strong>Issue/Reason:</strong> {s.delay_reason}</div>}
                </div>

                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <StatusBadge status={s.status} />
                  {s.stage_name === 'Quality Inspection' ? (
                    <>
                      <button type="button" className="btn-gold btn-sm" onClick={() => updateStage(s.stage_name, 'Completed')}><CheckCircle2 size={13} /> Approve QC</button>
                      <button type="button" className="btn-outline btn-sm" style={{ color: '#991B1B' }} onClick={() => setRejectModal(s)}><XCircle size={13} /> Fail & Rework</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn-outline btn-sm" onClick={() => updateStage(s.stage_name, 'In Progress')}>Start</button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => updateStage(s.stage_name, 'On Hold')}>Hold</button>
                      <button type="button" className="btn-gold btn-sm" onClick={() => updateStage(s.stage_name, 'Completed')}>Complete</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectModal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" onSubmit={failQC}>
            <h3 style={{ marginTop: 0, color: '#991B1B' }}>Fail Quality Inspection & Trigger Rework</h3>
            <div className="hot-field" style={{ marginBottom: 10 }}>
              <label>Return Job To Stage</label>
              <select value={returnStage} onChange={(e) => setReturnStage(e.target.value)}>
                <option value="Cutting">Cutting</option>
                <option value="Stitching">Stitching</option>
                <option value="Finishing">Finishing</option>
              </select>
            </div>
            <div className="hot-field" style={{ marginBottom: 14 }}>
              <label>Rejection Reason *</label>
              <textarea rows={3} required value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Describe stitching, measurement, or finishing issue..." />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setRejectModal(null)}>Cancel</button>
              <button type="submit" className="btn-dark">Log Rework & Return</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function TailorWorkloadScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get('/api/production/workload').then(setData).catch(() => {});
  }, []);
  if (!data) return <div className="hot-card">Loading Tailor Workload...</div>;
  const { summary, tailors } = data;

  return (
    <div>
      <PageHeader title="Tailor Workload" subtitle="Capacity planning using configured weekly working hours and active job estimates" />
      <ProductionNav />
      <div className="om-kpi-grid">
        <div className="hot-card"><div className="om-kpi-label">Total Tailors</div><div className="om-kpi-value">{summary.totalTailors}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Available</div><div className="om-kpi-value">{summary.availableTailors}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Busy</div><div className="om-kpi-value">{summary.busyTailors}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Overloaded</div><div className="om-kpi-value" style={{ color: '#991B1B' }}>{summary.overloadedTailors}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Active Assignments</div><div className="om-kpi-value">{summary.activeAssignments}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Pending Assignment</div><div className="om-kpi-value">{summary.pendingAssignments}</div></div>
        <div className="hot-card"><div className="om-kpi-label">On Leave</div><div className="om-kpi-value">{summary.onLeave}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Completed Jobs</div><div className="om-kpi-value">{summary.completedJobs}</div></div>
      </div>

      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Tailor Name</th><th>Specialization</th><th>Active</th><th>Assigned Hrs</th><th>Available Hrs</th><th>Completed</th><th>Efficiency</th><th>Availability</th><th>Action</th></tr></thead>
          <tbody>
            {tailors.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.emp_code}</strong></td>
                <td>{t.full_name}</td>
                <td>{t.specialization}</td>
                <td>{t.active_jobs}</td>
                <td>{t.assigned_hours}h</td>
                <td>{t.available_hours}h</td>
                <td>{t.completed_jobs}</td>
                <td>{t.efficiency}%</td>
                <td><StatusBadge status={t.availability} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/workload/${t.id}`)}>Profile</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TailorProfileScreen({ employeeId }) {
  const { navigate } = useRouter();
  const [tailor, setTailor] = useState(null);
  useEffect(() => {
    api.get('/api/production/workload').then((d) => {
      setTailor((d.tailors || []).find((x) => x.id === employeeId) || null);
    });
  }, [employeeId]);
  if (!tailor) return <div className="hot-card">Loading tailor profile...</div>;

  return (
    <div>
      <PageHeader title={`${tailor.full_name} (${tailor.emp_code})`} subtitle={`${tailor.specialization} · ${tailor.skill_level} · ${tailor.branch}`} />
      <ProductionNav />
      <div className="hot-grid-4">
        <div className="hot-card"><div className="om-kpi-label">Weekly Capacity</div><div className="om-kpi-value">{tailor.weekly_capacity_hours}h</div></div>
        <div className="hot-card"><div className="om-kpi-label">Assigned</div><div className="om-kpi-value">{tailor.assigned_hours}h</div></div>
        <div className="hot-card"><div className="om-kpi-label">Available</div><div className="om-kpi-value">{tailor.available_hours}h</div></div>
        <div className="hot-card"><div className="om-kpi-label">Efficiency</div><div className="om-kpi-value">{tailor.efficiency}%</div></div>
      </div>
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Assigned Production Jobs ({tailor.jobs.length})</h3>
        <table className="hot-table">
          <thead><tr><th>Prod ID</th><th>Order No.</th><th>Garment</th><th>Stage</th><th>Due Date</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>
            {tailor.jobs.map((j) => (
              <tr key={j.id}>
                <td><button type="button" className="om-link" onClick={() => navigate(`/production/orders/${j.id}`)}>{j.production_code}</button></td>
                <td>{j.order_no}</td>
                <td>{j.garment_name}</td>
                <td>{j.current_stage}</td>
                <td>{j.expected_date}</td>
                <td>{j.progress_pct}%</td>
                <td><StatusBadge status={j.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
