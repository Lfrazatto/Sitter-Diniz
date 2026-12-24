CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  pet_type TEXT NOT NULL,
  services_json TEXT NOT NULL,
  service_label TEXT NOT NULL,
  appointment_date TEXT NOT NULL,
  appointment_time TEXT NOT NULL,
  appointment_times_json TEXT,
  total_cents INTEGER NOT NULL,
  payment_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  cancellation_token_hash TEXT NOT NULL,
  hold_token_hash TEXT,
  hold_expires_at TEXT,
  paid_at TEXT,
  cancellation_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  cancelled_at TEXT,
  address_cep TEXT,
  address_state TEXT,
  address_city TEXT,
  address_neighborhood TEXT,
  address_street TEXT,
  address_number TEXT,
  address_complement TEXT,
  address_reference TEXT,
  pricing_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_bookings_appointment ON bookings (appointment_date, appointment_time);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings (phone);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);
CREATE INDEX IF NOT EXISTS idx_bookings_hold ON bookings (hold_token_hash);

CREATE TABLE IF NOT EXISTS private_settings (
  key TEXT PRIMARY KEY,
  encrypted_value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  booking_code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  booking_code TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'infinitepay',
  provider_payment_id TEXT,
  provider_customer_id TEXT,
  method TEXT NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  invoice_url TEXT,
  pix_payload TEXT,
  pix_image TEXT,
  pix_expiration TEXT,
  bank_slip_url TEXT,
  bank_slip_line TEXT,
  external_reference TEXT NOT NULL,
  last_event_id TEXT,
  provider_slug TEXT,
  provider_transaction_nsu TEXT,
  capture_method TEXT,
  confirmation_mode TEXT,
  provider_events TEXT,
  refund_status TEXT,
  refund_receipt_url TEXT,
  refund_error TEXT,
  refund_requested_at TEXT,
  refunded_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(provider, provider_payment_id),
  UNIQUE(external_reference)
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_booking ON payment_transactions (booking_code);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions (status);


CREATE TABLE IF NOT EXISTS notification_events (
  id TEXT PRIMARY KEY,
  booking_code TEXT NOT NULL,
  event_type TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email',
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  sent_at TEXT,
  last_error TEXT,
  meta_message_id TEXT,
  provider_message_id TEXT,
  subject TEXT,
  recipient TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(booking_code, event_type)
);

CREATE INDEX IF NOT EXISTS idx_notification_events_status ON notification_events (status, updated_at);
CREATE INDEX IF NOT EXISTS idx_notification_events_booking ON notification_events (booking_code);

CREATE TABLE IF NOT EXISTS notification_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_webhook_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);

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
-- Avaliações e galeria (idempotente; o runtime também garante as tabelas).
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  booking_code TEXT,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  service TEXT,
  rating INTEGER NOT NULL,
  message TEXT NOT NULL,
  photo_key TEXT,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  consent_display INTEGER NOT NULL DEFAULT 0,
  consent_contact INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'site',
  moderation_note TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  moderated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status, created_at);

CREATE TABLE IF NOT EXISTS gallery (
  id TEXT PRIMARY KEY,
  title TEXT,
  caption TEXT,
  image_url TEXT NOT NULL,
  image_key TEXT,
  alt TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_gallery_active ON gallery(active, sort_order);

CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
