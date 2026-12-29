import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function logCustomerActivity(customerId, activityType, description, refNo = '', actor = 'System') {
  try {
    db.prepare(`
      INSERT INTO customer_activity_log (id, customer_id, activity_type, description, ref_no, actor)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uid('cact'), customerId, activityType, description, refNo || '', actor || 'System');
  } catch {
    // Non-blocking
  }
}

function enrichCustomer(c) {
  const ordStats = db.prepare(`
    SELECT
      COUNT(*) AS total_orders,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders,
      SUM(CASE WHEN status IN ('Pending','Confirmed','In Production','Quality Checking','Ready for Delivery') THEN 1 ELSE 0 END) AS active_orders,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_spent,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN advance_paid ELSE 0 END), 0) AS total_paid,
      MAX(order_date) AS last_order_date
    FROM orders
    WHERE customer_id = ?
  `).get(c.id);

  const outstanding = Math.max(0, Number(ordStats.total_spent || 0) - Number(ordStats.total_paid || 0));
  const derivedType =
    c.customer_type ||
    (ordStats.total_orders >= 3 ? 'VIP' : ordStats.total_orders >= 2 ? 'Returning' : 'New');

  return {
    ...c,
    total_orders: ordStats.total_orders || 0,
    completed_orders: ordStats.completed_orders || 0,
    active_orders: ordStats.active_orders || 0,
    total_spent: Number(ordStats.total_spent || 0),
    total_paid: Number(ordStats.total_paid || 0),
    outstanding_balance: outstanding,
    last_order_date: ordStats.last_order_date || null,
    customer_type: derivedType,
    payment_status: outstanding > 0 ? 'Outstanding' : 'Paid',
  };
}

// Seed richer CRM metadata + extra customers (including 1 archived customer) once
function ensureExtendedCustomerSeeds() {
  try {
    db.prepare("UPDATE customers SET first_name='Nimal', last_name='Perera', city='Colombo 07', district='Colombo', province='Western', customer_type='VIP', whatsapp='+94 77 123 4567', preferred_fabric='Super 120s Wool', preferred_colors='Midnight Navy, Charcoal', preferred_styles='Slim Fit, Italian Lapel', assigned_staff='Kamal Perera' WHERE id='cus_1' AND first_name IS NULL").run();
    db.prepare("UPDATE customers SET first_name='Tharushi', last_name='Silva', city='Colombo 03', district='Colombo', province='Western', customer_type='Returning', whatsapp='+94 77 234 5678', preferred_fabric='Silk Crepe', preferred_colors='Emerald, Champagne Gold', preferred_styles='Draped Eveningwear', assigned_staff='Nadeesha Kumari' WHERE id='cus_2' AND first_name IS NULL").run();
    db.prepare("UPDATE customers SET first_name='Ruwan', last_name='Karunaratne', city='Kandy', district='Kandy', province='Central', customer_type='Returning', whatsapp='+94 71 345 6789', preferred_fabric='Wool Blend, Linen', preferred_colors='Charcoal, Sky Blue', preferred_styles='Classic Pleat', assigned_staff='Kamal Perera' WHERE id='cus_3' AND first_name IS NULL").run();
    db.prepare("UPDATE customers SET first_name='Malsha', last_name='Jayasinghe', city='Galle', district='Galle', province='Southern', customer_type='Returning', whatsapp='+94 76 456 7890', preferred_fabric='Raw Silk', preferred_colors='Ivory, Crimson', preferred_styles='Boat Neck Blouse', assigned_staff='Nadeesha Kumari' WHERE id='cus_4' AND first_name IS NULL").run();

    const hasCus5 = db.prepare("SELECT id FROM customers WHERE id='cus_5'").get();
    if (!hasCus5) {
      db.prepare(`
        INSERT INTO customers (id, customer_code, first_name, last_name, full_name, phone, whatsapp, email, address, city, district, province, country, gender, customer_type, preferences, loyalty_points, status, source, assigned_staff)
        VALUES ('cus_5', 'CUS-1005', 'Ashan', 'Fernando', 'Ashan Fernando', '+94 77 889 1122', '+94 77 889 1122', 'ashan@example.com', '12 Horton Place', 'Colombo 07', 'Colombo', 'Western', 'Sri Lanka', 'Men', 'New', 'Prefers Italian linen shirts', 20, 'Active', 'Instagram', 'Kamal Perera')
      `).run();
      db.prepare(`
        INSERT INTO customers (id, customer_code, first_name, last_name, full_name, phone, email, address, city, district, province, country, gender, customer_type, status, is_archived, archived_at, archived_by, archive_reason)
        VALUES ('cus_6', 'CUS-0992', 'Devika', 'Rathnayake', 'Devika Rathnayake', '+94 71 555 0011', 'devika@example.com', '88 Negombo Rd', 'Negombo', 'Gampaha', 'Western', 'Sri Lanka', 'Women', 'Returning', 'Inactive', 1, datetime('now', '-12 days'), 'Sinethyaa K.', 'Customer relocated abroad')
      `).run();
    }

    const actCnt = db.prepare('SELECT COUNT(*) AS cnt FROM customer_activity_log').get().cnt;
    if (actCnt === 0) {
      logCustomerActivity('cus_1', 'Registration', 'Registered as VIP client at Colombo 07 Flagship', 'CUS-1001', 'Sinethyaa K.');
      logCustomerActivity('cus_1', 'Measurement', 'Recorded Formal Suit measurements (inches)', 'MEA-001', 'Kamal Perera');
      logCustomerActivity('cus_1', 'Order', 'Created order HOT-2026-1048 (Formal Suit 2-Piece)', 'HOT-2026-1048', 'Sinethyaa K.');
      logCustomerActivity('cus_1', 'Payment', 'Received LKR 20,000 advance payment (Card)', 'RCP-2026-0901', 'Dilani Fernando');
      logCustomerActivity('cus_2', 'Order', 'Created order HOT-2026-1047 (Designer Dress)', 'HOT-2026-1047', 'Sinethyaa K.');
      logCustomerActivity('cus_2', 'Payment', 'Settled LKR 32,000 in full (Cash)', 'RCP-2026-0902', 'Dilani Fernando');
      logCustomerActivity('cus_3', 'Order', 'Created order HOT-2026-1046 (Formal Trousers)', 'HOT-2026-1046', 'Sinethyaa K.');
      logCustomerActivity('cus_4', 'Delivery', 'Blouse custom order delivered to Galle Fort', 'DEL-2026-080', 'Kasun Silva');
      logCustomerActivity('cus_5', 'Registration', 'New customer registered via Instagram inquiry', 'CUS-1005', 'Sinethyaa K.');
    }

    db.prepare("UPDATE measurements SET is_default = 1 WHERE id IN ('mea_1', 'mea_2', 'mea_3') AND is_default = 0").run();
  } catch (err) {
    console.warn('Extended customer seed note:', err.message);
  }
}

ensureExtendedCustomerSeeds();

// ---------------- SCREEN 01: CUSTOMER DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const raw = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived, 0) = 0 ORDER BY created_at DESC').all();
  const customers = raw.map(enrichCustomer);

  const summary = {
    totalCustomers: customers.length,
    newCustomers: customers.filter((c) => c.customer_type === 'New' || c.total_orders <= 1).length,
    activeCustomers: customers.filter((c) => c.status === 'Active').length,
    returningCustomers: customers.filter((c) => c.total_orders >= 2).length,
    inactiveCustomers: customers.filter((c) => c.status === 'Inactive').length,
    outstandingCustomers: customers.filter((c) => c.outstanding_balance > 0).length,
  };

  // Gender distribution
  const genderMap = {};
  for (const c of customers) genderMap[c.gender || 'Other'] = (genderMap[c.gender || 'Other'] || 0) + 1;
  const byGender = Object.entries(genderMap).map(([label, count]) => ({
    label,
    count,
    color: label === 'Men' ? '#171717' : label === 'Women' ? '#C49A3A' : '#94A3B8',
  }));

  // Location distribution
  const locMap = {};
  for (const c of customers) {
    const loc = c.city || c.district || 'Colombo';
    locMap[loc] = (locMap[loc] || 0) + 1;
  }
  const byLocation = Object.entries(locMap).map(([location, count]) => ({ location, count }));

  const registrationTrends = [
    { month: 'Jul', count: 14 },
    { month: 'Aug', count: 19 },
    { month: 'Sep', count: 24 },
    { month: 'Oct', count: 29 },
    { month: 'Nov', count: 35 },
    { month: 'Dec', count: 38 + customers.length },
  ];

  const topCustomers = [...customers].sort((a, b) => b.total_spent - a.total_spent).slice(0, 5);

  const upcomingAppointments = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.phone AS customer_phone
    FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    WHERE a.status = 'Scheduled'
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
    LIMIT 5
  `).all();

  const upcomingCollections = db.prepare(`
    SELECT d.*, o.order_no, o.garment_type, c.full_name AS customer_name, c.id AS customer_id
    FROM deliveries d
    JOIN orders o ON o.id = d.order_id
    JOIN customers c ON c.id = o.customer_id
    WHERE d.status != 'Delivered'
    ORDER BY d.scheduled_date ASC
    LIMIT 5
  `).all();

  const recentActivities = db.prepare(`
    SELECT l.*, c.full_name AS customer_name, c.customer_code
    FROM customer_activity_log l
    JOIN customers c ON c.id = l.customer_id
    ORDER BY l.created_at DESC
    LIMIT 8
  `).all();

  res.json({
    summary,
    byGender,
    byLocation,
    registrationTrends,
    newVsReturning: {
      newCount: summary.newCustomers,
      returningCount: summary.returningCustomers,
    },
    topCustomers,
    recentCustomers: customers.slice(0, 5),
    pendingPayments: customers.filter((c) => c.outstanding_balance > 0),
    upcomingAppointments,
    upcomingCollections,
    recentActivities,
  });
});

