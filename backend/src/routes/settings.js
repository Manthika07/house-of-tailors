import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import db, { hashPassword, logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backupsDir = path.resolve(__dirname, '../../backups');
fs.mkdirSync(backupsDir, { recursive: true });

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;

function isAdminUser(user) {
  const r = String(user?.role || '').toLowerCase();
  return ['admin', 'administrator', 'super administrator'].includes(r);
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ message: 'Forbidden: Administrator role required.' });
  }
  next();
}

const MODULES = ['Dashboard', 'Orders', 'Customers', 'Measurements', 'Designs', 'Inventory', 'Production', 'Alterations', 'Delivery', 'POS', 'Payments', 'Suppliers', 'Employees', 'Expenses', 'Reports', 'Appointments', 'Settings'];

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM system_settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

function seedSettingsModule() {
  try {
    const defSettings = {
      company_name: 'HOUSE OF TAILORS',
      trading_name: 'House of Tailors Sri Lanka',
      established: '1977',
      br_number: 'PV-001977-SL',
      company_phone: '+94 11 269 1977',
      company_email: 'info@houseoftailors.lk',
      company_website: 'https://houseoftailors.lk',
      company_address: 'No. 195, High-Level Road, Nugegoda, Sri Lanka.',
      default_currency: 'LKR',
      currency_symbol: 'LKR',
      timezone: 'Asia/Colombo',
      date_format: 'YYYY-MM-DD',
      measurement_unit: 'inches',
      invoice_prefix: 'INV-2026-',
      receipt_prefix: 'RCP-2026-',
      invoice_footer: 'Thank you for choosing House of Tailors — Bespoke Elegance Since 1977.',
      discount_approval_threshold: '10',
      session_timeout_mins: '480',
      maintenance_mode: 'false',
      backup_frequency: 'Daily',
      backup_retention_days: '30',
      app_version: '2.0.0',
    };
    const insSet = db.prepare('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defSettings)) insSet.run(k, v);

    // Backfill branch codes
    db.prepare("UPDATE branches SET branch_code = 'BR-COL07', email = 'colombo07@houseoftailors.lk', manager_name = 'Sinethyaa K.', status = 'Active' WHERE id = 'br_1' AND branch_code IS NULL").run();
    db.prepare("UPDATE branches SET branch_code = 'BR-COL03', email = 'liberty@houseoftailors.lk', manager_name = 'Dilani Fernando', status = 'Active' WHERE id = 'br_2' AND branch_code IS NULL").run();

    // Seed 12 RBAC roles
    if (db.prepare('SELECT COUNT(*) AS cnt FROM rbac_roles').get().cnt === 0) {
      const allPerms = Object.fromEntries(MODULES.map((m) => [m, ['view', 'create', 'edit', 'approve', 'export', 'print', 'manage']]));
      const readOnly = Object.fromEntries(MODULES.map((m) => [m, ['view', 'export']]));
      const roles = [
        ['rol_super', 'SUPER_ADMIN', 'Super Administrator', 'Complete system administration', allPerms, 1],
        ['rol_admin', 'ADMIN', 'Administrator', 'General application administration', allPerms, 1],
        ['rol_mgr', 'MANAGER', 'Manager', 'Business and operational oversight', { ...allPerms, Settings: ['view'] }, 1],
        ['rol_hr', 'HR', 'HR Officer', 'Employee, attendance and leave management', { Dashboard: ['view'], Employees: ['view', 'create', 'edit', 'approve'], Reports: ['view'] }, 0],
        ['rol_fin', 'FINANCE', 'Finance Officer', 'Financial, payment, expense & payroll management', { Dashboard: ['view'], POS: ['view', 'create', 'approve'], Payments: ['view', 'create', 'approve', 'export'], Expenses: ['view', 'create', 'approve'], Suppliers: ['view', 'approve'], Reports: ['view', 'export'] }, 0],
        ['rol_sales', 'SALES', 'Sales Officer', 'Customer and sales operations', { Dashboard: ['view'], Orders: ['view', 'create', 'edit'], Customers: ['view', 'create', 'edit'], Designs: ['view'], POS: ['view', 'create'] }, 0],
        ['rol_rec', 'RECEPTION', 'Receptionist', 'Customer and appointment management', { Dashboard: ['view'], Customers: ['view', 'create'], Appointments: ['view', 'create', 'edit'] }, 0],
        ['rol_pm', 'PROD_MGR', 'Production Manager', 'Production and tailor operations', { Dashboard: ['view'], Orders: ['view'], Production: ['view', 'create', 'edit', 'approve'], Alterations: ['view', 'approve'], Employees: ['view'] }, 0],
        ['rol_tlr', 'TAILOR', 'Tailor', 'Assigned production & alteration work', { Dashboard: ['view'], Production: ['view', 'edit'], Measurements: ['view'], Alterations: ['view', 'edit'] }, 0],
        ['rol_inv', 'INVENTORY', 'Inventory Manager', 'Materials and stock management', { Dashboard: ['view'], Inventory: ['view', 'create', 'edit', 'approve'], Suppliers: ['view', 'create'] }, 0],
        ['rol_del', 'DELIVERY', 'Delivery Officer', 'Delivery operations', { Dashboard: ['view'], Delivery: ['view', 'edit'] }, 0],
        ['rol_aud', 'AUDITOR', 'Auditor', 'Read-only authorised records', readOnly, 1],
      ];
      const ins = db.prepare('INSERT INTO rbac_roles (id, code, name, description, permissions_json, is_system) VALUES (?, ?, ?, ?, ?, ?)');
      for (const [id, code, name, desc, perms, isSys] of roles) ins.run(id, code, name, desc, JSON.stringify(perms), isSys);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM notification_configs').get().cnt === 0) {
      const events = [
        ['new_order', 'New Order Created'],
        ['order_status', 'Order Status Changed'],
        ['apt_confirm', 'Appointment Confirmation'],
        ['apt_reminder', 'Appointment Reminder'],
        ['prod_delay', 'Production Delay Alert'],
        ['low_stock', 'Low Stock Alert'],
        ['payment_rx', 'Payment Received'],
        ['expense_appr', 'Expense Approval Required'],
        ['leave_req', 'Leave Request Submitted'],
        ['backup_fail', 'Backup Failure Alert'],
        ['security_alert', 'System Security Alert'],
      ];
      const ins = db.prepare('INSERT INTO notification_configs (id, event_key, event_label) VALUES (?, ?, ?)');
      for (const [k, l] of events) ins.run(uid('ncf'), k, l);
    }
  } catch (err) {
    console.warn('Settings seed warning:', err.message);
  }
}

seedSettingsModule();

// =========================================================================
// 1. ADMIN DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const users = db.prepare('SELECT id, username, full_name, role, branch, is_active, is_locked, created_at FROM users').all();
  const rolesCount = db.prepare('SELECT COUNT(*) AS cnt FROM rbac_roles').get().cnt;
  const branches = db.prepare('SELECT * FROM branches').all();
  const lastBackup = db.prepare('SELECT * FROM system_backups ORDER BY created_at DESC LIMIT 1').get() || null;
  const recentLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 8').all();
  const recentLogins = db.prepare("SELECT COUNT(*) AS cnt FROM audit_logs WHERE lower(action) LIKE '%login%' AND created_at >= datetime('now', '-1 day')").get().cnt;
  const settings = getSettingsMap();

  res.json({
    kpis: {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.is_active === 1 && !u.is_locked).length,
      inactiveUsers: users.filter((u) => u.is_active === 0 || u.is_locked === 1).length,
      totalRoles: rolesCount,
      totalBranches: branches.length,
      activeBranches: branches.filter((b) => (b.status || 'Active') === 'Active').length,
      recentLogins,
      lastBackupStatus: lastBackup ? lastBackup.integrity_status : 'None Yet',
      lastBackupDate: lastBackup ? lastBackup.created_at : null,
      maintenanceMode: settings.maintenance_mode === 'true',
      uptimeSeconds: Math.round(process.uptime()),
      appVersion: settings.app_version || '2.0.0',
    },
    settings,
    branches,
    recentLogs,
    lastBackup,
  });
});

