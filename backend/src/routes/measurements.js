import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

const DEFAULT_TEMPLATES = [
  // MEN'S TEMPLATES
  {
    id: 'tpl_m_suit_jkt',
    code: 'TPL-M01',
    name: 'Formal Suit – Jacket',
    gender: 'Men',
    garment_type: 'Formal Suit – Jacket',
    instructions: 'Measure over a dress shirt. Keep tape snug but not tight around chest and waist.',
    fields: [
      { key: 'neck', label: 'Neck', required: true },
      { key: 'chest', label: 'Chest', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'back_width', label: 'Back Width', required: false },
      { key: 'sleeve_length', label: 'Sleeve Length', required: true },
      { key: 'bicep', label: 'Bicep', required: false },
      { key: 'wrist', label: 'Wrist', required: false },
      { key: 'jacket_length', label: 'Jacket Length', required: true },
    ],
  },
  {
    id: 'tpl_m_suit_trs',
    code: 'TPL-M02',
    name: 'Formal Suit – Trouser',
    gender: 'Men',
    garment_type: 'Formal Suit – Trouser',
    instructions: 'Measure waist at natural trouser line and outseam to shoe heel.',
    fields: [
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'crotch', label: 'Crotch', required: false },
      { key: 'thigh', label: 'Thigh', required: true },
      { key: 'knee', label: 'Knee', required: false },
      { key: 'inseam', label: 'Inseam', required: true },
      { key: 'outseam', label: 'Outseam', required: true },
      { key: 'bottom_opening', label: 'Bottom Opening', required: false },
    ],
  },
  {
    id: 'tpl_m_shirt',
    code: 'TPL-M03',
    name: 'Shirt',
    gender: 'Men',
    garment_type: 'Shirt',
    instructions: 'Leave one finger spacing for neck collar comfort.',
    fields: [
      { key: 'neck', label: 'Neck', required: true },
      { key: 'chest', label: 'Chest', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'sleeve_length', label: 'Sleeve Length', required: true },
      { key: 'bicep', label: 'Bicep', required: false },
      { key: 'cuff', label: 'Cuff', required: false },
      { key: 'shirt_length', label: 'Shirt Length', required: true },
    ],
  },
  {
    id: 'tpl_m_trouser',
    code: 'TPL-M04',
    name: 'Trouser',
    gender: 'Men',
    garment_type: 'Trouser',
    instructions: 'Record both front and back rise for tailored drape.',
    fields: [
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'front_rise', label: 'Front Rise', required: false },
      { key: 'back_rise', label: 'Back Rise', required: false },
      { key: 'thigh', label: 'Thigh', required: true },
      { key: 'knee', label: 'Knee', required: false },
      { key: 'inseam', label: 'Inseam', required: true },
      { key: 'outseam', label: 'Outseam', required: true },
      { key: 'bottom_opening', label: 'Bottom Opening', required: false },
    ],
  },
  {
    id: 'tpl_m_jacket',
    code: 'TPL-M05',
    name: 'Jacket',
    gender: 'Men',
    garment_type: 'Jacket',
    instructions: 'Ensure armhole allowance allows layering.',
    fields: [
      { key: 'chest', label: 'Chest', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'back_width', label: 'Back Width', required: false },
      { key: 'sleeve_length', label: 'Sleeve Length', required: true },
      { key: 'armhole', label: 'Armhole', required: false },
      { key: 'jacket_length', label: 'Jacket Length', required: true },
    ],
  },
  {
    id: 'tpl_m_waistcoat',
    code: 'TPL-M06',
    name: 'Waistcoat',
    gender: 'Men',
    garment_type: 'Waistcoat',
    instructions: 'Front length should cover trouser waistband slightly.',
    fields: [
      { key: 'chest', label: 'Chest', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'front_length', label: 'Front Length', required: true },
      { key: 'back_length', label: 'Back Length', required: true },
      { key: 'armhole', label: 'Armhole', required: false },
    ],
  },
  // WOMEN'S TEMPLATES
  {
    id: 'tpl_w_designer',
    code: 'TPL-W01',
    name: "Women's Designer Wear",
    gender: 'Women',
    garment_type: 'Designer Wear',
    instructions: 'Measure over intended foundation garment and heel height.',
    fields: [
      { key: 'bust', label: 'Bust', required: true },
      { key: 'underbust', label: 'Underbust', required: false },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'armhole', label: 'Armhole', required: false },
      { key: 'sleeve_length', label: 'Sleeve Length', required: false },
      { key: 'garment_length', label: 'Garment Length', required: true },
    ],
  },
  {
    id: 'tpl_w_blouse',
    code: 'TPL-W02',
    name: 'Blouse',
    gender: 'Women',
    garment_type: 'Blouse',
    instructions: 'Measure both front and back lengths from shoulder apex.',
    fields: [
      { key: 'bust', label: 'Bust', required: true },
      { key: 'underbust', label: 'Underbust', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'front_length', label: 'Front Length', required: true },
      { key: 'back_length', label: 'Back Length', required: true },
      { key: 'sleeve_length', label: 'Sleeve Length', required: false },
      { key: 'armhole', label: 'Armhole', required: false },
    ],
  },
  {
    id: 'tpl_w_skirt',
    code: 'TPL-W03',
    name: 'Skirt',
    gender: 'Women',
    garment_type: 'Skirt',
    instructions: 'Specify slit length and hem flare preference in notes.',
    fields: [
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'skirt_length', label: 'Skirt Length', required: true },
      { key: 'hem', label: 'Hem Circumference', required: false },
      { key: 'slit_length', label: 'Slit Length', required: false },
    ],
  },
  {
    id: 'tpl_w_trouser',
    code: 'TPL-W04',
    name: "Women's Trousers",
    gender: 'Women',
    garment_type: "Women's Trousers",
    instructions: 'Confirm high, mid, or low rise preference.',
    fields: [
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'front_rise', label: 'Front Rise', required: false },
      { key: 'back_rise', label: 'Back Rise', required: false },
      { key: 'thigh', label: 'Thigh', required: true },
      { key: 'knee', label: 'Knee', required: false },
      { key: 'inseam', label: 'Inseam', required: true },
      { key: 'outseam', label: 'Outseam', required: true },
      { key: 'bottom_opening', label: 'Bottom Opening', required: false },
    ],
  },
  {
    id: 'tpl_w_dress',
    code: 'TPL-W05',
    name: 'Dress',
    gender: 'Women',
    garment_type: 'Dress',
    instructions: 'Measure full dress length from shoulder seam to hem.',
    fields: [
      { key: 'bust', label: 'Bust', required: true },
      { key: 'underbust', label: 'Underbust', required: false },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'hip', label: 'Hip', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'armhole', label: 'Armhole', required: false },
      { key: 'sleeve_length', label: 'Sleeve Length', required: false },
      { key: 'dress_length', label: 'Dress Length', required: true },
    ],
  },
  {
    id: 'tpl_w_shirt',
    code: 'TPL-W06',
    name: "Women's Shirt",
    gender: 'Women',
    garment_type: "Women's Shirt",
    instructions: 'Confirm dart placement and collar style.',
    fields: [
      { key: 'neck', label: 'Neck', required: true },
      { key: 'bust', label: 'Bust', required: true },
      { key: 'waist', label: 'Waist', required: true },
      { key: 'shoulder', label: 'Shoulder', required: true },
      { key: 'sleeve_length', label: 'Sleeve Length', required: true },
      { key: 'cuff', label: 'Cuff', required: false },
      { key: 'shirt_length', label: 'Shirt Length', required: true },
    ],
  },
];