// ---------------- ARCHIVED CUSTOMERS ----------------
router.get('/archived', (_req, res) => {
  const rows = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived, 0) = 1 ORDER BY archived_at DESC').all();
  res.json({ customers: rows.map(enrichCustomer) });
});

// ---------------- GLOBAL CRM SUB-MODULE LISTS ----------------
router.get('/history', (_req, res) => {
  const activities = db.prepare(`
    SELECT l.*, c.full_name AS customer_name, c.customer_code
    FROM customer_activity_log l
    JOIN customers c ON c.id = l.customer_id
    ORDER BY l.created_at DESC
    LIMIT 120
  `).all();
  res.json({ activities });
});

router.get('/measurements', (req, res) => {
  const { customerId } = req.query;
  const rows = customerId
    ? db.prepare(`
        SELECT m.*, c.full_name AS customer_name, c.customer_code
        FROM measurements m JOIN customers c ON c.id = m.customer_id
        WHERE m.customer_id = ? ORDER BY m.is_default DESC, m.updated_at DESC
      `).all(customerId)
    : db.prepare(`
        SELECT m.*, c.full_name AS customer_name, c.customer_code
        FROM measurements m JOIN customers c ON c.id = m.customer_id
        ORDER BY m.updated_at DESC
      `).all();
  res.json({ measurements: rows });
});

