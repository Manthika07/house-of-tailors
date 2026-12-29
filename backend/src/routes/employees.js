import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function canViewConfidential(user) {
  const role = String(user?.role || '').toLowerCase();
  return ['admin', 'administrator', 'hr officer', 'finance officer', 'accountant', 'manager'].includes(role);
}

function sanitizeEmployee(emp, user) {
  if (!emp) return emp;
  if (canViewConfidential(user)) return emp;
  return {
    ...emp,
    nic_masked: 'Restricted',
    bank_name: 'Restricted',
    bank_account_holder: 'Restricted',
    bank_account_masked: '•••• (Restricted)',
    salary: null,
  };
}

function logEmpAct(employeeId, action, details, actor = 'Sinethyaa K.') {
  try {
    db.prepare('INSERT INTO employee_activity_logs (id, employee_id, action, details, actor) VALUES (?, ?, ?, ?, ?)')
      .run(uid('eact'), employeeId, action, details || '', actor);
  } catch { /* non-blocking */ }
}

function getNextNo(prefix, table, col, start = 100) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 30`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function calcWorkingHours(clockIn, clockOut, breakMins = 60) {
  if (!clockIn || !clockOut) return 0;
  const [h1, m1] = String(clockIn).split(':').map(Number);
  const [h2, m2] = String(clockOut).split(':').map(Number);
  if ([h1, m1, h2, m2].some((x) => Number.isNaN(x))) return 0;
  const mins = Math.max(0, (h2 * 60 + m2) - (h1 * 60 + m1) - Number(breakMins || 0));
  return r2(mins / 60);
}

function seedEmployeesModule() {
  try {
    // Backfill departments & skills on seeded employees
    const deptMap = {
      emp_1: ['Administration', 'Full-Time', 'Management, HR, Finance', '•••• 8841'],
      emp_2: ['Tailoring', 'Full-Time', 'Formal Suits, Trousers, Jackets, Waistcoats', '•••• 3120'],
      emp_3: ['Tailoring', 'Full-Time', 'Designer Dresses, Blouses, Skirts, Alterations', '•••• 5509'],
      emp_4: ['Production', 'Full-Time', 'Fabric Cutting, Overlock, Steam Finishing', '•••• 1983'],
      emp_5: ['Finance', 'Full-Time', 'POS Billing, Cash Reconciliation, Receipts', '•••• 4401'],
      emp_6: ['Delivery', 'Full-Time', 'Colombo Routes, Customer Handover', '•••• 7726'],
    };
    const upd = db.prepare(`
      UPDATE employees SET
        department = COALESCE(NULLIF(department,'Tailoring'), ?),
        employment_type = COALESCE(employment_type, ?),
        garment_skills = COALESCE(garment_skills, ?),
        bank_account_masked = COALESCE(bank_account_masked, ?)
      WHERE id = ?
    `);
    for (const [id, vals] of Object.entries(deptMap)) {
      upd.run(vals[0], vals[1], vals[2], vals[3], id);
    }
    // Ensure emp_1..emp_6 have accurate department
    for (const [id, vals] of Object.entries(deptMap)) {
      db.prepare('UPDATE employees SET department = ? WHERE id = ? AND (department IS NULL OR department = ?)').run(vals[0], id, 'Tailoring');
    }

    // Seed leave balances for 2026
    if (db.prepare('SELECT COUNT(*) AS cnt FROM employee_leave_balances').get().cnt === 0) {
      const emps = db.prepare('SELECT id FROM employees').all();
      const ins = db.prepare('INSERT OR IGNORE INTO employee_leave_balances (id, employee_id, year, leave_type, entitlement, used, remaining) VALUES (?, ?, 2026, ?, ?, 0, ?)');
      for (const e of emps) {
        ins.run(uid('lbal'), e.id, 'Annual Leave', 14, 14);
        ins.run(uid('lbal'), e.id, 'Casual Leave', 7, 7);
        ins.run(uid('lbal'), e.id, 'Medical Leave', 7, 7);
      }
    }

    // Seed configurable payroll rules (inactive by default so finance explicitly confirms statutory rates!)
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payroll_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO payroll_rules (id, code, name, rule_type, rate_pct, is_active, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('pr_epf', 'EPF-EMP', 'EPF Employee Contribution (Configurable)', 'Deduction', 8, 0, 'Verify against current Sri Lankan labour regulations before enabling');
      ins.run('pr_tax', 'APIT-STD', 'Income Tax / APIT (Configurable)', 'Deduction', 0, 0, 'Configure verified tax policy — never hardcoded');
    }

    // Seed today's sample attendance
    const today = new Date().toISOString().slice(0, 10);
    if (db.prepare('SELECT COUNT(*) AS cnt FROM employee_attendance WHERE att_date = ?').get(today).cnt === 0) {
      const ins = db.prepare(`
        INSERT OR IGNORE INTO employee_attendance (id, employee_id, att_date, shift, clock_in, clock_out, break_mins, working_hours, overtime_hours, status, recorded_by)
        VALUES (?, ?, ?, 'Day Shift', ?, ?, 60, ?, ?, ?, 'Sinethyaa K.')
      `);
      ins.run(uid('att'), 'emp_1', today, '08:45', '17:30', 7.75, 0, 'Present');
      ins.run(uid('att'), 'emp_2', today, '08:50', '18:00', 8.17, 0.5, 'Present');
      ins.run(uid('att'), 'emp_3', today, '09:15', '17:45', 7.5, 0, 'Late');
      ins.run(uid('att'), 'emp_4', today, '08:55', '17:30', 7.58, 0, 'Present');
      ins.run(uid('att'), 'emp_5', today, '09:00', '17:30', 7.5, 0, 'Present');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM employee_leave_requests').get().cnt === 0) {
      db.prepare(`
        INSERT INTO employee_leave_requests (id, leave_no, employee_id, leave_type, start_date, end_date, days_count, reason, status)
        VALUES ('lvr_1', 'LV-2026-101', 'emp_6', 'Casual Leave', '2027-01-04', '2027-01-05', 2, 'Family function in Kandy', 'Pending')
      `).run();
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM employee_activity_logs').get().cnt === 0) {
      logEmpAct('emp_2', 'Role Verified', 'Master Tailor assigned to Bespoke Suits', 'Sinethyaa K.');
      logEmpAct('emp_3', 'Performance Linked', 'Linked to Production Tasks & QC records', 'Sinethyaa K.');
    }
  } catch (err) {
    console.warn('Employees seed warning:', err.message);
  }
}

seedEmployeesModule();

// =========================================================================
// 1. EMPLOYEE DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const emps = db.prepare('SELECT * FROM employees WHERE COALESCE(is_archived,0) = 0').all();
  const todayAtt = db.prepare('SELECT * FROM employee_attendance WHERE att_date = ?').all(today);
  const pendingLeaves = db.prepare("SELECT l.*, e.full_name AS employee_name, e.emp_code FROM employee_leave_requests l JOIN employees e ON e.id = l.employee_id WHERE l.status = 'Pending' ORDER BY l.applied_at DESC").all();
  const pendingPayroll = db.prepare("SELECT COUNT(*) AS cnt FROM employee_payroll WHERE status != 'Paid'").get().cnt;
  const activities = db.prepare(`
    SELECT a.*, e.full_name AS employee_name FROM employee_activity_logs a
    LEFT JOIN employees e ON e.id = a.employee_id ORDER BY a.created_at DESC LIMIT 10
  `).all();

  const deptMap = {};
  for (const e of emps) {
    const d = e.department || 'Tailoring';
    deptMap[d] = (deptMap[d] || 0) + 1;
  }

  const present = todayAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const late = todayAtt.filter((a) => a.status === 'Late').length;
  const onLeave = todayAtt.filter((a) => a.status === 'On Leave').length;

  res.json({
    kpis: {
      totalEmployees: emps.length,
      activeEmployees: emps.filter((e) => e.status === 'Active').length,
      inactiveEmployees: emps.filter((e) => e.status !== 'Active').length,
      tailors: emps.filter((e) => /tailor/i.test(e.role)).length,
      productionStaff: emps.filter((e) => e.department === 'Production' || /production/i.test(e.role)).length,
      cashiers: emps.filter((e) => /cashier/i.test(e.role)).length,
      deliveryPersonnel: emps.filter((e) => /delivery/i.test(e.role)).length,
      presentToday: present,
      absentToday: Math.max(0, emps.filter((e) => e.status === 'Active').length - present - onLeave),
      onLeaveToday: onLeave,
      lateToday: late,
      pendingLeaveRequests: pendingLeaves.length,
      upcomingSalaryPayments: pendingPayroll,
    },
    charts: {
      byDepartment: Object.entries(deptMap).map(([department, count]) => ({ department, count })),
      attendanceOverview: [
        { label: 'Present', count: todayAtt.filter((a) => a.status === 'Present').length },
        { label: 'Late', count: late },
        { label: 'On Leave', count: onLeave },
        { label: 'Absent / Unmarked', count: Math.max(0, emps.filter((e) => e.status === 'Active').length - present - onLeave) },
      ],
    },
    pendingLeaves,
    recentActivities: activities,
  });
});

// =========================================================================
// 2. EMPLOYEE CRUD, PROFILE & ARCHIVE
// =========================================================================
router.get('/employees', (req, res) => {
  const archived = req.query.archived === '1';
  const today = new Date().toISOString().slice(0, 10);
  const rows = db.prepare(`
    SELECT e.*,
           (SELECT status FROM employee_attendance a WHERE a.employee_id = e.id AND a.att_date = ?) AS today_attendance
    FROM employees e
    WHERE COALESCE(e.is_archived, 0) = ?
    ORDER BY e.emp_code ASC
  `).all(today, archived ? 1 : 0);
  res.json({ employees: rows.map((e) => sanitizeEmployee(e, req.user)) });
});

router.get('/employees/:id', (req, res) => {
  const emp = db.prepare('SELECT * FROM employees WHERE id = ? OR emp_code = ?').get(req.params.id, req.params.id);
  if (!emp) return res.status(404).json({ message: 'Employee not found.' });

  const attendance = db.prepare('SELECT * FROM employee_attendance WHERE employee_id = ? ORDER BY att_date DESC LIMIT 31').all(emp.id);
  const leaveRequests = db.prepare('SELECT * FROM employee_leave_requests WHERE employee_id = ? ORDER BY applied_at DESC').all(emp.id);
  const leaveBalances = db.prepare('SELECT * FROM employee_leave_balances WHERE employee_id = ?').all(emp.id);
  const payroll = canViewConfidential(req.user)
    ? db.prepare('SELECT * FROM employee_payroll WHERE employee_id = ? ORDER BY salary_month DESC').all(emp.id)
    : [];
  const jobs = db.prepare(`
    SELECT pt.*, o.order_no, o.garment_type
    FROM production_tasks pt LEFT JOIN orders o ON o.id = pt.order_id
    WHERE pt.tailor_id = ? ORDER BY pt.start_date DESC
  `).all(emp.id);
  const activities = db.prepare('SELECT * FROM employee_activity_logs WHERE employee_id = ? ORDER BY created_at DESC').all(emp.id);

  res.json({
    employee: sanitizeEmployee(emp, req.user),
    canViewConfidential: canViewConfidential(req.user),
    attendance,
    leaveRequests,
    leaveBalances,
    payroll,
    jobs,
    activities,
  });
});

router.post('/employees', (req, res) => {
  const b = req.body || {};
  if (!b.fullName || !b.role || !b.phone) {
    return res.status(400).json({ message: 'Full name, job role, and phone number are required.' });
  }
  const id = uid('emp');
  const code = getNextNo('EMP-', 'employees', 'emp_code', 6);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const nicMasked = b.nic ? `••••${String(b.nic).slice(-4)}` : null;
  const bankMasked = b.bankAccountNumber ? `••••${String(b.bankAccountNumber).slice(-4)}` : null;

  db.prepare(`
    INSERT INTO employees (
      id, emp_code, full_name, role, department, employment_type, phone, email, branch,
      salary, allowances, salary_type, overtime_eligible, payment_frequency, payment_method,
      bank_name, bank_account_holder, bank_account_masked,
      dob, gender, nic_masked, marital_status, emergency_contact, emergency_phone,
      address, city, district, reporting_manager, joined_date,
      specialization, garment_skills, experience_years, education, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, date('now')), ?, ?, ?, ?, ?)
  `).run(
    id, code, b.fullName, b.role, b.department || 'Tailoring', b.employmentType || 'Full-Time', b.phone, b.email || null,
    b.branch || 'Colombo 07 - Flagship',
    Number(b.salary || 0), Number(b.allowances || 0), b.salaryType || 'Monthly', b.overtimeEligible ? 1 : 0,
    b.paymentFrequency || 'Monthly', b.paymentMethod || 'Bank Transfer',
    b.bankName || null, b.bankAccountHolder || null, bankMasked,
    b.dob || null, b.gender || null, nicMasked, b.maritalStatus || null, b.emergencyContact || null, b.emergencyPhone || null,
    b.address || '', b.city || 'Colombo', b.district || 'Colombo', b.reportingManager || 'Sinethyaa K.', b.joinedDate || null,
    b.specialization || '', b.garmentSkills || '', Number(b.experienceYears || 0), b.education || '', b.status || 'Active'
  );

  // Initialize default leave balances
  const insBal = db.prepare('INSERT OR IGNORE INTO employee_leave_balances (id, employee_id, year, leave_type, entitlement, used, remaining) VALUES (?, ?, 2026, ?, ?, 0, ?)');
  insBal.run(uid('lbal'), id, 'Annual Leave', 14, 14);
  insBal.run(uid('lbal'), id, 'Casual Leave', 7, 7);
  insBal.run(uid('lbal'), id, 'Medical Leave', 7, 7);

  logEmpAct(id, 'Employee Registered', `${code} — ${b.fullName} (${b.role})`, actor);
  logAudit(req.user.username, 'Registered Employee', 'Employees', `${code} - ${b.fullName}`);
  res.status(201).json({ employee: sanitizeEmployee(db.prepare('SELECT * FROM employees WHERE id = ?').get(id), req.user) });
});

router.put('/employees/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Employee not found.' });
  const b = req.body || {};
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    UPDATE employees SET
      full_name=?, role=?, department=?, employment_type=?, phone=?, email=?, branch=?,
      salary=?, allowances=?, specialization=?, garment_skills=?, status=?, reporting_manager=?
    WHERE id=?
  `).run(
    b.fullName ?? ex.full_name, b.role ?? ex.role, b.department ?? ex.department, b.employmentType ?? ex.employment_type,
    b.phone ?? ex.phone, b.email ?? ex.email, b.branch ?? ex.branch,
    Number(b.salary ?? ex.salary), Number(b.allowances ?? ex.allowances),
    b.specialization ?? ex.specialization, b.garmentSkills ?? ex.garment_skills,
    b.status ?? ex.status, b.reportingManager ?? ex.reporting_manager, ex.id
  );
  logEmpAct(ex.id, 'Profile Updated', `Role: ${b.role ?? ex.role} • Status: ${b.status ?? ex.status}`, actor);
  res.json({ employee: sanitizeEmployee(db.prepare('SELECT * FROM employees WHERE id = ?').get(ex.id), req.user) });
});

