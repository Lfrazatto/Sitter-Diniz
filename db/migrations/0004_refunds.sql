-- Reembolsos automáticos para Pix e cartão via Asaas.
ALTER TABLE payment_transactions ADD COLUMN refund_status TEXT;
ALTER TABLE payment_transactions ADD COLUMN refund_receipt_url TEXT;
ALTER TABLE payment_transactions ADD COLUMN refund_error TEXT;
ALTER TABLE payment_transactions ADD COLUMN refund_requested_at TEXT;
ALTER TABLE payment_transactions ADD COLUMN refunded_at TEXT;