function ensureSeeds() {
  try {
    const tplCnt = db.prepare('SELECT COUNT(*) AS cnt FROM measurement_templates').get().cnt;
    if (tplCnt === 0) {
      const ins = db.prepare(`
        INSERT INTO measurement_templates (id, template_code, name, gender, garment_type, default_unit, instructions, fields_json, is_active)
        VALUES (?, ?, ?, ?, ?, 'inches', ?, ?, 1)
      `);
      for (const t of DEFAULT_TEMPLATES) {
        ins.run(t.id, t.code, t.name, t.gender, t.garment_type, t.instructions, JSON.stringify(t.fields));
      }
    }

    // Backfill codes & values_json on existing measurements
    const rows = db.prepare('SELECT * FROM measurements').all();
    rows.forEach((m, idx) => {
      if (!m.measurement_code) {
        db.prepare("UPDATE measurements SET measurement_code = ?, status = COALESCE(status, 'Active'), current_version = COALESCE(current_version, 1) WHERE id = ?")
          .run(`MEA-${String(1001 + idx)}`, m.id);
      }
      if (!m.values_json) {
        const vals = {
          chest: m.chest,
          bust: m.gender === 'Women' ? m.chest : undefined,
          waist: m.waist,
          hip: m.hip,
          shoulder: m.shoulder,
          sleeve_length: m.sleeve_length,
          neck: m.neck,
          inseam: m.inseam,
          outseam: m.outseam,
          garment_length: m.garment_length,
          jacket_length: m.garment_type?.includes('Suit') ? m.garment_length : undefined,
          dress_length: m.gender === 'Women' ? m.garment_length : undefined,
        };
        Object.keys(vals).forEach((k) => { if (vals[k] == null) delete vals[k]; });
        db.prepare('UPDATE measurements SET values_json = ? WHERE id = ?').run(JSON.stringify(vals), m.id);
      }
    });

    // Seed version history if empty
    const verCnt = db.prepare('SELECT COUNT(*) AS cnt FROM measurement_versions').get().cnt;
    if (verCnt === 0) {
      const insVer = db.prepare(`
        INSERT INTO measurement_versions (id, measurement_id, version_no, unit, values_json, change_reason, updated_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const m1 = db.prepare("SELECT * FROM measurements WHERE id = 'mea_1'").get();
      if (m1) {
        insVer.run('mver_1', m1.id, 1, 'inches', JSON.stringify({ neck: 15, chest: 39, waist: 33, shoulder: 18.2, sleeve_length: 24.5, jacket_length: 29 }), 'Initial fitting record', 'Kamal Perera', '2026-12-01 10:15:00');
        insVer.run('mver_2', m1.id, 2, 'inches', JSON.stringify({ neck: 15.5, chest: 40, waist: 34, shoulder: 18.5, sleeve_length: 25, jacket_length: 29.5 }), 'Adjusted chest & waist after winter fitting', 'Kamal Perera', '2026-12-26 14:30:00');
        db.prepare('UPDATE measurements SET current_version = 2 WHERE id = ?').run(m1.id);
      }
      const m2 = db.prepare("SELECT * FROM measurements WHERE id = 'mea_2'").get();
      if (m2) {
        insVer.run('mver_3', m2.id, 1, 'inches', m2.values_json || '{}', 'Initial evening dress measurement', 'Nadeesha Kumari', '2026-12-24 11:00:00');
      }
      const m3 = db.prepare("SELECT * FROM measurements WHERE id = 'mea_3'").get();
      if (m3) {
        insVer.run('mver_4', m3.id, 1, 'inches', m3.values_json || '{}', 'Initial trouser measurement', 'Kamal Perera', '2026-12-27 16:00:00');
      }
    }
  } catch (err) {
    console.warn('Measurement seed note:', err.message);
  }
}

ensureSeeds();

function parseMeasurement(row) {
  if (!row) return null;
  let values = {};
  try { values = JSON.parse(row.values_json || '{}'); } catch { values = {}; }
  return { ...row, values };
}

function parseTemplate(row) {
  if (!row) return null;
  let fields = [];
  try { fields = JSON.parse(row.fields_json || '[]'); } catch { fields = []; }
  return { ...row, fields };
}

// ---------------- DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const rows = db.prepare(`
    SELECT m.*, c.full_name AS customer_name, c.customer_code
    FROM measurements m
    JOIN customers c ON c.id = m.customer_id
    WHERE COALESCE(m.is_archived, 0) = 0
    ORDER BY m.updated_at DESC
  `).all().map(parseMeasurement);

  const summary = {
    totalProfiles: rows.length,
    mensProfiles: rows.filter((m) => m.gender === 'Men').length,
    womensProfiles: rows.filter((m) => m.gender === 'Women').length,
    newMeasurements: rows.filter((m) => m.status === 'Active').length,
    updatedProfiles: rows.filter((m) => (m.current_version || 1) > 1).length,
    pendingMeasurements: rows.filter((m) => m.status === 'Draft').length,
  };

  const catMap = {};
  for (const m of rows) {
    const k = m.garment_type || 'Other';
    catMap[k] = (catMap[k] || 0) + 1;
  }
  const byGarment = Object.entries(catMap).map(([garment, count]) => ({ garment, count }));

  const monthlyStats = [
    { month: 'Jul', count: 18 },
    { month: 'Aug', count: 26 },
    { month: 'Sep', count: 31 },
    { month: 'Oct', count: 38 },
    { month: 'Nov', count: 44 },
    { month: 'Dec', count: 48 + rows.length },
  ];

  const templatesCount = db.prepare('SELECT COUNT(*) AS cnt FROM measurement_templates WHERE is_active = 1').get().cnt;

  res.json({
    summary,
    byGarment,
    monthlyStats,
    templatesCount,
    recentProfiles: rows.slice(0, 6),
  });
});

// ---------------- TEMPLATES CRUD ----------------
router.get('/templates', (_req, res) => {
  const templates = db.prepare('SELECT * FROM measurement_templates ORDER BY gender ASC, template_code ASC').all().map(parseTemplate);
  res.json({ templates });
});

router.get('/templates/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM measurement_templates WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ message: 'Template not found.' });
  res.json({ template: parseTemplate(row) });
});

router.post('/templates', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.garmentType || !Array.isArray(b.fields) || b.fields.length === 0) {
    return res.status(400).json({ message: 'Template name, garment type, and at least one field are required.' });
  }
  const id = uid('tpl');
  const code = `TPL-${b.gender === 'Women' ? 'W' : 'M'}${Math.floor(10 + Math.random() * 89)}`;
  db.prepare(`
    INSERT INTO measurement_templates (id, template_code, name, gender, garment_type, default_unit, instructions, fields_json, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, code, b.name, b.gender || 'Men', b.garmentType, b.defaultUnit || 'inches', b.instructions || '', JSON.stringify(b.fields), b.isActive === false ? 0 : 1);
  logAudit(req.user.username, 'Created Template', 'Measurements', `${code} - ${b.name}`);
  res.status(201).json({ template: parseTemplate(db.prepare('SELECT * FROM measurement_templates WHERE id = ?').get(id)) });
});

router.put('/templates/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM measurement_templates WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Template not found.' });
  db.prepare(`
    UPDATE measurement_templates SET name=?, gender=?, garment_type=?, default_unit=?, instructions=?, fields_json=?, is_active=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.gender ?? ex.gender, b.garmentType ?? ex.garment_type,
    b.defaultUnit ?? ex.default_unit, b.instructions ?? ex.instructions,
    b.fields ? JSON.stringify(b.fields) : ex.fields_json,
    b.isActive === undefined ? ex.is_active : b.isActive ? 1 : 0,
    req.params.id
  );
  res.json({ template: parseTemplate(db.prepare('SELECT * FROM measurement_templates WHERE id = ?').get(req.params.id)) });
});

// ---------------- HISTORY & ARCHIVE ----------------
router.get('/history', (_req, res) => {
  const versions = db.prepare(`
    SELECT v.*, m.measurement_code, m.profile_name, m.garment_type, c.full_name AS customer_name
    FROM measurement_versions v
    JOIN measurements m ON m.id = v.measurement_id
    JOIN customers c ON c.id = m.customer_id
    ORDER BY v.created_at DESC
    LIMIT 100
  `).all().map((v) => ({ ...v, values: JSON.parse(v.values_json || '{}') }));
  res.json({ versions });
});

router.get('/archived', (_req, res) => {
  const measurements = db.prepare(`
    SELECT m.*, c.full_name AS customer_name, c.customer_code
    FROM measurements m JOIN customers c ON c.id = m.customer_id
    WHERE COALESCE(m.is_archived, 0) = 1
    ORDER BY m.archived_at DESC
  `).all().map(parseMeasurement);
  res.json({ measurements });
});

// ---------------- LIST ALL MEASUREMENTS ----------------
router.get('/', (req, res) => {
  const { search = '', gender = '', garmentType = '', status = '', customerId = '' } = req.query;
  let rows = db.prepare(`
    SELECT m.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone
    FROM measurements m JOIN customers c ON c.id = m.customer_id
    WHERE COALESCE(m.is_archived, 0) = 0
    ORDER BY m.updated_at DESC
  `).all().map(parseMeasurement);

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((m) => `${m.measurement_code || ''} ${m.profile_name} ${m.customer_name} ${m.customer_phone || ''} ${m.garment_type}`.toLowerCase().includes(q));
  }
  if (gender) rows = rows.filter((m) => m.gender === gender);
  if (garmentType) rows = rows.filter((m) => m.garment_type.toLowerCase().includes(garmentType.toLowerCase()));
  if (status) rows = rows.filter((m) => m.status === status);
  if (customerId) rows = rows.filter((m) => m.customer_id === customerId);

  res.json({ measurements: rows });
});

// ---------------- DETAILS WITH VERSION HISTORY ----------------
router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT m.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email
    FROM measurements m JOIN customers c ON c.id = m.customer_id
    WHERE m.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ message: 'Measurement profile not found.' });
  const versions = db.prepare('SELECT * FROM measurement_versions WHERE measurement_id = ? ORDER BY version_no DESC')
    .all(req.params.id)
    .map((v) => ({ ...v, values: JSON.parse(v.values_json || '{}') }));
  res.json({ measurement: parseMeasurement(row), versions });
});

// ---------------- CREATE PROFILE (+ V1) ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.profileName || !b.garmentType) {
    return res.status(400).json({ message: 'Customer, profile name, and garment type are required.' });
  }
  const vals = b.values || {};
  const id = uid('mea');
  const code = `MEA-${Math.floor(1100 + Math.random() * 8800)}`;
  const unit = b.unit || 'inches';
  const status = b.status || 'Active';

  db.prepare(`
    INSERT INTO measurements (
      id, measurement_code, customer_id, template_id, profile_name, gender, garment_type, unit,
      chest, waist, hip, shoulder, sleeve_length, neck, inseam, outseam, garment_length,
      values_json, fit_preference, posture_notes, special_requirements, recorded_by, notes,
      measured_date, status, current_version
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id, code, b.customerId, b.templateId || null, b.profileName, b.gender || 'Men', b.garmentType, unit,
    vals.chest ?? vals.bust ?? b.chest ?? null,
    vals.waist ?? b.waist ?? null,
    vals.hip ?? b.hip ?? null,
    vals.shoulder ?? b.shoulder ?? null,
    vals.sleeve_length ?? b.sleeveLength ?? null,
    vals.neck ?? b.neck ?? null,
    vals.inseam ?? b.inseam ?? null,
    vals.outseam ?? b.outseam ?? null,
    vals.garment_length ?? vals.jacket_length ?? vals.dress_length ?? vals.shirt_length ?? b.garmentLength ?? null,
    JSON.stringify(vals),
    b.fitPreference || 'Tailored Fit',
    b.postureNotes || '',
    b.specialRequirements || '',
    req.user.username,
    b.notes || '',
    b.measuredDate || new Date().toISOString().slice(0, 10),
    status
  );

  db.prepare(`
    INSERT INTO measurement_versions (id, measurement_id, version_no, unit, values_json, change_reason, updated_by)
    VALUES (?, ?, 1, ?, ?, 'Initial measurement recorded', ?)
  `).run(uid('mver'), id, unit, JSON.stringify(vals), req.user.username);

  logAudit(req.user.username, 'Created Measurement', 'Measurements', `${code} - ${b.profileName}`);
  res.status(201).json({ measurement: parseMeasurement(db.prepare('SELECT * FROM measurements WHERE id = ?').get(id)) });
});