router.get('/orders', (req, res) => {
  const { customerId } = req.query;
  const rows = customerId
    ? db.prepare(`
        SELECT o.*, c.full_name AS customer_name, c.customer_code, e.full_name AS tailor_name
        FROM orders o JOIN customers c ON c.id = o.customer_id LEFT JOIN employees e ON e.id = o.assigned_tailor_id
        WHERE o.customer_id = ? ORDER BY o.created_at DESC
      `).all(customerId)
    : db.prepare(`
        SELECT o.*, c.full_name AS customer_name, c.customer_code, e.full_name AS tailor_name
        FROM orders o JOIN customers c ON c.id = o.customer_id LEFT JOIN employees e ON e.id = o.assigned_tailor_id
        WHERE COALESCE(o.is_archived, 0) = 0 ORDER BY o.created_at DESC
      `).all();
  res.json({ orders: rows });
});

router.get('/payments', (req, res) => {
  const { customerId } = req.query;
  const rows = customerId
    ? db.prepare(`
        SELECT p.*, c.full_name AS customer_name, c.customer_code, o.order_no
        FROM payments p LEFT JOIN customers c ON c.id = p.customer_id LEFT JOIN orders o ON o.id = p.order_id
        WHERE p.customer_id = ? ORDER BY p.paid_at DESC
      `).all(customerId)
    : db.prepare(`
        SELECT p.*, c.full_name AS customer_name, c.customer_code, o.order_no
        FROM payments p LEFT JOIN customers c ON c.id = p.customer_id LEFT JOIN orders o ON o.id = p.order_id
        ORDER BY p.paid_at DESC
      `).all();
  res.json({ payments: rows });
});

