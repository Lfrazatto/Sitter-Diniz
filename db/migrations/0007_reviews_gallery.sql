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