// ---------------- UPDATE PROFILE (NON-DESTRUCTIVE NEW VERSION) ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Measurement not found.' });

  const vals = b.values || JSON.parse(ex.values_json || '{}');
  const nextVer = Number(ex.current_version || 1) + 1;
  const unit = b.unit || ex.unit || 'inches';

  db.prepare(`
    UPDATE measurements SET
      profile_name=?, gender=?, garment_type=?, unit=?,
      chest=?, waist=?, hip=?, shoulder=?, sleeve_length=?, neck=?, inseam=?, outseam=?, garment_length=?,
      values_json=?, fit_preference=?, posture_notes=?, special_requirements=?, notes=?, status=?,
      current_version=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.profileName ?? ex.profile_name, b.gender ?? ex.gender, b.garmentType ?? ex.garment_type, unit,
    vals.chest ?? vals.bust ?? ex.chest, vals.waist ?? ex.waist, vals.hip ?? ex.hip,
    vals.shoulder ?? ex.shoulder, vals.sleeve_length ?? ex.sleeve_length, vals.neck ?? ex.neck,
    vals.inseam ?? ex.inseam, vals.outseam ?? ex.outseam,
    vals.garment_length ?? vals.jacket_length ?? vals.dress_length ?? vals.shirt_length ?? ex.garment_length,
    JSON.stringify(vals), b.fitPreference ?? ex.fit_preference, b.postureNotes ?? ex.posture_notes,
    b.specialRequirements ?? ex.special_requirements, b.notes ?? ex.notes, b.status ?? ex.status,
    nextVer, req.params.id
  );

  db.prepare(`
    INSERT INTO measurement_versions (id, measurement_id, version_no, unit, values_json, change_reason, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid('mver'), ex.id, nextVer, unit, JSON.stringify(vals), b.changeReason || `Updated to Version ${nextVer}`, req.user.username);

  logAudit(req.user.username, 'Updated Measurement', 'Measurements', `${ex.measurement_code} -> V${nextVer}`);
  res.json({ measurement: parseMeasurement(db.prepare('SELECT * FROM measurements WHERE id = ?').get(ex.id)) });
});

