import { error, json, now, readJson } from "../_lib.js";
import { applyPaymentOutcome, checkPayment, ensurePaymentSchema, infinitepayConfig, mapInfinitePayEvent } from "../_infinitepay.js";

/**
 * Webhook da InfinitePay.
 *
 * A documentação oficial informa que o aviso NÃO tem assinatura: a única forma
 * confiável de saber se o pagamento existe é consultar /payment_check.
 * Por isso nenhum aviso confirma reserva sem essa validação.
 *
 * Respostas: 200 quando processado (ou ignorado com segurança),
 * 400 quando falhou e a InfinitePay deve tentar novamente.
 */
export async function onRequestPost({ request, env, ctx }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);

  const body = await readJson(request);
  if (!body || typeof body !== "object") return error("Corpo inválido.");

  const orderNsu = String(body.order_nsu || "").trim();
  const slug = String(body.invoice_slug || body.slug || "").trim();
  const transactionNsu = String(body.transaction_nsu || "").trim();
  const eventName = String(body.event || body.event_type || body.type || "paid").toLowerCase();
  if (!orderNsu || !slug || !transactionNsu) return error("Notificação sem order_nsu, invoice_slug ou transaction_nsu.", 400);

  const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE external_reference = ?1 LIMIT 1").bind(orderNsu).first();
  if (!row) {
    console.log(`[infinitepay] webhook ignorado: order_nsu ${orderNsu} sem cobrança registrada`);
    return json({ received: true, ignored: true });
  }

  const eventId = `${slug}:${transactionNsu}:${eventName}`;
  // Só é duplicata quando o mesmo evento já produziu um status definitivo.
  if (row.last_event_id === eventId && ["approved", "refused"].includes(row.status)) return json({ received: true, duplicate: true });

  const config = infinitepayConfig(env);
  if (!config.configured) return error("Integração não configurada.", 503);

  let check;
  try {
    check = await checkPayment(env, { orderNsu, transactionNsu, slug });
  } catch (cause) {
    // Devolve 400 para a InfinitePay reenviar o aviso mais tarde.
    console.log(`[infinitepay] webhook sem confirmação: ${cause instanceof Error ? cause.message : "erro"}`);
    return error("Não foi possível confirmar o pagamento agora.", 400);
  }

  if (check.paid) {
    await applyPaymentOutcome(env, ctx, row, {
      status: "approved",
      source: "webhook",
      event: eventName,
      eventId,
      slug,
      transactionNsu,
      captureMethod: check.captureMethod || body.capture_method || null,
      installments: check.installments || body.installments,
      amountCents: check.amount ?? body.amount,
      paidAmount: check.paidAmount ?? body.paid_amount,
    });
    return json({ received: true, status: "approved" });
  }

  // O status real não é "pago". Avisos de estorno/cancelamento não são confiáveis sem
  // conferência humana, porque a API não expõe o estado do estorno.
  const status = mapInfinitePayEvent(eventName);
  if (status === "refunded" || status === "cancelled") {
    await env.DB.prepare(
      "UPDATE payment_transactions SET status = 'review', refund_status = 'refund_pending', refund_requested_at = COALESCE(refund_requested_at, ?1), last_event_id = ?2, updated_at = ?1 WHERE id = ?3",
    )
      .bind(now(), eventId, row.id)
      .run();
    return json({ received: true, status: "review", note: "Aviso de estorno/cancelamento registrado para conferência no painel." });
  }
  if (status === "refused") {
    await applyPaymentOutcome(env, ctx, row, { status: "refused", source: "webhook", event: eventName, eventId, slug, transactionNsu });
    return json({ received: true, status: "refused" });
  }

  await env.DB.prepare("UPDATE payment_transactions SET provider_slug = ?1, provider_transaction_nsu = ?2, updated_at = ?3 WHERE id = ?4")
    .bind(slug, transactionNsu, now(), row.id)
    .run();
  return json({ received: true, status: row.status });
}
