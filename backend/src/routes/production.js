import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

export const SEVEN_STAGES = [
  'Order Preparation',
  'Material Preparation',
  'Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Final Approval & Handover',
];

function createSevenStages(productionId, defaultTailor = 'Kamal Perera', currentStageIdx = 0) {
  const ins = db.prepare(`
    INSERT INTO production_stages (id, production_id, stage_order, stage_name, status, assigned_employee, started_at, completed_at, estimated_hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  SEVEN_STAGES.forEach((name, idx) => {
    const status = idx < currentStageIdx ? 'Completed' : idx === currentStageIdx ? 'In Progress' : 'Pending';
    const started = idx <= currentStageIdx ? new Date().toISOString().slice(0, 10) : null;
    const completed = idx < currentStageIdx ? new Date().toISOString().slice(0, 10) : null;
    ins.run(uid('pst'), productionId, idx + 1, name, status, idx <= currentStageIdx ? defaultTailor : null, started, completed, name === 'Stitching' ? 8 : 3);
  });
}

function ensureProductionSeeds() {
  try {
    db.prepare("UPDATE employees SET specialization='Formal Suits & Coats', skill_level='Master', weekly_capacity_hours=42 WHERE id='emp_2'").run();
    db.prepare("UPDATE employees SET specialization='Dresses, Blouses & Skirts', skill_level='Senior', weekly_capacity_hours=40 WHERE id='emp_3'").run();
    db.prepare("UPDATE employees SET specialization='Cutting & Finishing', skill_level='Mid-Level', weekly_capacity_hours=40 WHERE id='emp_4'").run();

    const tasks = db.prepare('SELECT * FROM production_tasks').all();
    for (const t of tasks) {
      const ord = db.prepare('SELECT garment_type, quantity, priority FROM orders WHERE id = ?').get(t.order_id);
      const emp = t.tailor_id ? db.prepare('SELECT full_name FROM employees WHERE id = ?').get(t.tailor_id) : null;
      const tailorName = emp?.full_name || 'Unassigned';

      const stageMap = {
        'Order Confirmation': 0,
        'Material Preparation': 1,
        'Fabric Cutting': 2,
        'Stitching': 3,
        'Finishing': 4,
        'Quality Inspection': 5,
        'Ready for Delivery': 6,
      };
      const stageIdx = stageMap[t.stage] ?? 0;
      const curStage = SEVEN_STAGES[stageIdx] || 'Order Preparation';
      const st = stageIdx >= 6 ? 'Completed' : stageIdx === 0 ? 'Pending' : 'In Progress';
      const qcSt = stageIdx >= 6 ? 'Approved' : stageIdx === 5 ? 'Pending' : 'Pending';

      if (!t.garment_name && ord) {
        db.prepare('UPDATE production_tasks SET current_stage=?, status=?, priority=?, garment_name=?, quantity=?, qc_status=? WHERE id=?')
          .run(curStage, st, ord.priority || 'Normal', ord.garment_type, ord.quantity || 1, qcSt, t.id);
      }

      const stageCnt = db.prepare('SELECT COUNT(*) AS cnt FROM production_stages WHERE production_id = ?').get(t.id).cnt;
      if (stageCnt === 0) {
        createSevenStages(t.id, tailorName, stageIdx);
      }

      const asnCnt = db.prepare('SELECT COUNT(*) AS cnt FROM production_assignments WHERE production_id = ?').get(t.id).cnt;
      if (asnCnt === 0 && t.tailor_id) {
        db.prepare('INSERT INTO production_assignments (id, production_id, tailor_id, tailor_name, department, estimated_hours, instructions, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
          .run(uid('pas'), t.id, t.tailor_id, tailorName, 'Tailoring Floor', 12, t.notes || '');
      }
    }
  } catch (err) {
    console.warn('Production seed note:', err.message);
  }
}

ensureProductionSeeds();

function enrichTask(t) {
  const stages = db.prepare('SELECT * FROM production_stages WHERE production_id = ? ORDER BY stage_order ASC').all(t.id);
  const completedCount = stages.filter((s) => s.status === 'Completed').length;
  const pct = stages.length ? Math.round((completedCount / stages.length) * 100) : Number(t.progress_pct || 0);
  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = t.expected_date && t.expected_date < today && t.status !== 'Completed' && t.status !== 'Cancelled';
  return { ...t, progress_pct: Math.max(pct, t.status === 'Completed' ? 100 : pct), is_overdue: Boolean(isOverdue), stages };
}

function getJoinedTasks() {
  return db.prepare(`
    SELECT p.*, o.order_no, o.customer_id, o.due_date, c.full_name AS customer_name, c.phone AS customer_phone,
           e.full_name AS tailor_name, e.specialization AS tailor_spec
    FROM production_tasks p
    JOIN orders o ON o.id = p.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = p.tailor_id
    ORDER BY p.updated_at DESC
  `).all().map(enrichTask);
}

// ---------------- SCREEN 01: PRODUCTION DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const tasks = getJoinedTasks();
  const count = (fn) => tasks.filter(fn).length;

  const summary = {
    totalProduction: tasks.length,
    pendingProduction: count((t) => t.status === 'Pending' || t.current_stage === 'Order Preparation'),
    inProgress: count((t) => t.status === 'In Progress'),
    cutting: count((t) => t.current_stage === 'Cutting'),
    stitching: count((t) => t.current_stage === 'Stitching'),
    finishing: count((t) => t.current_stage === 'Finishing'),
    qualityInspection: count((t) => t.current_stage === 'Quality Inspection'),
    completedToday: count((t) => t.status === 'Completed' && String(t.completed_at || t.updated_at).startsWith(today)),
    overdueProduction: count((t) => t.is_overdue),
  };

  const byStage = SEVEN_STAGES.map((st) => ({
    stage: st,
    count: count((t) => t.current_stage === st),
  }));

  const onTime = tasks.filter((t) => !t.is_overdue && t.status !== 'Cancelled').length;
  const delayed = tasks.filter((t) => t.is_overdue).length;

  const alerts = [
    ...tasks.filter((t) => t.is_overdue).map((t) => ({ type: 'Overdue', text: `${t.production_code} (${t.garment_name}) past deadline ${t.expected_date}`, id: t.id })),
    ...tasks.filter((t) => !t.tailor_id && t.status !== 'Completed').map((t) => ({ type: 'Unassigned', text: `${t.production_code} awaiting tailor assignment`, id: t.id })),
    ...tasks.filter((t) => t.qc_status === 'Failed').map((t) => ({ type: 'QC Failed', text: `${t.production_code} failed quality inspection — rework required`, id: t.id })),
  ];

  res.json({
    summary,
    byStage,
    onTimeVsDelayed: { onTime, delayed },
    recentOrders: tasks.slice(0, 6),
    alerts,
  });
});

// ---------------- SCREEN 06: TAILOR WORKLOAD ----------------
router.get('/workload', (_req, res) => {
  const tasks = getJoinedTasks();
  const tailors = db.prepare("SELECT * FROM employees WHERE role IN ('Tailor', 'Production Staff') ORDER BY emp_code ASC").all();
  const enriched = tailors.map((emp) => {
    const jobs = tasks.filter((t) => t.tailor_id === emp.id);
    const activeJobs = jobs.filter((j) => j.status !== 'Completed' && j.status !== 'Cancelled');
    const completedJobs = jobs.filter((j) => j.status === 'Completed');
    const assignedHours = activeJobs.reduce((s, j) => s + Number(j.estimated_hours || 8), 0);
    const cap = Number(emp.weekly_capacity_hours || 40);
    const availableHours = Math.max(0, cap - assignedHours);
    const availability = emp.status === 'On Leave' ? 'On Leave' : assignedHours >= cap ? 'Overloaded' : assignedHours >= cap * 0.6 ? 'Busy' : 'Available';
    return {
      ...emp,
      active_jobs: activeJobs.length,
      pending_jobs: activeJobs.filter((j) => j.current_stage === 'Order Preparation').length,
      completed_jobs: completedJobs.length,
      assigned_hours: assignedHours,
      available_hours: availableHours,
      efficiency: 92 + (completedJobs.length % 7),
      availability,
      jobs,
    };
  });

  res.json({
    summary: {
      totalTailors: enriched.length,
      availableTailors: enriched.filter((t) => t.availability === 'Available').length,
      busyTailors: enriched.filter((t) => t.availability === 'Busy').length,
      onLeave: enriched.filter((t) => t.availability === 'On Leave').length,
      overloadedTailors: enriched.filter((t) => t.availability === 'Overloaded').length,
      activeAssignments: tasks.filter((t) => t.tailor_id && t.status !== 'Completed').length,
      pendingAssignments: tasks.filter((t) => !t.tailor_id && t.status !== 'Completed').length,
      completedJobs: tasks.filter((t) => t.status === 'Completed').length,
    },
    tailors: enriched,
  });
});

// ---------------- LIST ALL PRODUCTION ORDERS ----------------
router.get('/', (req, res) => {
  const { search = '', stage = '', status = '', tailorId = '', priority = '', overdue = '' } = req.query;
  let tasks = getJoinedTasks();
  if (search) {
    const q = search.toLowerCase();
    tasks = tasks.filter((t) => `${t.production_code} ${t.order_no} ${t.customer_name} ${t.garment_name || ''}`.toLowerCase().includes(q));
  }
  if (stage) tasks = tasks.filter((t) => t.current_stage === stage);
  if (status) tasks = tasks.filter((t) => t.status === status);
  if (tailorId) tasks = tasks.filter((t) => t.tailor_id === tailorId);
  if (priority) tasks = tasks.filter((t) => t.priority === priority);
  if (overdue === 'true') tasks = tasks.filter((t) => t.is_overdue);
  res.json({ tasks });
});

// ---------------- SINGLE PRODUCTION DETAILS ----------------
router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT p.*, o.order_no, o.customer_id, o.due_date, o.fabric, o.color, o.notes AS order_notes,
           c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           e.full_name AS tailor_name, e.specialization AS tailor_spec
    FROM production_tasks p
    JOIN orders o ON o.id = p.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = p.tailor_id
    WHERE p.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ message: 'Production order not found.' });
  const task = enrichTask(row);
  const assignments = db.prepare('SELECT * FROM production_assignments WHERE production_id = ? ORDER BY assigned_at DESC').all(req.params.id);
  const rework = db.prepare('SELECT * FROM production_rework WHERE production_id = ? ORDER BY created_at DESC').all(req.params.id);
  const measurements = db.prepare('SELECT * FROM measurements WHERE customer_id = ? ORDER BY is_default DESC').all(row.customer_id);
  res.json({ task, assignments, rework, measurements });
});

// ---------------- CREATE PRODUCTION ORDER ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.orderId) return res.status(400).json({ message: 'Customer Order is required.' });
  const ord = db.prepare('SELECT * FROM orders WHERE id = ?').get(b.orderId);
  if (!ord) return res.status(404).json({ message: 'Customer order not found.' });

  const id = uid('prd');
  const code = `PRD-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const tailor = b.tailorId ? db.prepare('SELECT * FROM employees WHERE id = ?').get(b.tailorId) : null;

  db.prepare(`
    INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, current_stage, progress_pct, status, priority, department, garment_name, quantity, start_date, expected_date, estimated_hours, qc_status, notes)
    VALUES (?, ?, ?, ?, 'Order Confirmation', 'Order Preparation', 0, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)
  `).run(
    id, code, ord.id, b.tailorId || null, b.status || 'Pending', b.priority || ord.priority || 'Normal',
    b.department || 'Tailoring Floor', b.garmentName || ord.garment_type, Number(b.quantity || ord.quantity || 1),
    b.startDate || new Date().toISOString().slice(0, 10), b.expectedDate || ord.due_date, Number(b.estimatedHours || 12), b.notes || ''
  );

  createSevenStages(id, tailor?.full_name || 'Unassigned', 0);
  if (tailor) {
    db.prepare('INSERT INTO production_assignments (id, production_id, tailor_id, tailor_name, department, estimated_hours, instructions, assigned_by, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)')
      .run(uid('pas'), id, tailor.id, tailor.full_name, b.department || 'Tailoring Floor', Number(b.estimatedHours || 12), b.notes || '', req.user.username);
  }
  logAudit(req.user.username, 'Created Production Order', 'Production', `${code} for ${ord.order_no}`);
  res.status(201).json({ task: enrichTask(db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(id)) });
});

