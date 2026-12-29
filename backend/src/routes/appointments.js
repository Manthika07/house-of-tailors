import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;

function toMins(t) {
  const [h, m] = String(t || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
function addMins(t, mins) {
  const tot = toMins(t) + Number(mins || 30);
  return `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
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

function logStatus(appointmentId, fromStatus, toStatus, note = '', oldDt = null, newDt = null, actor = 'Sinethyaa K.') {
  try {
    db.prepare(`
      INSERT INTO appointment_status_history (id, appointment_id, from_status, to_status, old_datetime, new_datetime, note, actor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid('ash'), appointmentId, fromStatus || null, toStatus, oldDt, newDt, note, actor);
  } catch { /* non-blocking */ }
}

// Rebuild legacy appointments table if old rigid CHECK constraints exist
function migrateAppointmentsTable() {
  try {
    const meta = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='appointments'").get();
    const hasCheck = meta?.sql && meta.sql.includes('CHECK');
    if (hasCheck) {
      db.exec('PRAGMA foreign_keys = OFF;');
      const oldCols = db.prepare('PRAGMA table_info(appointments)').all().map((c) => c.name);
      db.exec(`
        CREATE TABLE IF NOT EXISTS appointments_v2 (
          id TEXT PRIMARY KEY,
          appointment_no TEXT UNIQUE,
          customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
          measurement_id TEXT REFERENCES measurements(id) ON DELETE SET NULL,
          design_id TEXT REFERENCES designs(id) ON DELETE SET NULL,
          employee_id TEXT REFERENCES employees(id) ON DELETE SET NULL,
          appointment_type TEXT NOT NULL,
          appointment_date TEXT NOT NULL,
          appointment_time TEXT NOT NULL,
          end_time TEXT,
          duration_mins INTEGER NOT NULL DEFAULT 30,
          branch TEXT DEFAULT 'Colombo 07 - Flagship',
          priority TEXT DEFAULT 'Normal',
          assigned_staff TEXT DEFAULT 'Kamal Perera',
          status TEXT NOT NULL DEFAULT 'Confirmed',
          original_date TEXT,
          original_time TEXT,
          override_reason TEXT,
          customer_requirements TEXT,
          notes TEXT,
          completion_notes TEXT,
          reminder_enabled INTEGER DEFAULT 1,
          reminder_method TEXT DEFAULT 'SMS',
          reminder_offset TEXT DEFAULT '24 Hours Before',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT
        );
      `);
      const newCols = db.prepare('PRAGMA table_info(appointments_v2)').all().map((c) => c.name);
      const common = oldCols.filter((c) => newCols.includes(c));
      db.exec(`INSERT INTO appointments_v2 (${common.join(',')}) SELECT ${common.join(',')} FROM appointments;`);
      db.exec('DROP TABLE appointments; ALTER TABLE appointments_v2 RENAME TO appointments;');
      db.exec('PRAGMA foreign_keys = ON;');
    } else {
      const alters = [
        'ALTER TABLE appointments ADD COLUMN appointment_no TEXT',
        'ALTER TABLE appointments ADD COLUMN order_id TEXT',
        'ALTER TABLE appointments ADD COLUMN measurement_id TEXT',
        'ALTER TABLE appointments ADD COLUMN design_id TEXT',
        'ALTER TABLE appointments ADD COLUMN employee_id TEXT',
        'ALTER TABLE appointments ADD COLUMN end_time TEXT',
        'ALTER TABLE appointments ADD COLUMN duration_mins INTEGER DEFAULT 30',
        "ALTER TABLE appointments ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
        "ALTER TABLE appointments ADD COLUMN priority TEXT DEFAULT 'Normal'",
        'ALTER TABLE appointments ADD COLUMN original_date TEXT',
        'ALTER TABLE appointments ADD COLUMN original_time TEXT',
        'ALTER TABLE appointments ADD COLUMN override_reason TEXT',
        'ALTER TABLE appointments ADD COLUMN customer_requirements TEXT',
        'ALTER TABLE appointments ADD COLUMN completion_notes TEXT',
        'ALTER TABLE appointments ADD COLUMN reminder_enabled INTEGER DEFAULT 1',
        "ALTER TABLE appointments ADD COLUMN reminder_method TEXT DEFAULT 'SMS'",
        "ALTER TABLE appointments ADD COLUMN reminder_offset TEXT DEFAULT '24 Hours Before'",
        'ALTER TABLE appointments ADD COLUMN updated_at TEXT',
      ];
      for (const s of alters) { try { db.exec(s); } catch { /* exists */ } }
    }
  } catch (err) {
    console.warn('Appointments migration warning:', err.message);
    try { db.exec('PRAGMA foreign_keys = ON;'); } catch { /* ignore */ }
  }
}

function seedAppointmentsModule() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM appointment_types').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO appointment_types (id, code, name, default_duration_mins, description) VALUES (?, ?, ?, ?, ?)');
      const types = [
        ['at_meas', 'MEAS', 'Measurement Session', 45, 'Take new body measurements for garments'],
        ['at_des', 'DES', 'Design Consultation', 45, 'Discuss bespoke designs and styling'],
        ['at_fab', 'FAB', 'Fabric Consultation', 30, 'Explore fabrics, swatches and colours'],
        ['at_fit1', 'FIT1', 'Initial Fitting', 45, 'First basted garment fitting'],
        ['at_fit2', 'FIT2', 'Final Fitting', 30, 'Final inspection fitting before collection'],
        ['at_alt', 'ALT', 'Alteration Consultation', 30, 'Assess garment correction requirements'],
        ['at_col', 'COL', 'Garment Collection', 20, 'Customer collects completed garment'],
        ['at_gen', 'GEN', 'General Consultation', 30, 'Other tailoring enquiries'],
      ];
      for (const [id, code, name, dur, desc] of types) ins.run(id, code, name, dur, desc);
    }

    // Backfill existing appointments app_1..app_3
    const rows = db.prepare('SELECT * FROM appointments').all();
    rows.forEach((a, idx) => {
      const no = a.appointment_no || `APT-2026-${String(101 + idx)}`;
      const endT = a.end_time || addMins(a.appointment_time, a.duration_mins || 45);
      const empRow = db.prepare('SELECT id FROM employees WHERE full_name = ?').get(a.assigned_staff);
      const nextStatus = a.status === 'Scheduled' ? 'Confirmed' : a.status;
      db.prepare(`
        UPDATE appointments SET
          appointment_no = COALESCE(appointment_no, ?),
          end_time = COALESCE(end_time, ?),
          duration_mins = COALESCE(duration_mins, 45),
          employee_id = COALESCE(employee_id, ?),
          status = ?
        WHERE id = ?
      `).run(no, endT, empRow?.id || 'emp_2', nextStatus, a.id);
    });

    if (db.prepare('SELECT COUNT(*) AS cnt FROM employee_availability').get().cnt === 0) {
      const emps = db.prepare('SELECT id FROM employees WHERE COALESCE(is_archived,0) = 0').all();
      const ins = db.prepare('INSERT OR IGNORE INTO employee_availability (id, employee_id, working_days, start_time, end_time, break_start, break_end) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const e of emps) ins.run(uid('eav'), e.id, 'Mon,Tue,Wed,Thu,Fri,Sat', '09:00', '18:00', '13:00', '14:00');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM appointment_reminders').get().cnt === 0) {
      const first = db.prepare('SELECT a.*, c.phone FROM appointments a JOIN customers c ON c.id = a.customer_id LIMIT 2').all();
      for (const a of first) {
        db.prepare(`
          INSERT INTO appointment_reminders (id, appointment_id, method, remind_offset, scheduled_for, contact, status)
          VALUES (?, ?, 'SMS', '24 Hours Before', ?, ?, 'Pending')
        `).run(uid('arm'), a.id, `${a.appointment_date} ${a.appointment_time}`, a.phone || '');
      }
    }
  } catch (err) {
    console.warn('Appointments seed warning:', err.message);
  }
}

