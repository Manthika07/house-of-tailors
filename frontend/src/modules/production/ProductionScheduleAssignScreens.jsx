import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, UserCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import ProductionNav from './ProductionNav';

export function ProductionScheduleScreen() {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState('gantt');
  const [tailorFilter, setTailorFilter] = useState('');

  useEffect(() => {
    api.get('/api/production').then((d) => setTasks(d.tasks || [])).catch(() => {});
  }, []);

  const filtered = tailorFilter ? tasks.filter((t) => t.tailor_name === tailorFilter) : tasks;
  const tailorNames = Array.from(new Set(tasks.map((t) => t.tailor_name).filter(Boolean)));
  const unassignedCount = tasks.filter((t) => !t.tailor_id && t.status !== 'Completed').length;
  const overdueCount = tasks.filter((t) => t.is_overdue).length;

  return (
    <div>
      <PageHeader
        title="Production Schedule"
        subtitle="Daily, weekly, monthly, timeline & Gantt chart scheduling with conflict alerts"
        actions={
          <div className="hot-actions-row">
            {['daily', 'weekly', 'monthly', 'timeline', 'gantt'].map((v) => (
              <button key={v} type="button" className={`btn-sm ${view === v ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView(v)} style={{ textTransform: 'capitalize' }}>
                {v === 'gantt' ? 'Gantt Chart' : `${v} View`}
              </button>
            ))}
          </div>
        }
      />
      <ProductionNav />

      {(unassignedCount > 0 || overdueCount > 0) && (
        <div className="hot-alert-error" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={16} />
          <span>Schedule Alerts: {overdueCount} overdue job(s), {unassignedCount} job(s) awaiting tailor assignment.</span>
        </div>
      )}

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: 10, alignItems: 'center' }}>
        <Calendar size={16} color="#C49A3A" />
        <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>Filter by Tailor:</label>
        <select value={tailorFilter} onChange={(e) => setTailorFilter(e.target.value)} style={{ height: 34, borderRadius: 6, border: '1px solid #E8E5DE', padding: '0 0.65rem' }}>
          <option value="">All Tailors</option>
          {tailorNames.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {view === 'gantt' || view === 'timeline' ? (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>{view === 'gantt' ? 'Gantt Production Bars' : 'Production Timeline'}</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((t) => (
              <div key={t.id} style={{ display: 'grid', gridTemplateColumns: '220px 1fr 90px', gap: 12, alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
                <div>
                  <button type="button" className="om-link" onClick={() => navigate(`/production/orders/${t.id}`)}>{t.production_code}</button>
                  <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{t.garment_name} · {t.tailor_name || 'Unassigned'}</div>
                </div>
                <div style={{ position: 'relative', height: 26, background: '#F8F7F3', borderRadius: 6, overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.max(15, t.progress_pct)}%`,
                      background: t.is_overdue ? '#DC2626' : 'linear-gradient(90deg, #C49A3A, #9B7520)',
                      borderRadius: 6,
                      color: '#FFF',
                      fontSize: '0.72rem',
                      display: 'flex',
                      alignItems: 'center',
                      paddingLeft: 8,
                      fontWeight: 600,
                    }}
                  >
                    {t.current_stage} ({t.progress_pct}%)
                  </div>
                </div>
                <div style={{ fontSize: '0.76rem', textAlign: 'right' }}>
                  <strong>{t.expected_date}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="hot-grid-3">
          {filtered.map((t) => (
            <div key={t.id} className="hot-card" style={t.is_overdue ? { borderColor: '#FECACA' } : undefined}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <button type="button" className="om-link" onClick={() => navigate(`/production/orders/${t.id}`)}>{t.production_code}</button>
                <StatusBadge status={t.priority} />
              </div>
              <strong>{t.garment_name}</strong>
              <div style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{t.customer_name} · {t.tailor_name || 'Unassigned'}</div>
              <div style={{ fontSize: '0.78rem', marginTop: 6 }}>Start: {t.start_date} → Due: <strong>{t.expected_date}</strong></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AssignTailorScreen() {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [selectedTailor, setSelectedTailor] = useState('');
  const [hours, setHours] = useState(12);
  const [instructions, setInstructions] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = () => {
    api.get('/api/production').then((d) => {
      const list = d.tasks || [];
      setTasks(list);
      if (!selectedJob && list[0]) setSelectedJob(list[0].id);
    });
    api.get('/api/production/workload').then((d) => {
      setWorkload(d.tailors || []);
      if (!selectedTailor && d.tailors?.[0]) setSelectedTailor(d.tailors[0].id);
    });
  };
  useEffect(() => { load(); }, []);

  async function assign(e) {
    e.preventDefault();
    if (!selectedJob || !selectedTailor) return;
    await api.post(`/api/production/${selectedJob}/assign`, { tailorId: selectedTailor, estimatedHours: hours, instructions });
    setFeedback('Tailor assigned successfully. Previous assignment preserved in history.');
    setTimeout(() => setFeedback(''), 2800);
    load();
  }

  return (
    <div>
      <PageHeader title="Assign Tailor" subtitle="Match production jobs to tailors based on specialization, skill level, and remaining capacity" />
      <ProductionNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      {/* Tailor Cards */}
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        {workload.map((t) => (
          <div
            key={t.id}
            className="hot-card"
            onClick={() => setSelectedTailor(t.id)}
            style={{ cursor: 'pointer', borderColor: selectedTailor === t.id ? '#C49A3A' : undefined, background: selectedTailor === t.id ? '#FAF5E8' : undefined }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}>{t.emp_code}</strong>
              <StatusBadge status={t.availability} />
            </div>
            <h3 style={{ margin: '0 0 0.2rem', fontSize: '1rem' }}>{t.full_name}</h3>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: 8 }}>{t.specialization} · {t.skill_level}</div>
            <div style={{ fontSize: '0.8rem' }}>
              Active Jobs: <strong>{t.active_jobs}</strong> · Available: <strong>{t.available_hours} hrs</strong>
            </div>
            <button type="button" className="om-link" style={{ fontSize: '0.76rem', marginTop: 6 }} onClick={(e) => { e.stopPropagation(); navigate(`/production/workload/${t.id}`); }}>
              View Profile →
            </button>
          </div>
        ))}
      </div>

      {/* Assignment Form */}
      <form className="hot-card" onSubmit={assign}>
        <h3 style={{ marginTop: 0 }}>Assignment Details</h3>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Production Job</label>
            <select value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}>
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.production_code} · {t.garment_name} ({t.tailor_name || 'Unassigned'})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Selected Tailor</label>
            <select value={selectedTailor} onChange={(e) => setSelectedTailor(e.target.value)}>
              {workload.map((t) => <option key={t.id} value={t.id}>{t.full_name} ({t.available_hours} hrs free)</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Estimated Working Hours</label><input type="number" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
          <div className="hot-field"><label>Instructions</label><input value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Special tailoring notes..." /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 14 }}><UserCheck size={15} /> Assign / Reassign Tailor</button>
      </form>
    </div>
  );
}