router.post('/employees/:id/archive', (req, res) => {
  const ex = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Employee not found.' });
  const reason = String(req.body?.reason || 'Archived by HR').trim();
  db.prepare("UPDATE employees SET is_archived = 1, status = 'Inactive', archived_at = datetime('now'), archive_reason = ? WHERE id = ?").run(reason, ex.id);
  logEmpAct(ex.id, 'Employee Archived', reason, req.user.fullName || req.user.username);
  res.json({ ok: true });
});

// =========================================================================
// 3. ATTENDANCE MANAGEMENT (prevents duplicates, audits manual edits!)
// =========================================================================
router.get('/attendance', (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const month = req.query.month || date.slice(0, 7);
  const rows = req.query.mode === 'monthly'
    ? db.prepare(`
        SELECT a.*, e.emp_code, e.full_name, e.department, e.role
        FROM employee_attendance a JOIN employees e ON e.id = a.employee_id
        WHERE substr(a.att_date, 1, 7) = ? ORDER BY a.att_date DESC, e.emp_code ASC
      `).all(month)
    : db.prepare(`
        SELECT a.*, e.emp_code, e.full_name, e.department, e.role
        FROM employee_attendance a JOIN employees e ON e.id = a.employee_id
        WHERE a.att_date = ? ORDER BY e.emp_code ASC
      `).all(date);

  const audit = db.prepare(`
    SELECT au.*, e.full_name FROM employee_attendance_audit au
    JOIN employees e ON e.id = au.employee_id ORDER BY au.created_at DESC LIMIT 30
  `).all();
  res.json({ attendance: rows, audit, date, month });
});