router.get('/alterations', (_req, res) => {
  const alterations = db.prepare(`
    SELECT a.*, o.order_no, o.customer_id, c.full_name AS customer_name, c.customer_code, e.full_name AS tailor_name
    FROM alterations a
    JOIN orders o ON o.id = a.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = a.assigned_tailor_id
    ORDER BY a.created_at DESC
  `).all();
  res.json({ alterations });
});

router.get('/appointments', (_req, res) => {
  const appointments = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone
    FROM appointments a JOIN customers c ON c.id = a.customer_id
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
  `).all();
  res.json({ appointments });
});

// ---------------- SCREEN 02 & 11: ALL CUSTOMERS / DIRECTORY ----------------
router.get('/', (req, res) => {
  const {
    search = '',
    gender = '',
    status = '',
    customerType = '',
    regFrom = '',
    regTo = '',
    city = '',
    orderActivity = '',
    paymentStatus = '',
  } = req.query;

  const raw = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived, 0) = 0 ORDER BY created_at DESC').all();
  let customers = raw.map(enrichCustomer);

  if (search) {
    const q = search.toLowerCase();
    customers = customers.filter((c) =>
      `${c.customer_code || ''} ${c.full_name || ''} ${c.phone || ''} ${c.email || ''}`.toLowerCase().includes(q)
    );
  }
  if (gender) customers = customers.filter((c) => c.gender === gender);
  if (status) customers = customers.filter((c) => c.status === status);
  if (customerType) customers = customers.filter((c) => c.customer_type === customerType);
  if (regFrom) customers = customers.filter((c) => String(c.created_at).slice(0, 10) >= regFrom);
  if (regTo) customers = customers.filter((c) => String(c.created_at).slice(0, 10) <= regTo);
  if (city) customers = customers.filter((c) => `${c.city || ''} ${c.district || ''} ${c.address || ''}`.toLowerCase().includes(city.toLowerCase()));
  if (orderActivity === 'has_orders') customers = customers.filter((c) => c.total_orders > 0);
  if (orderActivity === 'no_orders') customers = customers.filter((c) => c.total_orders === 0);
  if (paymentStatus) customers = customers.filter((c) => c.payment_status === paymentStatus);

  res.json({ customers });
});

// ---------------- SCREEN 04: FULL 360° CUSTOMER PROFILE ----------------
router.get('/:id', (req, res) => {
  const raw = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!raw) return res.status(404).json({ message: 'Customer not found.' });
  const customer = enrichCustomer(raw);

  const orders = db.prepare(`
    SELECT o.*, e.full_name AS tailor_name
    FROM orders o LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE o.customer_id = ? ORDER BY o.created_at DESC
  `).all(req.params.id);
  const measurements = db.prepare('SELECT * FROM measurements WHERE customer_id = ? ORDER BY is_default DESC, updated_at DESC').all(req.params.id);
  const payments = db.prepare(`
    SELECT p.*, o.order_no FROM payments p LEFT JOIN orders o ON o.id = p.order_id
    WHERE p.customer_id = ? ORDER BY p.paid_at DESC
  `).all(req.params.id);
  const alterations = db.prepare(`
    SELECT a.*, o.order_no, e.full_name AS tailor_name FROM alterations a
    JOIN orders o ON o.id = a.order_id LEFT JOIN employees e ON e.id = a.assigned_tailor_id
    WHERE o.customer_id = ? ORDER BY a.created_at DESC
  `).all(req.params.id);
  const appointments = db.prepare('SELECT * FROM appointments WHERE customer_id = ? ORDER BY appointment_date DESC').all(req.params.id);
  const deliveries = db.prepare(`
    SELECT d.*, o.order_no, o.garment_type FROM deliveries d
    JOIN orders o ON o.id = d.order_id
    WHERE o.customer_id = ? ORDER BY d.scheduled_date DESC
  `).all(req.params.id);
  const activities = db.prepare('SELECT * FROM customer_activity_log WHERE customer_id = ? ORDER BY created_at DESC').all(req.params.id);

  res.json({ customer, orders, measurements, payments, alterations, appointments, deliveries, activities });
});

// ---------------- SCREEN 03: REGISTER NEW CUSTOMER (DUPLICATE CHECK) ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  const fullName = (b.fullName || `${b.firstName || ''} ${b.lastName || ''}`).trim();
  if (!fullName || !b.phone) {
    return res.status(400).json({ message: 'Full name and primary mobile number are required.' });
  }

  // Duplicate detection on phone or email
  const dupPhone = db.prepare('SELECT id, full_name, customer_code FROM customers WHERE phone = ? AND COALESCE(is_archived,0) = 0').get(b.phone.trim());
  if (dupPhone) {
    return res.status(409).json({
      message: `Duplicate customer detected: ${dupPhone.full_name} (${dupPhone.customer_code}) already uses this phone number.`,
    });
  }
  if (b.email) {
    const dupEmail = db.prepare('SELECT id, full_name, customer_code FROM customers WHERE LOWER(email) = LOWER(?) AND COALESCE(is_archived,0) = 0').get(b.email.trim());
    if (dupEmail) {
      return res.status(409).json({
        message: `Duplicate customer detected: ${dupEmail.full_name} (${dupEmail.customer_code}) already uses this email.`,
      });
    }
  }

  const id = uid('cus');
  const code = `CUS-${Math.floor(1100 + Math.random() * 8800)}`;
  const [fName, ...rest] = fullName.split(' ');
  const firstName = b.firstName || fName;
  const lastName = b.lastName || rest.join(' ');
  const address = b.address || [b.addressLine1, b.addressLine2, b.city].filter(Boolean).join(', ');

  db.prepare(`
    INSERT INTO customers (
      id, customer_code, first_name, last_name, full_name, phone, secondary_phone, whatsapp,
      email, preferred_contact, address, address_line2, city, district, province, postal_code, country,
      gender, dob, customer_type, preferred_categories, preferred_styles, preferred_fabric,
      preferred_colors, preferred_unit, special_requirements, preferences, notes, source,
      assigned_staff, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, code, firstName, lastName, fullName, b.phone.trim(), b.secondaryPhone || null, b.whatsapp || null,
    b.email || null, b.preferredContact || 'Phone', address || null, b.addressLine2 || null,
    b.city || 'Colombo', b.district || 'Colombo', b.province || 'Western', b.postalCode || null, b.country || 'Sri Lanka',
    b.gender || 'Men', b.dob || null, b.customerType || 'New', b.preferredCategories || null,
    b.preferredStyles || null, b.preferredFabric || null, b.preferredColors || null,
    b.preferredUnit || 'inches', b.specialRequirements || null, b.preferences || b.preferredStyles || null,
    b.notes || null, b.source || 'Walk-in', b.assignedStaff || req.user.username, b.status || 'Active'
  );

  logCustomerActivity(id, 'Registration', `Customer profile created (${code})`, code, req.user.username);
  logAudit(req.user.username, 'Registered Customer', 'Customers', `${code} - ${fullName}`);

  res.status(201).json({ customer: enrichCustomer(db.prepare('SELECT * FROM customers WHERE id = ?').get(id)) });
});