// =========================================================================
// 2. SHARED SETTINGS (Company / General / Invoice & Payment / System)
// =========================================================================
router.get('/config', (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

router.put('/config', requireAdmin, (req, res) => {
  const updates = req.body?.settings || {};
  const upd = db.prepare('INSERT INTO system_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(updates)) {
    if (/secret|password|api_key/i.test(k)) continue;
    upd.run(k, String(v ?? ''));
  }
  logAudit(req.user.username, 'Updated Settings', 'Settings', `${Object.keys(updates).length} setting(s) updated`);
  res.json({ settings: getSettingsMap() });
});

// =========================================================================
// 3. USER MANAGEMENT (Backend-enforced Admin RBAC + scrypt hashing!)
// =========================================================================
router.get('/users', (_req, res) => {
  const users = db.prepare('SELECT id, username, email, full_name, first_name, initials, role, branch, phone, employee_id, is_active, is_locked, force_password_change, last_login_at, created_at FROM users ORDER BY created_at DESC').all();
  res.json({ users });
});

router.post('/users', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.username || !b.email || !b.fullName || !b.password) {
    return res.status(400).json({ message: 'Full name, username, email, and initial password are required.' });
  }
  if (String(b.password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }
  const id = uid('usr');
  const firstName = String(b.fullName).split(' ')[0] || b.username;
  const initials = String(b.fullName).split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
  try {
    db.prepare(`
      INSERT INTO users (id, username, email, full_name, first_name, initials, role, branch, phone, employee_id, password_hash, force_password_change)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, String(b.username).trim().toLowerCase(), String(b.email).trim().toLowerCase(), b.fullName, firstName, initials, b.role || 'Staff', b.branch || 'Colombo 07 - Flagship', b.phone || null, b.employeeId || null, hashPassword(b.password), b.forcePasswordChange ? 1 : 0);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Username or email already exists.' });
    throw err;
  }
  logAudit(req.user.username, 'Created User', 'Settings', `${b.username} (${b.role || 'Staff'})`);
  res.status(201).json({ user: db.prepare('SELECT id, username, email, full_name, role, branch, is_active FROM users WHERE id = ?').get(id) });
});

router.put('/users/:id', requireAdmin, (req, res) => {
  const ex = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'User not found.' });
  const b = req.body || {};

  // Self-lockout / last-admin protection!
  const currentUserId = req.user.sub || req.user.id;
  if (ex.id === currentUserId && (b.isActive === false || b.isActive === 0 || b.isLocked === true || b.isLocked === 1)) {
    return res.status(400).json({ message: 'You cannot deactivate or lock your own active administrator account.' });
  }
  if (b.role && ex.id === currentUserId && !['admin', 'administrator', 'super administrator'].includes(String(b.role).toLowerCase())) {
    return res.status(400).json({ message: 'You cannot remove your own Administrator role.' });
  }

  db.prepare('UPDATE users SET full_name=?, role=?, branch=?, is_active=?, is_locked=? WHERE id=?').run(
    b.fullName ?? ex.full_name, b.role ?? ex.role, b.branch ?? ex.branch,
    b.isActive !== undefined ? (b.isActive ? 1 : 0) : ex.is_active,
    b.isLocked !== undefined ? (b.isLocked ? 1 : 0) : ex.is_locked,
    ex.id
  );
  if (b.newPassword && String(b.newPassword).length >= 6) {
    db.prepare('UPDATE users SET password_hash=?, force_password_change=1 WHERE id=?').run(hashPassword(b.newPassword), ex.id);
  }
  logAudit(req.user.username, 'Updated User', 'Settings', `${ex.username} -> role:${b.role ?? ex.role}, active:${b.isActive ?? ex.is_active}`);
  res.json({ user: db.prepare('SELECT id, username, email, full_name, role, branch, is_active, is_locked FROM users WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 4. ROLES & RBAC
// =========================================================================
router.get('/roles', (_req, res) => {
  const roles = db.prepare('SELECT * FROM rbac_roles ORDER BY is_system DESC, name ASC').all().map((r) => {
    let perms = {};
    try { perms = JSON.parse(r.permissions_json || '{}'); } catch { perms = {}; }
    const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users WHERE LOWER(role) = LOWER(?)').get(r.name).cnt;
    return { ...r, permissions: perms, userCount };
  });
  res.json({ roles, modules: MODULES });
});

router.post('/roles', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Role name is required.' });
  const id = uid('rol');
  const code = (b.code || b.name).toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  db.prepare('INSERT INTO rbac_roles (id, code, name, description, permissions_json) VALUES (?, ?, ?, ?, ?)')
    .run(id, code, b.name, b.description || '', JSON.stringify(b.permissions || {}));
  logAudit(req.user.username, 'Created Role', 'Settings', b.name);
  res.status(201).json({ role: db.prepare('SELECT * FROM rbac_roles WHERE id = ?').get(id) });
});

router.put('/roles/:id', requireAdmin, (req, res) => {
  const ex = db.prepare('SELECT * FROM rbac_roles WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Role not found.' });
  const b = req.body || {};
  db.prepare('UPDATE rbac_roles SET description=?, permissions_json=?, status=? WHERE id=?')
    .run(b.description ?? ex.description, b.permissions ? JSON.stringify(b.permissions) : ex.permissions_json, b.status ?? ex.status, ex.id);
  logAudit(req.user.username, 'Updated RBAC Role', 'Settings', ex.name);
  res.json({ ok: true });
});

// =========================================================================
// 5. BRANCHES
// =========================================================================
router.get('/branches', (_req, res) => {
  const branches = db.prepare('SELECT * FROM branches ORDER BY is_main DESC, name ASC').all();
  res.json({ branches });
});

router.post('/branches', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.city || !b.phone || !b.address) return res.status(400).json({ message: 'Name, city, phone, and address are required.' });
  const id = uid('br');
  const code = b.branchCode || `BR-${b.city.slice(0, 3).toUpperCase()}${Math.floor(10 + Math.random() * 90)}`;
  db.prepare('INSERT INTO branches (id, branch_code, name, city, phone, address, email, manager_name, opening_hours, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, code, b.name, b.city, b.phone, b.address, b.email || '', b.managerName || 'Sinethyaa K.', b.openingHours || '09:00 - 18:30', b.status || 'Active');
  logAudit(req.user.username, 'Created Branch', 'Settings', `${code} - ${b.name}`);
  res.status(201).json({ branch: db.prepare('SELECT * FROM branches WHERE id = ?').get(id) });
});

router.put('/branches/:id', requireAdmin, (req, res) => {
  const ex = db.prepare('SELECT * FROM branches WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Branch not found.' });
  const b = req.body || {};
  db.prepare('UPDATE branches SET name=?, phone=?, address=?, manager_name=?, opening_hours=?, status=? WHERE id=?')
    .run(b.name ?? ex.name, b.phone ?? ex.phone, b.address ?? ex.address, b.managerName ?? ex.manager_name, b.openingHours ?? ex.opening_hours, b.status ?? ex.status, ex.id);
  res.json({ branch: db.prepare('SELECT * FROM branches WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 6. AUDIT LOGS (read-only)
// =========================================================================
router.get('/audit-logs', (req, res) => {
  const { search = '', module = '' } = req.query;
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200').all();
  const filtered = rows.filter((r) => (!module || r.module === module) && (!search.trim() || `${r.actor} ${r.action} ${r.module} ${r.details}`.toLowerCase().includes(search.toLowerCase())));
  res.json({ logs: filtered });
});

// =========================================================================
// 7. REAL SQLITE BACKUP, SHA-256 CHECKSUM & INTEGRITY VERIFICATION
// =========================================================================
router.get('/backups', requireAdmin, (_req, res) => {
  res.json({ backups: db.prepare('SELECT * FROM system_backups ORDER BY created_at DESC').all() });
});

router.post('/backups/create', requireAdmin, (req, res) => {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `hot-backup-${stamp}.db`;
    const filePath = path.join(backupsDir, fileName);
    const safePath = filePath.replace(/'/g, "''");

    // SQLite safe online backup snapshot!
    db.exec(`VACUUM INTO '${safePath}';`);
    const stats = fs.statSync(filePath);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

    // Verify integrity of the backup copy!
    let integrity = 'Failed';
    const testDb = new DatabaseSync(filePath, { readOnly: true });
    const chk = testDb.prepare('PRAGMA integrity_check;').get();
    testDb.close();
    integrity = chk?.integrity_check === 'ok' ? 'Verified' : 'Failed';

    const id = uid('bkp');
    const backupNo = `BKP-${Date.now().toString().slice(-6)}`;
    const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
    db.prepare(`
      INSERT INTO system_backups (id, backup_no, file_name, file_path, file_size_bytes, checksum_sha256, integrity_status, backup_type, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Manual', ?, ?)
    `).run(id, backupNo, fileName, filePath, stats.size, hash, integrity, integrity === 'Verified' ? 'Completed' : 'Failed', actor);

    logAudit(req.user.username, 'Created DB Backup', 'Settings', `${backupNo} (${stats.size} bytes, ${integrity})`);
    res.status(201).json({ backup: db.prepare('SELECT * FROM system_backups WHERE id = ?').get(id) });
  } catch (err) {
    res.status(500).json({ message: `Backup failed: ${err.message}` });
  }
});

router.post('/backups/:id/verify', requireAdmin, (req, res) => {
  const bkp = db.prepare('SELECT * FROM system_backups WHERE id = ?').get(req.params.id);
  if (!bkp || !fs.existsSync(bkp.file_path)) return res.status(404).json({ message: 'Backup file not found on disk.' });
  const hash = crypto.createHash('sha256').update(fs.readFileSync(bkp.file_path)).digest('hex');
  const testDb = new DatabaseSync(bkp.file_path, { readOnly: true });
  const chk = testDb.prepare('PRAGMA integrity_check;').get();
  testDb.close();
  const ok = hash === bkp.checksum_sha256 && chk?.integrity_check === 'ok';
  db.prepare('UPDATE system_backups SET integrity_status=? WHERE id=?').run(ok ? 'Verified' : 'Corrupted', bkp.id);
  res.json({ verified: ok, checksumMatch: hash === bkp.checksum_sha256, sqliteIntegrity: chk?.integrity_check });
});

router.get('/backups/:id/download', requireAdmin, (req, res) => {
  const bkp = db.prepare('SELECT * FROM system_backups WHERE id = ?').get(req.params.id);
  if (!bkp || !fs.existsSync(bkp.file_path)) return res.status(404).json({ message: 'Backup file not found.' });
  res.download(bkp.file_path, bkp.file_name);
});

// =========================================================================
// 8. NOTIFICATIONS CONFIG
// =========================================================================
router.get('/notifications', (_req, res) => {
  res.json({ notifications: db.prepare('SELECT * FROM notification_configs ORDER BY event_label ASC').all() });
});

router.put('/notifications/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.prepare("UPDATE notification_configs SET in_app_enabled=?, email_enabled=?, sms_enabled=?, whatsapp_enabled=?, updated_at=datetime('now') WHERE id=?")
    .run(b.inApp ? 1 : 0, b.email ? 1 : 0, b.sms ? 1 : 0, b.whatsapp ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

export default router;