router.post('/attendance', (req, res) => {
  const b = req.body || {};
  if (!b.employeeId || !b.attDate) return res.status(400).json({ message: 'Employee and date are required.' });
  const hours = calcWorkingHours(b.clockIn, b.clockOut, b.breakMins ?? 60);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const id = uid('att');
  try {
    db.prepare(`
      INSERT INTO employee_attendance (id, employee_id, att_date, shift, clock_in, clock_out, break_mins, working_hours, overtime_hours, status, is_manual, notes, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, b.employeeId, b.attDate, b.shift || 'Day Shift', b.clockIn || null, b.clockOut || null, Number(b.breakMins ?? 60), hours, Number(b.overtimeHours || 0), b.status || 'Present', b.notes || '', actor);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ message: 'Duplicate attendance entry blocked for this employee and date. Use Correction instead.' });
    }
    throw err;
  }
  res.status(201).json({ record: db.prepare('SELECT * FROM employee_attendance WHERE id = ?').get(id) });
});

router.put('/attendance/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM employee_attendance WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Attendance record not found.' });
  const b = req.body || {};
  const reason = String(b.reason || '').trim();
  if (!reason) return res.status(400).json({ message: 'Reason is required when correcting attendance records.' });
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const clockIn = b.clockIn ?? ex.clock_in;
  const clockOut = b.clockOut ?? ex.clock_out;
  const status = b.status ?? ex.status;
  const hours = calcWorkingHours(clockIn, clockOut, ex.break_mins);

  db.prepare(`
    INSERT INTO employee_attendance_audit (id, attendance_id, employee_id, field_changed, old_value, new_value, reason, changed_by)
    VALUES (?, ?, ?, 'status/time', ?, ?, ?, ?)
  `).run(uid('aau'), ex.id, ex.employee_id, `${ex.status} (${ex.clock_in || '-'}-${ex.clock_out || '-'})`, `${status} (${clockIn || '-'}-${clockOut || '-'})`, reason, actor);

  db.prepare("UPDATE employee_attendance SET clock_in=?, clock_out=?, working_hours=?, overtime_hours=?, status=?, is_manual=1, notes=?, updated_at=datetime('now') WHERE id=?")
    .run(clockIn, clockOut, hours, Number(b.overtimeHours ?? ex.overtime_hours), status, b.notes ?? ex.notes, ex.id);
  res.json({ record: db.prepare('SELECT * FROM employee_attendance WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 4. LEAVE MANAGEMENT
// =========================================================================
router.get('/leave', (_req, res) => {
  const requests = db.prepare(`
    SELECT l.*, e.emp_code, e.full_name, e.department
    FROM employee_leave_requests l JOIN employees e ON e.id = l.employee_id
    ORDER BY l.applied_at DESC
  `).all();
  const balances = db.prepare(`
    SELECT b.*, e.full_name, e.emp_code
    FROM employee_leave_balances b JOIN employees e ON e.id = b.employee_id
    ORDER BY e.emp_code, b.leave_type
  `).all();
  res.json({ requests, balances });
});

router.get('/leave/:id', (req, res) => {
  const request = db.prepare(`
    SELECT l.*, e.emp_code, e.full_name, e.department, e.role
    FROM employee_leave_requests l JOIN employees e ON e.id = l.employee_id
    WHERE l.id = ? OR l.leave_no = ?
  `).get(req.params.id, req.params.id);
  if (!request) return res.status(404).json({ message: 'Leave request not found.' });
  res.json({ request });
});

router.post('/leave', (req, res) => {
  const b = req.body || {};
  if (!b.employeeId || !b.leaveType || !b.startDate || !b.endDate || !b.reason) {
    return res.status(400).json({ message: 'Employee, leave type, dates, and reason are required.' });
  }
  const days = Math.max(1, Math.floor((new Date(b.endDate) - new Date(b.startDate)) / 86400000) + 1);
  const id = uid('lvr');
  const leaveNo = getNextNo(`LV-${new Date().getFullYear()}-`, 'employee_leave_requests', 'leave_no', 101);
  db.prepare(`
    INSERT INTO employee_leave_requests (id, leave_no, employee_id, leave_type, start_date, end_date, days_count, reason, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `).run(id, leaveNo, b.employeeId, b.leaveType, b.startDate, b.endDate, days, b.reason);
  logEmpAct(b.employeeId, 'Leave Applied', `${leaveNo}: ${b.leaveType} (${days} day(s))`, req.user.fullName || req.user.username);
  res.status(201).json({ request: db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(id) });
});

router.post('/leave/:id/decision', (req, res) => {
  const lr = db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(req.params.id);
  if (!lr) return res.status(404).json({ message: 'Leave request not found.' });
  if (lr.status !== 'Pending') return res.status(400).json({ message: `Leave is already ${lr.status}.` });

  const { decision, decisionNote = '' } = req.body || {};
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const nextStatus = decision === 'approve' ? 'Approved' : 'Rejected';

  db.prepare("UPDATE employee_leave_requests SET status = ?, decision_note = ?, decided_by = ?, decided_at = datetime('now') WHERE id = ?")
    .run(nextStatus, decisionNote, actor, lr.id);

  if (nextStatus === 'Approved') {
    db.prepare(`
      UPDATE employee_leave_balances
      SET used = used + ?, remaining = MAX(0, remaining - ?)
      WHERE employee_id = ? AND leave_type = ?
    `).run(lr.days_count, lr.days_count, lr.employee_id, lr.leave_type);

    // Insert 'On Leave' attendance rows without duplicating existing dates
    const d0 = new Date(lr.start_date);
    for (let i = 0; i < lr.days_count && i < 31; i++) {
      const dt = new Date(d0.getTime() + i * 86400000).toISOString().slice(0, 10);
      db.prepare(`
        INSERT OR IGNORE INTO employee_attendance (id, employee_id, att_date, shift, working_hours, overtime_hours, status, is_manual, notes, recorded_by)
        VALUES (?, ?, ?, 'Day Shift', 0, 0, 'On Leave', 1, ?, ?)
      `).run(uid('att'), lr.employee_id, dt, `Approved ${lr.leave_no}`, actor);
    }
  }

  logEmpAct(lr.employee_id, `Leave ${nextStatus}`, `${lr.leave_no}: ${decisionNote}`, actor);
  res.json({ request: db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(lr.id) });
});

// =========================================================================
// 5. SALARY RECORDS & PAYROLL (configurable rules, central payments link!)
// =========================================================================
router.get('/salaries', (req, res) => {
  if (!canViewConfidential(req.user)) {
    return res.status(403).json({ message: 'Restricted: salary & payroll records require HR/Finance/Admin access.' });
  }
  const payrolls = db.prepare(`
    SELECT ep.*, e.emp_code, e.full_name, e.department, e.role
    FROM employee_payroll ep JOIN employees e ON e.id = ep.employee_id
    ORDER BY ep.salary_month DESC, e.emp_code ASC
  `).all();
  const rules = db.prepare('SELECT * FROM payroll_rules ORDER BY code ASC').all();
  const summary = {
    totalPayroll: r2(payrolls.reduce((s, p) => s + Number(p.net_salary || 0), 0)),
    totalBasic: r2(payrolls.reduce((s, p) => s + Number(p.basic_salary || 0), 0)),
    totalAllowances: r2(payrolls.reduce((s, p) => s + Number(p.allowances || 0), 0)),
    totalDeductions: r2(payrolls.reduce((s, p) => s + Number(p.deductions || 0), 0)),
    pendingCount: payrolls.filter((p) => p.status !== 'Paid').length,
    paidCount: payrolls.filter((p) => p.status === 'Paid').length,
  };
  res.json({ payrolls, rules, summary });
});

router.get('/salaries/:id', (req, res) => {
  if (!canViewConfidential(req.user)) return res.status(403).json({ message: 'Restricted salary record.' });
  const payroll = db.prepare(`
    SELECT ep.*, e.emp_code, e.full_name, e.department, e.role, e.bank_name, e.bank_account_masked
    FROM employee_payroll ep JOIN employees e ON e.id = ep.employee_id
    WHERE ep.id = ? OR ep.payroll_no = ?
  `).get(req.params.id, req.params.id);
  if (!payroll) return res.status(404).json({ message: 'Payroll record not found.' });
  res.json({ payroll });
});

router.post('/salaries/generate', (req, res) => {
  if (!canViewConfidential(req.user)) return res.status(403).json({ message: 'Restricted.' });
  const { employeeId, salaryMonth, overtimePay = 0, bonuses = 0, manualDeduction = 0, notes = '' } = req.body || {};
  if (!employeeId || !salaryMonth) return res.status(400).json({ message: 'Employee and salary month (YYYY-MM) are required.' });

  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  if (!emp) return res.status(404).json({ message: 'Employee not found.' });

  const basic = r2(emp.salary || 0);
  const allow = r2(emp.allowances || 0);
  const ot = r2(overtimePay);
  const bon = r2(bonuses);
  const gross = r2(basic + allow + ot + bon);

  // Only apply ACTIVE configurable payroll rules (never hardcoded!)
  const activeRules = db.prepare("SELECT * FROM payroll_rules WHERE is_active = 1 AND rule_type = 'Deduction'").all();
  const breakdown = activeRules.map((r) => ({
    name: r.name,
    amount: r2((basic * Number(r.rate_pct || 0)) / 100 + Number(r.fixed_amount || 0)),
  }));
  if (Number(manualDeduction) > 0) breakdown.push({ name: 'Manual Deduction', amount: r2(manualDeduction) });
  const totalDed = r2(breakdown.reduce((s, b) => s + b.amount, 0));
  const net = r2(Math.max(0, gross - totalDed));

  const id = uid('prl');
  const payrollNo = getNextNo(`PAY-${salaryMonth.replace('-', '')}-`, 'employee_payroll', 'payroll_no', 100);
  try {
    db.prepare(`
      INSERT INTO employee_payroll (id, payroll_no, employee_id, salary_month, basic_salary, allowances, overtime_pay, bonuses, deductions, deduction_breakdown_json, net_salary, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Approval', ?)
    `).run(id, payrollNo, emp.id, salaryMonth, basic, allow, ot, bon, totalDed, JSON.stringify(breakdown), net, notes);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: `Payroll already exists for ${emp.full_name} in ${salaryMonth}.` });
    throw err;
  }
  logEmpAct(emp.id, 'Payroll Generated', `${payrollNo} — Net LKR ${net.toLocaleString()}`, req.user.fullName || req.user.username);
  res.status(201).json({ payroll: db.prepare('SELECT * FROM employee_payroll WHERE id = ?').get(id) });
});

router.post('/salaries/:id/pay', (req, res) => {
  if (!canViewConfidential(req.user)) return res.status(403).json({ message: 'Restricted.' });
  const pr = db.prepare('SELECT * FROM employee_payroll WHERE id = ?').get(req.params.id);
  if (!pr) return res.status(404).json({ message: 'Payroll record not found.' });
  if (pr.status === 'Paid') return res.status(400).json({ message: 'Payroll already paid.' });

  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(pr.employee_id);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const method = req.body?.method || 'Bank Transfer';

  // Write outgoing salary payment into CENTRAL payments ledger!
  const payId = uid('pay');
  const txCode = getNextNo(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code', 1000);
  const rcpNo = getNextNo(`SAL-${new Date().getFullYear()}-`, 'payments', 'receipt_no', 100);
  const accId = String(method).toLowerCase() === 'cash' ? 'acc_cash' : 'acc_bank';

  db.prepare(`
    INSERT INTO payments (id, tx_code, receipt_no, amount, payment_type, direction, method, account_id, status, recorded_by, approved_by, description, reference_type, reference_id)
    VALUES (?, ?, ?, ?, 'Salary Payment', 'Outgoing', ?, ?, 'Confirmed', ?, ?, ?, 'Payroll', ?)
  `).run(payId, txCode, rcpNo, pr.net_salary, method, accId, actor, actor, `Salary ${pr.salary_month} — ${emp.full_name}`, pr.id);

  db.prepare("UPDATE employee_payroll SET status = 'Paid', payment_id = ?, paid_at = datetime('now'), approved_by = ?, approved_at = datetime('now') WHERE id = ?")
    .run(payId, actor, pr.id);
  logEmpAct(emp.id, 'Salary Paid', `${pr.payroll_no} paid via ${method} (${rcpNo})`, actor);
  res.json({ payroll: db.prepare('SELECT * FROM employee_payroll WHERE id = ?').get(pr.id) });
});

router.put('/payroll-rules/:id', (req, res) => {
  if (!canViewConfidential(req.user)) return res.status(403).json({ message: 'Restricted.' });
  const b = req.body || {};
  db.prepare("UPDATE payroll_rules SET rate_pct=?, is_active=?, updated_at=datetime('now') WHERE id=?")
    .run(Number(b.ratePct ?? 0), b.isActive ? 1 : 0, req.params.id);
  res.json({ rule: db.prepare('SELECT * FROM payroll_rules WHERE id = ?').get(req.params.id) });
});

// =========================================================================
// 6. TAILOR PERFORMANCE (100% actual production_tasks & QC records!)
// =========================================================================
router.get('/tailor-performance', (_req, res) => {
  const tailors = db.prepare("SELECT * FROM employees WHERE COALESCE(is_archived,0)=0 AND (department IN ('Tailoring','Production') OR role LIKE '%Tailor%') ORDER BY emp_code ASC").all();
  const rows = tailors.map((t) => {
    const jobs = db.prepare('SELECT * FROM production_tasks WHERE tailor_id = ?').all(t.id);
    const alts = db.prepare('SELECT * FROM alterations WHERE assigned_tailor_id = ?').all(t.id);
    const today = new Date().toISOString().slice(0, 10);

    const assigned = jobs.length;
    const completed = jobs.filter((j) => j.status === 'Completed' || j.stage === 'Ready for Delivery').length;
    const inProgress = jobs.filter((j) => j.status === 'In Progress').length;
    const overdue = jobs.filter((j) => j.status !== 'Completed' && j.expected_date && j.expected_date < today).length;
    const qcInspected = jobs.filter((j) => j.qc_status && j.qc_status !== 'Pending').length;
    const qcPassed = jobs.filter((j) => j.qc_status === 'Approved').length;
    const reworkTotal = jobs.reduce((s, j) => s + Number(j.rework_count || 0), 0);

    return {
      employee_id: t.id,
      emp_code: t.emp_code,
      full_name: t.full_name,
      role: t.role,
      department: t.department,
      specialization: t.specialization || t.garment_skills,
      assigned_jobs: assigned,
      completed_jobs: completed,
      in_progress_jobs: inProgress,
      overdue_jobs: overdue,
      qc_pass_rate: qcInspected > 0 ? r2((qcPassed / qcInspected) * 100) : null,
      rework_count: reworkTotal,
      alterations_assigned: alts.length,
    };
  });
  res.json({ performance: rows });
});

router.get('/tailor-performance/:id', (req, res) => {
  const emp = db.prepare('SELECT * FROM employees WHERE id = ? OR emp_code = ?').get(req.params.id, req.params.id);
  if (!emp) return res.status(404).json({ message: 'Tailor not found.' });
  const jobs = db.prepare(`
    SELECT pt.*, o.order_no, o.garment_type, o.garment_category
    FROM production_tasks pt LEFT JOIN orders o ON o.id = pt.order_id
    WHERE pt.tailor_id = ? ORDER BY pt.start_date DESC
  `).all(emp.id);
  const alterations = db.prepare('SELECT * FROM alterations WHERE assigned_tailor_id = ? ORDER BY created_at DESC').all(emp.id);
  res.json({ tailor: sanitizeEmployee(emp, req.user), jobs, alterations });
});

export default router;