// ---------------- UPDATE CUSTOMER ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Customer not found.' });

  const fullName = (b.fullName || `${b.firstName ?? ex.first_name ?? ''} ${b.lastName ?? ex.last_name ?? ''}`).trim() || ex.full_name;
  db.prepare(`
    UPDATE customers SET
      first_name=?, last_name=?, full_name=?, phone=?, secondary_phone=?, whatsapp=?,
      email=?, preferred_contact=?, address=?, address_line2=?, city=?, district=?, province=?,
      postal_code=?, country=?, gender=?, dob=?, customer_type=?, preferred_categories=?,
      preferred_styles=?, preferred_fabric=?, preferred_colors=?, preferred_unit=?,
      special_requirements=?, notes=?, source=?, assigned_staff=?, status=?
    WHERE id=?
  `).run(
    b.firstName ?? ex.first_name, b.lastName ?? ex.last_name, fullName,
    b.phone ?? ex.phone, b.secondaryPhone ?? ex.secondary_phone, b.whatsapp ?? ex.whatsapp,
    b.email ?? ex.email, b.preferredContact ?? ex.preferred_contact,
    b.address ?? ex.address, b.addressLine2 ?? ex.address_line2,
    b.city ?? ex.city, b.district ?? ex.district, b.province ?? ex.province,
    b.postalCode ?? ex.postal_code, b.country ?? ex.country,
    b.gender ?? ex.gender, b.dob ?? ex.dob, b.customerType ?? ex.customer_type,
    b.preferredCategories ?? ex.preferred_categories, b.preferredStyles ?? ex.preferred_styles,
    b.preferredFabric ?? ex.preferred_fabric, b.preferredColors ?? ex.preferred_colors,
    b.preferredUnit ?? ex.preferred_unit, b.specialRequirements ?? ex.special_requirements,
    b.notes ?? ex.notes, b.source ?? ex.source, b.assignedStaff ?? ex.assigned_staff,
    b.status ?? ex.status, req.params.id
  );

  logCustomerActivity(req.params.id, 'Profile Update', 'Customer profile information updated', ex.customer_code, req.user.username);
  logAudit(req.user.username, 'Updated Customer', 'Customers', fullName);
  res.json({ customer: enrichCustomer(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id)) });
});