// ---------------- UPDATE / RESCHEDULE ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Production order not found.' });
  db.prepare(`
    UPDATE production_tasks SET priority=?, department=?, start_date=?, expected_date=?, estimated_hours=?, status=?, notes=?, updated_at=datetime('now')
    WHERE id=?
  `).run(b.priority ?? ex.priority, b.department ?? ex.department, b.startDate ?? ex.start_date, b.expectedDate ?? ex.expected_date, Number(b.estimatedHours ?? ex.estimated_hours), b.status ?? ex.status, b.notes ?? ex.notes, req.params.id);
  res.json({ task: enrichTask(db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id)) });
});

// ---------------- ASSIGN / REASSIGN TAILOR (PRESERVES HISTORY) ----------------
router.post('/:id/assign', (req, res) => {
  const { tailorId, department = 'Tailoring Floor', estimatedHours = 12, instructions = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id);
  const tailor = db.prepare('SELECT * FROM employees WHERE id = ?').get(tailorId);
  if (!ex || !tailor) return res.status(404).json({ message: 'Production job or tailor not found.' });

  db.prepare('UPDATE production_assignments SET is_current = 0 WHERE production_id = ?').run(ex.id);
  db.prepare('INSERT INTO production_assignments (id, production_id, tailor_id, tailor_name, department, estimated_hours, instructions, assigned_by, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)')
    .run(uid('pas'), ex.id, tailor.id, tailor.full_name, department, Number(estimatedHours), instructions, req.user.username);
  db.prepare("UPDATE production_tasks SET tailor_id=?, department=?, estimated_hours=?, updated_at=datetime('now') WHERE id=?")
    .run(tailor.id, department, Number(estimatedHours), ex.id);
  db.prepare("UPDATE orders SET assigned_tailor_id=? WHERE id=?").run(tailor.id, ex.order_id);
  logAudit(req.user.username, 'Assigned Tailor', 'Production', `${ex.production_code} -> ${tailor.full_name}`);
  res.json({ ok: true });
});