migrateAppointmentsTable();
seedAppointmentsModule();

// Scheduling conflict check (double-booking + approved leave)
function detectConflict({ employeeId, staffName, date, startTime, durationMins = 30, excludeId = null }) {
  const newStart = toMins(startTime);
  const newEnd = newStart + Number(durationMins || 30);

  if (employeeId) {
    const leave = db.prepare(`
      SELECT leave_no, leave_type FROM employee_leave_requests
      WHERE employee_id = ? AND status = 'Approved' AND ? BETWEEN start_date AND end_date
      LIMIT 1
    `).get(employeeId, date);
    if (leave) return { conflict: true, reason: `Employee is on approved ${leave.leave_type} (${leave.leave_no}) on ${date}.` };
  }

  const sameDay = db.prepare(`
    SELECT id, appointment_no, appointment_time, end_time, duration_mins, assigned_staff
    FROM appointments
    WHERE appointment_date = ?
      AND status NOT IN ('Cancelled', 'Completed', 'No-Show')
      AND (employee_id = ? OR assigned_staff = ?)
  `).all(date, employeeId || '', staffName || '');

  for (const existing of sameDay) {
    if (excludeId && existing.id === excludeId) continue;
    const exStart = toMins(existing.appointment_time);
    const exEnd = exStart + Number(existing.duration_mins || 30);
    if (newStart < exEnd && newEnd > exStart) {
      return { conflict: true, reason: `Overlaps with ${existing.appointment_no || existing.id} (${existing.appointment_time}–${existing.end_time || addMins(existing.appointment_time, existing.duration_mins)}) for ${existing.assigned_staff}.` };
    }
  }
  return { conflict: false };
}