// ---------------- ADD CUSTOMER NOTE ----------------
router.post('/:id/notes', (req, res) => {
  const { note } = req.body || {};
  if (!note || !note.trim()) return res.status(400).json({ message: 'Note text is required.' });
  const ex = db.prepare('SELECT id, customer_code FROM customers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Customer not found.' });
  logCustomerActivity(req.params.id, 'Staff Note', note.trim(), ex.customer_code, req.user.username);
  res.status(201).json({ ok: true });
});

// ---------------- SET DEFAULT MEASUREMENT ----------------
router.patch('/measurements/:id/default', (req, res) => {
  const m = db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ message: 'Measurement not found.' });
  db.prepare('UPDATE measurements SET is_default = 0 WHERE customer_id = ?').run(m.customer_id);
  db.prepare('UPDATE measurements SET is_default = 1 WHERE id = ?').run(m.id);
  logCustomerActivity(m.customer_id, 'Measurement', `Set "${m.profile_name}" as default profile`, m.id, req.user.username);
  res.json({ ok: true });
});

// ---------------- ARCHIVE & RESTORE (PRESERVES ALL HISTORY) ----------------
router.patch('/:id/archive', (req, res) => {
  const { reason = 'Archived per CRM retention policy' } = req.body || {};
  const ex = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Customer not found.' });
  db.prepare(`
    UPDATE customers SET is_archived = 1, status = 'Inactive', archived_at = datetime('now'), archived_by = ?, archive_reason = ?
    WHERE id = ?
  `).run(req.user.username, reason, ex.id);
  logCustomerActivity(ex.id, 'Archived', `Customer archived: ${reason}`, ex.customer_code, req.user.username);
  logAudit(req.user.username, 'Archived Customer', 'Customers', `${ex.customer_code} - ${ex.full_name}`);
  res.json({ ok: true });
});

router.patch('/:id/restore', (req, res) => {
  const ex = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Customer not found.' });
  db.prepare(`
    UPDATE customers SET is_archived = 0, status = 'Active', archived_at = NULL, archived_by = NULL, archive_reason = NULL
    WHERE id = ?
  `).run(ex.id);
  logCustomerActivity(ex.id, 'Restored', 'Customer profile restored from archive', ex.customer_code, req.user.username);
  logAudit(req.user.username, 'Restored Customer', 'Customers', `${ex.customer_code} - ${ex.full_name}`);
  res.json({ ok: true });
});

export default router;