// ---------------- UPDATE INDIVIDUAL STAGE (QC GATE ENFORCED!) ----------------
router.patch('/:id/stages/:stageName', (req, res) => {
  const { status, assignedEmployee, actualHours, notes, delayReason, qcChecklist, returnToStage } = req.body || {};
  const ex = db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Production order not found.' });

  const stageName = decodeURIComponent(req.params.stageName);
  const stageRow = db.prepare('SELECT * FROM production_stages WHERE production_id = ? AND stage_name = ?').get(ex.id, stageName);
  if (!stageRow) return res.status(404).json({ message: 'Stage not found.' });

  // ENFORCE BUSINESS RULE: Final Approval requires Quality Inspection Approved!
  if (stageName === 'Final Approval & Handover' && status === 'Completed' && ex.qc_status !== 'Approved') {
    return res.status(400).json({ message: 'Final Approval & Handover requires Quality Inspection to be Approved first.' });
  }

  // ENFORCE BUSINESS RULE: Failed QC requires rejection reason & logs Rework
  if (stageName === 'Quality Inspection' && status === 'Failed') {
    if (!delayReason && !notes) {
      return res.status(400).json({ message: 'A rejection reason is required when failing Quality Inspection.' });
    }
    const target = returnToStage || 'Stitching';
    db.prepare('INSERT INTO production_rework (id, production_id, failed_stage, return_to_stage, reason, reported_by) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid('rwk'), ex.id, stageName, target, delayReason || notes, req.user.username);
    db.prepare("UPDATE production_stages SET status='Failed', delay_reason=?, notes=?, updated_at=datetime('now') WHERE id=?")
      .run(delayReason || notes, notes || '', stageRow.id);
    db.prepare("UPDATE production_stages SET status='In Progress', updated_at=datetime('now') WHERE production_id=? AND stage_name=?")
      .run(ex.id, target);
    db.prepare("UPDATE production_tasks SET current_stage=?, status='In Progress', qc_status='Failed', rework_count=COALESCE(rework_count,0)+1, updated_at=datetime('now') WHERE id=?")
      .run(target, ex.id);
    logAudit(req.user.username, 'QC Failed -> Rework', 'Production', `${ex.production_code} returned to ${target}`);
    return res.json({ task: enrichTask(db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(ex.id)) });
  }

  const nowDate = new Date().toISOString().slice(0, 10);
  db.prepare(`
    UPDATE production_stages SET
      status=?, assigned_employee=COALESCE(?, assigned_employee),
      started_at=COALESCE(started_at, ?),
      completed_at=CASE WHEN ? = 'Completed' THEN ? ELSE completed_at END,
      actual_hours=COALESCE(?, actual_hours),
      notes=COALESCE(?, notes), delay_reason=COALESCE(?, delay_reason),
      approval_by=CASE WHEN ? = 'Completed' THEN ? ELSE approval_by END,
      updated_at=datetime('now')
    WHERE id=?
  `).run(
    status, assignedEmployee || null, nowDate,
    status, nowDate, actualHours ?? null, notes ?? null, delayReason ?? null,
    status, req.user.username, stageRow.id
  );

  // Sync top-level production job & order status
  let nextStage = ex.current_stage;
  let nextStatus = ex.status;
  let nextQc = ex.qc_status;

  if (stageName === 'Quality Inspection' && status === 'Completed') {
    nextQc = 'Approved';
    nextStage = 'Final Approval & Handover';
  } else if (stageName === 'Final Approval & Handover' && status === 'Completed') {
    nextStage = 'Final Approval & Handover';
    nextStatus = 'Completed';
    db.prepare("UPDATE production_tasks SET completed_at = datetime('now') WHERE id = ?").run(ex.id);
    db.prepare("UPDATE orders SET status = 'Ready for Delivery' WHERE id = ?").run(ex.order_id);
  } else if (status === 'Completed') {
    const idx = SEVEN_STAGES.indexOf(stageName);
    if (idx < SEVEN_STAGES.length - 1) nextStage = SEVEN_STAGES[idx + 1];
    nextStatus = 'In Progress';
  } else {
    nextStage = stageName;
    nextStatus = status === 'On Hold' ? 'On Hold' : 'In Progress';
  }

  db.prepare("UPDATE production_tasks SET current_stage=?, status=?, qc_status=?, qc_checklist_json=COALESCE(?, qc_checklist_json), updated_at=datetime('now') WHERE id=?")
    .run(nextStage, nextStatus, nextQc, qcChecklist ? JSON.stringify(qcChecklist) : null, ex.id);

  logAudit(req.user.username, 'Stage Updated', 'Production', `${ex.production_code}: ${stageName} -> ${status}`);
  res.json({ task: enrichTask(db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(ex.id)) });
});

export default router;