// =========================================================================
// 1. DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const all = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.phone AS customer_phone, o.order_no
    FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    LEFT JOIN orders o ON o.id = a.order_id
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
  `).all();

  const byTypeMap = {};
  const byStatusMap = {};
  for (const a of all) {
    byTypeMap[a.appointment_type] = (byTypeMap[a.appointment_type] || 0) + 1;
    byStatusMap[a.status] = (byStatusMap[a.status] || 0) + 1;
  }

  res.json({
    kpis: {
      total: all.length,
      todayCount: all.filter((a) => a.appointment_date === today).length,
      upcomingCount: all.filter((a) => a.appointment_date >= today && !['Cancelled', 'Completed', 'No-Show'].includes(a.status)).length,
      pendingCount: all.filter((a) => a.status === 'Pending Confirmation').length,
      confirmedCount: all.filter((a) => a.status === 'Confirmed').length,
      completedCount: all.filter((a) => a.status === 'Completed').length,
      cancelledCount: all.filter((a) => a.status === 'Cancelled').length,
      noShowCount: all.filter((a) => a.status === 'No-Show').length,
    },
    charts: {
      byType: Object.entries(byTypeMap).map(([type, count]) => ({ type, count })),
      byStatus: Object.entries(byStatusMap).map(([status, count]) => ({ status, count })),
    },
    todaysSchedule: all.filter((a) => a.appointment_date === today),
    upcoming: all.filter((a) => a.appointment_date >= today && !['Cancelled', 'Completed', 'No-Show'].includes(a.status)).slice(0, 8),
  });
});

// =========================================================================
// 2. APPOINTMENTS CRUD, CONFLICT GUARD, STATUS & RESCHEDULE
// =========================================================================
router.get('/appointments', (req, res) => {
  const { date = '', status = '', staff = '' } = req.query;
  const rows = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone,
           o.order_no, o.garment_type
    FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    LEFT JOIN orders o ON o.id = a.order_id
    ORDER BY a.appointment_date DESC, a.appointment_time ASC
  `).all();
  const filtered = rows.filter((r) => (!date || r.appointment_date === date) && (!status || r.status === status) && (!staff || r.assigned_staff === staff));
  res.json({ appointments: filtered });
});

