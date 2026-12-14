-- Migração Asaas -> InfinitePay (Checkout Integrado).
-- provider passa a ser 'infinitepay' para novas cobranças; registros históricos
-- ('asaas', 'manual') permanecem intactos para consulta administrativa.
ALTER TABLE payment_transactions ADD COLUMN provider_slug TEXT;
ALTER TABLE payment_transactions ADD COLUMN provider_transaction_nsu TEXT;
ALTER TABLE payment_transactions ADD COLUMN capture_method TEXT;
ALTER TABLE payment_transactions ADD COLUMN confirmation_mode TEXT;
ALTER TABLE payment_transactions ADD COLUMN provider_events TEXT;

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order ON payment_transactions (external_reference);
