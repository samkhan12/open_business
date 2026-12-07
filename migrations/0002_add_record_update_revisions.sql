ALTER TABLE orders ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
ALTER TABLE appointments ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';

UPDATE orders SET updated_at = created_at WHERE updated_at = '';
UPDATE appointments SET updated_at = created_at WHERE updated_at = '';

CREATE INDEX IF NOT EXISTS idx_orders_updated_at ON orders(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_updated_at ON appointments(updated_at DESC);
