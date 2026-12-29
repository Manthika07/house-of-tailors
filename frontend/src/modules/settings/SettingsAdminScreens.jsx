import { useEffect, useState } from 'react';
import { Database, Lock, Plus, ShieldCheck, Unlock, X } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import SettingsNav from './SettingsNav';

// ---------------- USER MANAGEMENT ----------------
export function UserManagementScreen() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '', role: 'Sales Officer', branch: 'Colombo 07 - Flagship' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => Promise.all([api.get('/api/settings-mgmt/users'), api.get('/api/settings-mgmt/roles'), api.get('/api/settings-mgmt/branches')])
    .then(([u, r, b]) => { setUsers(u.users || []); setRoles(r.roles || []); setBranches(b.branches || []); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault(); setErr('');
    try {
      await api.post('/api/settings-mgmt/users', form);
      setModalOpen(false);
      setForm({ fullName: '', username: '', email: '', password: '', role: 'Sales Officer', branch: 'Colombo 07 - Flagship' });
      setMsg('User created with scrypt password hashing.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function toggleLock(u) {
    setErr('');
    try {
      await api.put(`/api/settings-mgmt/users/${u.id}`, { isLocked: !u.is_locked });
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <SettingsNav />
      <PageHeader title="User Management" subtitle="Backend-enforced Administrator RBAC with self-lockout protection & scrypt password hashing" actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Add User</button>} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Username</th><th>Full Name</th><th>Email</th><th>Role</th><th>Branch</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.username}</strong></td><td>{u.full_name}</td><td>{u.email}</td><td><span className="badge badge-gold">{u.role}</span></td><td>{u.branch}</td>
                <td><StatusBadge status={u.is_locked ? 'Cancelled' : u.is_active ? 'Active' : 'Inactive'} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => toggleLock(u)}>{u.is_locked ? <><Unlock size={12} /> Unlock</> : <><Lock size={12} /> Lock</>}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 460 }} onSubmit={create}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}><h3 style={{ margin: 0 }}>Create System User</h3><button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button></div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Full Name *</label><input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
              <div className="hot-field"><label>Username *</label><input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
              <div className="hot-field"><label>Email *</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="hot-field"><label>Initial Password *</label><input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              <div className="hot-field"><label>Role</label><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{roles.map((r) => <option key={r.id}>{r.name}</option>)}</select></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Branch</label><select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>{branches.map((b) => <option key={b.id}>{b.name}</option>)}</select></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}><button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="btn-gold">Create User</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- ROLES & RBAC ----------------
