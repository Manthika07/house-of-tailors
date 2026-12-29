-- House of Tailors (Since 1977) - PostgreSQL Schema
-- Run on PostgreSQL 14+

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  initials TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Staff',
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  profile_name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('Men', 'Women')) NOT NULL,
  garment_type TEXT NOT NULL,
  chest NUMERIC(6,2),
  waist NUMERIC(6,2),
  hip NUMERIC(6,2),
  shoulder NUMERIC(6,2),
  sleeve_length NUMERIC(6,2),
  neck NUMERIC(6,2),
  inseam NUMERIC(6,2),
  outseam NUMERIC(6,2),
  garment_length NUMERIC(6,2),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS designs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  base_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  default_fabric TEXT,
  color TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'meters',
  quantity NUMERIC(12,2) NOT NULL DEFAULT 0,
  reorder_level NUMERIC(12,2) NOT NULL DEFAULT 10,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  supplier_name TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_no TEXT UNIQUE NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  assigned_tailor_id TEXT REFERENCES users(id),
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  priority TEXT CHECK (priority IN ('Normal', 'High', 'Urgent')) NOT NULL DEFAULT 'Normal',
  status TEXT CHECK (status IN ('Pending', 'In Production', 'Ready for Delivery', 'Completed', 'Alteration', 'Cancelled')) NOT NULL DEFAULT 'Pending',
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  advance_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  design_id TEXT REFERENCES designs(id),
  measurement_id TEXT REFERENCES measurements(id),
  garment_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  payment_type TEXT CHECK (payment_type IN ('Advance', 'Partial', 'Final')) NOT NULL DEFAULT 'Advance',
  method TEXT CHECK (method IN ('Cash', 'Card', 'Bank Transfer')) NOT NULL DEFAULT 'Cash',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS production_tasks (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  tailor_id TEXT REFERENCES users(id),
  stage TEXT CHECK (stage IN ('Cutting', 'Stitching', 'Finishing', 'Quality Check', 'Completed')) NOT NULL DEFAULT 'Cutting',
  deadline DATE,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alterations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  assigned_tailor_id TEXT REFERENCES users(id),
  requirements TEXT NOT NULL,
  charge NUMERIC(12,2) NOT NULL DEFAULT 0,
  deadline DATE,
  status TEXT CHECK (status IN ('Pending', 'In Progress', 'Completed')) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  delivery_type TEXT CHECK (delivery_type IN ('Pickup', 'Doorstep')) NOT NULL DEFAULT 'Pickup',
  address TEXT,
  scheduled_date DATE,
  status TEXT CHECK (status IN ('Scheduled', 'Out for Delivery', 'Delivered')) NOT NULL DEFAULT 'Scheduled',
  confirmed_at TIMESTAMPTZ
);