// ---------------- DUPLICATE PROFILE ----------------
router.post('/:id/duplicate', (req, res) => {
  const ex = db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Measurement not found.' });
  const id = uid('mea');
  const code = `MEA-${Math.floor(1100 + Math.random() * 8800)}`;
  db.prepare(`
    INSERT INTO measurements (
      id, measurement_code, customer_id, template_id, profile_name, gender, garment_type, unit,
      chest, waist, hip, shoulder, sleeve_length, neck, inseam, outseam, garment_length,
      values_json, fit_preference, posture_notes, special_requirements, recorded_by, notes,
      measured_date, status, current_version
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'), 'Active', 1)
  `).run(
    id, code, ex.customer_id, ex.template_id, `${ex.profile_name} (Copy)`, ex.gender, ex.garment_type, ex.unit,
    ex.chest, ex.waist, ex.hip, ex.shoulder, ex.sleeve_length, ex.neck, ex.inseam, ex.outseam, ex.garment_length,
    ex.values_json, ex.fit_preference, ex.posture_notes, ex.special_requirements, req.user.username, ex.notes
  );
  db.prepare(`
    INSERT INTO measurement_versions (id, measurement_id, version_no, unit, values_json, change_reason, updated_by)
    VALUES (?, ?, 1, ?, ?, ?, ?)
  `).run(uid('mver'), id, ex.unit, ex.values_json, `Duplicated from ${ex.measurement_code}`, req.user.username);
  res.status(201).json({ measurement: parseMeasurement(db.prepare('SELECT * FROM measurements WHERE id = ?').get(id)) });
});

