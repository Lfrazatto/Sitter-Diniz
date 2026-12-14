-- Rate limit de login/consultas e índices para as consultas mais usadas.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON bookings (appointment_date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings (created_at);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_booking ON payment_transactions (booking_code);
CREATE INDEX IF NOT EXISTS idx_notification_events_status ON notification_events (status, attempts);