router.get('/appointments/:id', (req, res) => {
  const appointment = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           o.order_no, o.garment_type, o.status AS order_status
    FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    LEFT JOIN orders o ON o.id = a.order_id
    WHERE a.id = ? OR a.appointment_no = ?
  `).get(req.params.id, req.params.id);
  if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
  const reminders = db.prepare('SELECT * FROM appointment_reminders WHERE appointment_id = ?').all(appointment.id);
  const history = db.prepare('SELECT * FROM appointment_status_history WHERE appointment_id = ? ORDER BY created_at DESC').all(appointment.id);
  res.json({ appointment, reminders, history });
});

router.post('/appointments', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.appointmentType || !b.appointmentDate || !b.appointmentTime) {
    return res.status(400).json({ message: 'Customer, type, date, and start time are required.' });
  }
  const emp = b.employeeId ? db.prepare('SELECT id, full_name FROM employees WHERE id = ?').get(b.employeeId) : null;
  const staffName = emp?.full_name || b.assignedStaff || 'Kamal Perera';
  const duration = Number(b.durationMins || 30);

  const check = detectConflict({ employeeId: emp?.id || b.employeeId, staffName, date: b.appointmentDate, startTime: b.appointmentTime, durationMins: duration });
  if (check.conflict && !(b.overrideConflict && String(b.overrideReason || '').trim())) {
    return res.status(409).json({ message: `Scheduling conflict: ${check.reason}` });
  }

  const id = uid('app');
  const aptNo = getNextNo(`APT-${new Date().getFullYear()}-`, 'appointments', 'appointment_no', 103);
  const endTime = b.endTime || addMins(b.appointmentTime, duration);
  const status = b.saveAsDraft ? 'Draft' : (b.status || 'Confirmed');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO appointments (
      id, appointment_no, customer_id, order_id, employee_id, appointment_type, appointment_date, appointment_time, end_time,
      duration_mins, branch, priority, assigned_staff, status, override_reason, customer_requirements, notes,
      reminder_enabled, reminder_method, reminder_offset
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, aptNo, b.customerId, b.orderId || null, emp?.id || b.employeeId || null,
    b.appointmentType, b.appointmentDate, b.appointmentTime, endTime, duration,
    b.branch || 'Colombo 07 - Flagship', b.priority || 'Normal', staffName, status,
    check.conflict ? b.overrideReason : null, b.customerRequirements || '', b.notes || '',
    b.reminderEnabled === false ? 0 : 1, b.reminderMethod || 'SMS', b.reminderOffset || '24 Hours Before'
  );

  if (b.reminderEnabled !== false) {
    const cus = db.prepare('SELECT phone, email FROM customers WHERE id = ?').get(b.customerId);
    db.prepare(`
      INSERT INTO appointment_reminders (id, appointment_id, method, remind_offset, scheduled_for, contact, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Pending')
    `).run(uid('arm'), id, b.reminderMethod || 'SMS', b.reminderOffset || '24 Hours Before', `${b.appointmentDate} ${b.appointmentTime}`, b.reminderMethod === 'Email' ? (cus?.email || '') : (cus?.phone || ''));
  }

  logStatus(id, null, status, check.conflict ? `Override: ${b.overrideReason}` : 'Appointment scheduled', null, `${b.appointmentDate} ${b.appointmentTime}`, actor);
  logAudit(req.user.username, 'Created Appointment', 'Appointments', `${aptNo} (${b.appointmentType})`);
  res.status(201).json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) });
});

router.put('/appointments/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Appointment not found.' });
  const b = req.body || {};
  const nextDate = b.appointmentDate ?? ex.appointment_date;
  const nextTime = b.appointmentTime ?? ex.appointment_time;
  const nextDur = Number(b.durationMins ?? ex.duration_mins ?? 30);
  const nextStaff = b.assignedStaff ?? ex.assigned_staff;
  const isRescheduled = nextDate !== ex.appointment_date || nextTime !== ex.appointment_time;

  if (isRescheduled) {
    const check = detectConflict({ employeeId: ex.employee_id, staffName: nextStaff, date: nextDate, startTime: nextTime, durationMins: nextDur, excludeId: ex.id });
    if (check.conflict && !(b.overrideConflict && String(b.overrideReason || '').trim())) {
      return res.status(409).json({ message: `Scheduling conflict: ${check.reason}` });
    }
  }

  const nextStatus = b.status ?? (isRescheduled ? 'Rescheduled' : ex.status);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    UPDATE appointments SET
      appointment_type=?, appointment_date=?, appointment_time=?, end_time=?, duration_mins=?,
      assigned_staff=?, status=?, original_date=COALESCE(original_date, ?), original_time=COALESCE(original_time, ?),
      notes=?, completion_notes=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.appointmentType ?? ex.appointment_type, nextDate, nextTime, addMins(nextTime, nextDur), nextDur,
    nextStaff, nextStatus, isRescheduled ? ex.appointment_date : ex.original_date, isRescheduled ? ex.appointment_time : ex.original_time,
    b.notes ?? ex.notes, b.completionNotes ?? ex.completion_notes, ex.id
  );

  // IMPORTANT: Completing a fitting/collection appointment does NOT mark linked order Completed!
  logStatus(ex.id, ex.status, nextStatus, b.note || (isRescheduled ? 'Rescheduled (original time preserved)' : 'Updated'), `${ex.appointment_date} ${ex.appointment_time}`, `${nextDate} ${nextTime}`, actor);
  res.json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(ex.id) });
});

router.get('/types', (_req, res) => {
  res.json({ types: db.prepare('SELECT * FROM appointment_types ORDER BY name ASC').all() });
});

router.get('/customers', (_req, res) => {
  const customers = db.prepare(`
    SELECT c.id, c.customer_code, c.full_name, c.phone,
           COUNT(a.id) AS total_appointments,
           SUM(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
           SUM(CASE WHEN a.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
           MAX(a.appointment_date) AS last_visit
    FROM customers c
    LEFT JOIN appointments a ON a.customer_id = c.id
    WHERE COALESCE(c.is_archived,0) = 0
    GROUP BY c.id
    ORDER BY total_appointments DESC, c.full_name ASC
  `).all();
  res.json({ customers });
});

router.get('/staff-availability', (_req, res) => {
  const staff = db.prepare(`
    SELECT e.id, e.emp_code, e.full_name, e.role, e.department, e.branch,
           COALESCE(av.working_days, 'Mon,Tue,Wed,Thu,Fri,Sat') AS working_days,
           COALESCE(av.start_time, '09:00') AS start_time,
           COALESCE(av.end_time, '18:00') AS end_time,
           COALESCE(av.break_start, '13:00') AS break_start,
           COALESCE(av.break_end, '14:00') AS break_end,
           COALESCE(av.is_accepting_appointments, 1) AS is_accepting_appointments
    FROM employees e
    LEFT JOIN employee_availability av ON av.employee_id = e.id
    WHERE COALESCE(e.is_archived,0) = 0 AND e.status = 'Active'
    ORDER BY e.emp_code ASC
  `).all();
  res.json({ staff });
});

router.put('/staff-availability/:employeeId', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    INSERT INTO employee_availability (id, employee_id, working_days, start_time, end_time, break_start, break_end, is_accepting_appointments)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(employee_id) DO UPDATE SET
      working_days=excluded.working_days, start_time=excluded.start_time, end_time=excluded.end_time,
      break_start=excluded.break_start, break_end=excluded.break_end, is_accepting_appointments=excluded.is_accepting_appointments, updated_at=datetime('now')
  `).run(uid('eav'), req.params.employeeId, b.workingDays || 'Mon,Tue,Wed,Thu,Fri,Sat', b.startTime || '09:00', b.endTime || '18:00', b.breakStart || '13:00', b.breakEnd || '14:00', b.isAccepting === false ? 0 : 1);
  res.json({ ok: true });
});

router.get('/reminders', (_req, res) => {
  const reminders = db.prepare(`
    SELECT r.*, a.appointment_no, a.appointment_date, a.appointment_time, c.full_name AS customer_name
    FROM appointment_reminders r
    JOIN appointments a ON a.id = r.appointment_id
    JOIN customers c ON c.id = a.customer_id
    ORDER BY r.scheduled_for ASC
  `).all();
  res.json({ reminders });
});

router.get('/history', (_req, res) => {
  const appointments = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, o.order_no
    FROM appointments a JOIN customers c ON c.id = a.customer_id LEFT JOIN orders o ON o.id = a.order_id
    WHERE a.status IN ('Completed', 'Cancelled', 'Rescheduled', 'No-Show')
    ORDER BY a.appointment_date DESC
  `).all();
  const logs = db.prepare('SELECT h.*, a.appointment_no FROM appointment_status_history h JOIN appointments a ON a.id = h.appointment_id ORDER BY h.created_at DESC LIMIT 80').all();
  res.json({ appointments, logs });
});

export default router;