// ---------------- RESTORE VERSION ----------------
router.post('/:id/restore-version/:verId', (req, res) => {
  const ex = db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id);
  const ver = db.prepare('SELECT * FROM measurement_versions WHERE id = ? AND measurement_id = ?').get(req.params.verId, req.params.id);
  if (!ex || !ver) return res.status(404).json({ message: 'Measurement or version not found.' });
  const nextVer = Number(ex.current_version || 1) + 1;
  db.prepare("UPDATE measurements SET values_json = ?, unit = ?, current_version = ?, updated_at = datetime('now') WHERE id = ?")
    .run(ver.values_json, ver.unit, nextVer, ex.id);
  db.prepare(`
    INSERT INTO measurement_versions (id, measurement_id, version_no, unit, values_json, change_reason, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid('mver'), ex.id, nextVer, ver.unit, ver.values_json, `Restored values from V${ver.version_no}`, req.user.username);
  res.json({ ok: true });
});

// ---------------- ARCHIVE / RESTORE PROFILE ----------------
router.patch('/:id/archive', (req, res) => {
  const { reason = 'Archived profile' } = req.body || {};
  db.prepare("UPDATE measurements SET is_archived = 1, status = 'Archived', archived_at = datetime('now'), archived_by = ?, archive_reason = ? WHERE id = ?")
    .run(req.user.username, reason, req.params.id);
  res.json({ ok: true });
});

router.patch('/:id/restore', (_req, res) => {
  db.prepare("UPDATE measurements SET is_archived = 0, status = 'Active', archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = ?")
    .run(req.params.id);
  res.json({ ok: true });
});

export default router;
