import { asaasRequest, now } from "./_lib.js";

function refundState(payment) {
  const refunds = Array.isArray(payment?.refunds) ? payment.refunds : [];
  if (refunds.some((item) => String(item?.status || "").toUpperCase() === "DONE")) return { status: "refunded", receiptUrl: refunds.find((item) => item?.transactionReceiptUrl)?.transactionReceiptUrl || null };
  if (refunds.some((item) => ["PENDING", "AWAITING_CRITICAL_ACTION_AUTHORIZATION", "AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION"].includes(String(item?.status || "").toUpperCase()))) return { status: "refund_pending", receiptUrl: null };
  if (refunds.some((item) => String(item?.status || "").toUpperCase() === "CANCELLED")) return { status: "approved", receiptUrl: null };
  return { status: "refund_pending", receiptUrl: null };
}

async function saveRefundState(env, row, state, errorMessage = null) {
  const updatedAt = now();
  await env.DB.prepare(
    "UPDATE payment_transactions SET status = ?1, refund_status = ?2, refund_receipt_url = ?3, refund_error = ?4, refund_requested_at = COALESCE(refund_requested_at, ?5), refunded_at = CASE WHEN ?2 = 'refunded' THEN COALESCE(refunded_at, ?5) ELSE refunded_at END, updated_at = ?5 WHERE id = ?6",
  ).bind(state.status, state.status, state.receiptUrl, errorMessage, updatedAt, row.id).run();
  await env.DB.prepare("UPDATE bookings SET payment_status = ?1, updated_at = ?2 WHERE code = ?3").bind(state.status, updatedAt, row.booking_code).run();
  return state;
}

export async function refundPaidBooking(env, bookingCode, reason) {
  const booking = await env.DB.prepare("SELECT payment_status FROM bookings WHERE code = ?1 LIMIT 1").bind(bookingCode).first();
  const row = await env.DB.prepare(
    "SELECT * FROM payment_transactions WHERE booking_code = ?1 AND status IN ('approved', 'refund_pending', 'refunded') ORDER BY created_at DESC LIMIT 1",
  ).bind(bookingCode).first();
  if (!row) return booking?.payment_status === "paid"
    ? { status: "manual_required", message: "O pagamento foi marcado como aprovado sem uma cobrança do Asaas vinculada. Não é seguro cancelar automaticamente; confira o comprovante e faça o estorno manualmente." }
    : { status: "not_paid", message: "Nenhum pagamento aprovado foi encontrado; não há valor para estornar." };
  if (row.status === "refunded" || row.refund_status === "refunded") return { status: "refunded", message: "O pagamento já foi estornado anteriormente.", receiptUrl: row.refund_receipt_url || null };
  if (row.method === "BOLETO") return { status: "manual_required", message: "O Asaas exige dados bancários para estornar pagamentos via boleto. Conclua o estorno pelo painel do Asaas antes de cancelar este atendimento." };
  if (!row.provider_payment_id) return { status: "failed", message: "A cobrança não possui identificador do Asaas para estorno." };

  try {
    const payment = await asaasRequest(env, `/payments/${encodeURIComponent(row.provider_payment_id)}/refund`, {
      method: "POST",
      body: { description: String(reason || "Cancelamento do atendimento Diniz Sitter").slice(0, 500) },
    });
    const state = refundState(payment);
    await saveRefundState(env, row, state);
    return {
      ...state,
      message: state.status === "refunded"
        ? "Pagamento estornado com sucesso pelo Asaas."
        : "Estorno solicitado ao Asaas e aguardando conclusão.",
    };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "O Asaas recusou o estorno.";
    await saveRefundState(env, row, { status: "approved", receiptUrl: null }, message);
    return { status: "failed", message: `Não foi possível estornar agora: ${message}` };
  }
}
