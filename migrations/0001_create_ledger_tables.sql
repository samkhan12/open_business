CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL,
  reference TEXT NOT NULL,
  client_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders(reference);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL,
  reference TEXT NOT NULL,
  client_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON appointments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_reference ON appointments(reference);
CREATE INDEX IF NOT EXISTS idx_appointments_phone ON appointments(phone);

CREATE TABLE IF NOT EXISTS atelier_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
