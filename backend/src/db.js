import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, '../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'house_of_tailors.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derived, storedKey);
}

// Create integrated relational schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    initials TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Staff',
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT,
    gender TEXT CHECK (gender IN ('Men', 'Women', 'Other')) DEFAULT 'Men',
    preferences TEXT,
    loyalty_points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS measurements (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    profile_name TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('Men', 'Women')) NOT NULL,
    garment_type TEXT NOT NULL,
    chest REAL,
    waist REAL,
    hip REAL,
    shoulder REAL,
    sleeve_length REAL,
    neck REAL,
    inseam REAL,
    outseam REAL,
    garment_length REAL,
    notes TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS designs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    base_price REAL NOT NULL DEFAULT 0,
    default_fabric TEXT,
    color TEXT,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS materials (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'meters',
    quantity REAL NOT NULL DEFAULT 0,
    reorder_level REAL NOT NULL DEFAULT 10,
    unit_cost REAL NOT NULL DEFAULT 0,
    supplier_name TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_no TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    assigned_tailor_id TEXT REFERENCES users(id),
    order_date TEXT NOT NULL DEFAULT (date('now')),
    due_date TEXT NOT NULL,
    priority TEXT CHECK (priority IN ('Normal', 'High', 'Urgent')) NOT NULL DEFAULT 'Normal',
    status TEXT CHECK (status IN ('Pending', 'In Production', 'Ready for Delivery', 'Completed', 'Alteration', 'Cancelled')) NOT NULL DEFAULT 'Pending',
    total_amount REAL NOT NULL DEFAULT 0,
    advance_paid REAL NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    design_id TEXT REFERENCES designs(id),
    measurement_id TEXT REFERENCES measurements(id),
    garment_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    payment_type TEXT CHECK (payment_type IN ('Advance', 'Partial', 'Final')) NOT NULL DEFAULT 'Advance',
    method TEXT CHECK (method IN ('Cash', 'Card', 'Bank Transfer')) NOT NULL DEFAULT 'Cash',
    paid_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS production_tasks (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    tailor_id TEXT REFERENCES users(id),
    stage TEXT CHECK (stage IN ('Cutting', 'Stitching', 'Finishing', 'Quality Check', 'Completed')) NOT NULL DEFAULT 'Cutting',
    deadline TEXT,
    notes TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alterations (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    assigned_tailor_id TEXT REFERENCES users(id),
    requirements TEXT NOT NULL,
    charge REAL NOT NULL DEFAULT 0,
    deadline TEXT,
    status TEXT CHECK (status IN ('Pending', 'In Progress', 'Completed')) NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delivery_type TEXT CHECK (delivery_type IN ('Pickup', 'Doorstep')) NOT NULL DEFAULT 'Pickup',
    address TEXT,
    scheduled_date TEXT,
    status TEXT CHECK (status IN ('Scheduled', 'Out for Delivery', 'Delivered')) NOT NULL DEFAULT 'Scheduled',
    confirmed_at TEXT
  );
`);

function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (id, username, email, full_name, first_name, initials, role, password_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(
    'usr_1',
    'admin',
    'admin@houseoftailors.com',
    'Sinethyaa K.',
    'Sinethyaa',
    'SK',
    'Admin',
    hashPassword('tailor1977')
  );
  insertUser.run(
    'usr_2',
    'tailor',
    'staff@houseoftailors.com',
    'Kamal Perera',
    'Kamal',
    'KP',
    'Master Tailor',
    hashPassword('bespoke1977')
  );

  const insertCustomer = db.prepare(`
    INSERT INTO customers (id, full_name, phone, email, address, gender, preferences, loyalty_points)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCustomer.run('cus_1', 'Nimal Perera', '+94 77 123 4567', 'nimal@example.com', 'Colombo 07', 'Men', 'Slim fit, Italian lapel', 120);
  insertCustomer.run('cus_2', 'Tharushi Silva', '+94 77 234 5678', 'tharushi@example.com', 'Colombo 03', 'Women', 'Silk lining preferred', 210);
  insertCustomer.run('cus_3', 'Ruwan Karunaratne', '+94 71 345 6789', 'ruwan@example.com', 'Kandy', 'Men', 'Classic pleat trousers', 85);
  insertCustomer.run('cus_4', 'Malsha Jayasinghe', '+94 76 456 7890', 'malsha@example.com', 'Galle', 'Women', 'Boat neck blouses', 150);

  const insertDesign = db.prepare(`
    INSERT INTO designs (id, name, category, base_price, default_fabric, color, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertDesign.run('des_1', 'Formal Suit (2-Piece)', 'Formal Suits', 45000, 'Super 120s Wool', 'Midnight Navy', 'Bespoke two-piece notch lapel suit');
  insertDesign.run('des_2', 'Designer Dress', 'Womens Designer Wear', 32000, 'Silk Crepe', 'Emerald', 'Tailored evening silhouette');
  insertDesign.run('des_3', 'Formal Trousers', 'Formal Trousers', 14500, 'Wool Blend', 'Charcoal', 'Clean tailored straight-cut trousers');
  insertDesign.run('des_4', 'Blouse (Custom)', 'Blouses', 9500, 'Raw Silk', 'Ivory', 'Custom fitted blouse with piping');
  insertDesign.run('des_5', 'Linen Shirt', 'Linen Shirts', 11500, 'Belgian Linen', 'Sandstone', 'Breathable tailored casual shirt');

  const insertMaterial = db.prepare(`
    INSERT INTO materials (id, name, category, unit, quantity, reorder_level, unit_cost, supplier_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertMaterial.run('mat_1', 'Midnight Navy Super 120s Wool', 'Fabric', 'meters', 48, 15, 6500, 'Lanka Looms Ltd');
  insertMaterial.run('mat_2', 'Ivory Raw Silk', 'Fabric', 'meters', 22, 10, 4200, 'Heritage Silks');
  insertMaterial.run('mat_3', 'Gold Horn Suit Buttons', 'Accessories', 'pcs', 340, 100, 120, 'Colombo Trims');
  insertMaterial.run('mat_4', 'Gutermann Navy Thread', 'Thread', 'spools', 18, 20, 450, 'Colombo Trims');

  const insertMeasurement = db.prepare(`
    INSERT INTO measurements (id, customer_id, profile_name, gender, garment_type, chest, waist, hip, shoulder, sleeve_length, neck, inseam, garment_length, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertMeasurement.run('mea_1', 'cus_1', 'Nimal - Formal Suit', 'Men', 'Suit', 40, 34, 39, 18.5, 25, 15.5, 31, 29.5, 'Slight right shoulder slope');
  insertMeasurement.run('mea_2', 'cus_2', 'Tharushi - Evening Dress', 'Women', 'Dress', 35, 28, 38, 15, 22, 13.5, null, 42, 'High waist dart');

  const insertOrder = db.prepare(`
    INSERT INTO orders (id, order_no, customer_id, assigned_tailor_id, order_date, due_date, priority, status, total_amount, advance_paid, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertOrder.run('ord_1', 'HOT-2026-1048', 'cus_1', 'usr_2', '2026-12-26', '2027-01-05', 'High', 'In Production', 45000, 20000, '2-piece formal navy suit');
  insertOrder.run('ord_2', 'HOT-2026-1047', 'cus_2', 'usr_2', '2026-12-24', '2027-01-02', 'Normal', 'Ready for Delivery', 32000, 32000, 'Designer dress ready for pickup');
  insertOrder.run('ord_3', 'HOT-2026-1046', 'cus_3', 'usr_2', '2026-12-27', '2027-01-06', 'Normal', 'In Production', 14500, 7000, 'Charcoal formal trousers');
  insertOrder.run('ord_4', 'HOT-2026-1045', 'cus_4', 'usr_2', '2026-12-20', '2026-12-29', 'Normal', 'Completed', 9500, 9500, 'Custom ivory blouse');

  const insertItem = db.prepare(`
    INSERT INTO order_items (id, order_id, design_id, measurement_id, garment_name, quantity, unit_price)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertItem.run('itm_1', 'ord_1', 'des_1', 'mea_1', 'Formal Suit (2-Piece)', 1, 45000);
  insertItem.run('itm_2', 'ord_2', 'des_2', 'mea_2', 'Designer Dress', 1, 32000);
  insertItem.run('itm_3', 'ord_3', 'des_3', null, 'Formal Trousers', 1, 14500);
  insertItem.run('itm_4', 'ord_4', 'des_4', null, 'Blouse (Custom)', 1, 9500);

  const insertPayment = db.prepare(`
    INSERT INTO payments (id, order_id, amount, payment_type, method)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertPayment.run('pay_1', 'ord_1', 20000, 'Advance', 'Card');
  insertPayment.run('pay_2', 'ord_2', 32000, 'Final', 'Cash');
  insertPayment.run('pay_3', 'ord_3', 7000, 'Advance', 'Bank Transfer');
  insertPayment.run('pay_4', 'ord_4', 9500, 'Final', 'Cash');
}

seedIfEmpty();

export default db;
