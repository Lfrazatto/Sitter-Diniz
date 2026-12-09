-- Substitui o canal futuro por e-mail sem apagar o histórico anterior.
ALTER TABLE notification_events ADD COLUMN channel TEXT;
ALTER TABLE notification_events ADD COLUMN provider_message_id TEXT;
ALTER TABLE notification_events ADD COLUMN subject TEXT;
UPDATE notification_events SET channel = 'whatsapp' WHERE channel IS NULL;

CREATE TABLE IF NOT EXISTS email_webhook_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