export function RolesRbacScreen() {
  const [data, setData] = useState({ roles: [], modules: [] });
  useEffect(() => { api.get('/api/settings-mgmt/roles').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <SettingsNav />
      <PageHeader title="Roles & Permissions (RBAC)" subtitle="12 default House of Tailors roles protecting module & administrative operations" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Role Name</th><th>Description</th><th>Users</th><th>Modules Granted</th><th>System</th></tr></thead>
          <tbody>
            {data.roles.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.code}</strong></td><td><span className="badge badge-gold">{r.name}</span></td><td>{r.description}</td><td>{r.userCount}</td><td>{Object.keys(r.permissions || {}).length} / {data.modules.length}</td><td>{r.is_system ? 'Protected' : 'Custom'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- BRANCHES ----------------
export function BranchesScreen() {
  const [branches, setBranches] = useState([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', city: '', phone: '', address: '', managerName: 'Sinethyaa K.' });
  const load = () => api.get('/api/settings-mgmt/branches').then((d) => setBranches(d.branches || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/settings-mgmt/branches', form); setAdding(false); setForm({ name: '', city: '', phone: '', address: '', managerName: 'Sinethyaa K.' }); load(); }

  return (
    <div>
      <SettingsNav />
      <PageHeader title="Branch Management" subtitle="Configure branches, managers & operating hours without deleting historical branch transactions" actions={<button type="button" className="btn-gold" onClick={() => setAdding((a) => !a)}><Plus size={14} /> Add Branch</button>} />
      {adding && (
        <form className="hot-card" style={{ marginBottom: '1rem', maxWidth: 680 }} onSubmit={save}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Branch Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>City *</label><input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div className="hot-field"><label>Phone *</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="hot-field"><label>Address *</label><input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold btn-sm" style={{ marginTop: '0.8rem' }}>Save Branch</button>
        </form>
      )}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Branch Name</th><th>City</th><th>Phone</th><th>Address</th><th>Manager</th><th>Hours</th><th>Status</th></tr></thead>
          <tbody>{branches.map((b) => <tr key={b.id}><td><strong>{b.branch_code || b.id}</strong></td><td>{b.name}</td><td>{b.city}</td><td>{b.phone}</td><td>{b.address}</td><td>{b.manager_name}</td><td>{b.opening_hours}</td><td><StatusBadge status={b.status || 'Active'} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- AUDIT LOGS ----------------
export function AuditLogsScreen() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const load = () => api.get(`/api/settings-mgmt/audit-logs${search ? `?search=${encodeURIComponent(search)}` : ''}`).then((d) => setLogs(d.logs || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div>
      <SettingsNav />
      <PageHeader title="System Audit Logs" subtitle="Tamper-resistant chronological trail of logins, changes, approvals & backups" />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem' }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actor, action, module, details..." style={{ flex: 1, padding: '0.45rem 0.7rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
        <button type="button" className="btn-dark btn-sm" onClick={load}>Filter</button>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Module</th><th>Details</th><th>Result</th></tr></thead>
          <tbody>{logs.map((l) => <tr key={l.id}><td>{String(l.created_at).slice(0, 19)}</td><td><strong>{l.actor}</strong></td><td>{l.action}</td><td><span className="badge badge-gray">{l.module}</span></td><td>{l.details}</td><td><StatusBadge status="Completed" /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- BACKUP & RESTORE (Real SQLite VACUUM INTO + SHA-256!) ----------------
export function BackupRestoreScreen() {
  const [backups, setBackups] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.get('/api/settings-mgmt/backups').then((d) => setBackups(d.backups || [])).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function createBackup() {
    setErr(''); setMsg('');
    try {
      const res = await api.post('/api/settings-mgmt/backups/create', {});
      setMsg(`Backup ${res.backup.backup_no} created (${res.backup.file_size_bytes} bytes) — Integrity: ${res.backup.integrity_status}`);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function verifyBackup(id) {
    const res = await api.post(`/api/settings-mgmt/backups/${id}/verify`, {});
    setMsg(`Verification result: ${res.verified ? 'VERIFIED OK' : 'FAILED'} (Checksum match: ${res.checksumMatch}, PRAGMA integrity_check: ${res.sqliteIntegrity})`);
    load();
  }

  return (
    <div>
      <SettingsNav />
      <PageHeader title="Backup & Restore" subtitle="Real SQLite online snapshots stored separately under backend/backups/ with SHA-256 & PRAGMA integrity verification" actions={<button type="button" className="btn-gold" onClick={createBackup}><Database size={14} /> Create Manual Backup</button>} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Backup #</th><th>File</th><th>Size</th><th>SHA-256 (Prefix)</th><th>Integrity</th><th>Created By</th><th>Date</th><th>Action</th></tr></thead>
          <tbody>
            {backups.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.2rem' }}>No backups created yet. Click "Create Manual Backup" to run a verified snapshot.</td></tr> : backups.map((b) => (
              <tr key={b.id}>
                <td><strong>{b.backup_no}</strong></td><td>{b.file_name}</td><td>{(b.file_size_bytes / 1024).toFixed(1)} KB</td><td style={{ fontFamily: 'monospace', fontSize: '0.74rem' }}>{String(b.checksum_sha256).slice(0, 14)}…</td><td><StatusBadge status={b.integrity_status === 'Verified' ? 'Completed' : 'Cancelled'} /> {b.integrity_status}</td><td>{b.created_by}</td><td>{String(b.created_at).slice(0, 16)}</td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => verifyBackup(b.id)}><ShieldCheck size={12} /> Verify</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
