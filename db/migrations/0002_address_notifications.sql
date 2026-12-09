-- Migração segura: colunas nullable preservam reservas antigas sem endereço.
ALTER TABLE bookings ADD COLUMN address_cep TEXT;
ALTER TABLE bookings ADD COLUMN address_state TEXT;
ALTER TABLE bookings ADD COLUMN address_city TEXT;
ALTER TABLE bookings ADD COLUMN address_neighborhood TEXT;
ALTER TABLE bookings ADD COLUMN address_street TEXT;
ALTER TABLE bookings ADD COLUMN address_number TEXT;
ALTER TABLE bookings ADD COLUMN address_complement TEXT;
ALTER TABLE bookings ADD COLUMN address_reference TEXT;

CREATE TABLE IF NOT EXISTS notification_events (
  id TEXT PRIMARY KEY, booking_code TEXT NOT NULL, event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT, sent_at TEXT, last_error TEXT, meta_message_id TEXT,
  recipient TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(booking_code, event_type)
);
CREATE INDEX IF NOT EXISTS idx_notification_events_status ON notification_events (status, updated_at);
CREATE INDEX IF NOT EXISTS idx_notification_events_booking ON notification_events (booking_code);
CREATE TABLE IF NOT EXISTS notification_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
