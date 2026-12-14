import { ensurePaymentSchema } from "../_infinitepay.js";
import { now } from "../_lib.js";

/**
 * Retorno do InfiniteTap (deeplink result_url).
 *
 * O app da InfinitePay devolve order_id, nsu, aut, card_brand e, em caso de falha,
 * warning. Não existe assinatura nesse retorno, então ele NUNCA marca a reserva
 * como paga: apenas registra a venda como "aguardando confirmação" no painel.
 */
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const orderId = String(url.searchParams.get("order_id") || url.searchParams.get("order") || "").trim();
  const nsu = String(url.searchParams.get("nsu") || "").trim();
  const authorization = String(url.searchParams.get("aut") || "").trim();
  const brand = String(url.searchParams.get("card_brand") || "").trim();
  const warning = String(url.searchParams.get("warning") || "").trim();

  let outcome = "Não foi possível identificar a venda.";
  if (env.DB && orderId) {
    await ensurePaymentSchema(env);
    const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE external_reference = ?1 AND provider = 'infinitetap' LIMIT 1").bind(orderId).first();
    if (!row) {
      outcome = "Esta venda não pertence a nenhum agendamento registrado.";
    } else {
      const failed = Boolean(warning);
      const updatedAt = now();
      const entry = { at: updatedAt, event: "tap_result", status: failed ? "refused" : "pending", source: "infinitetap", nsu, authorization, brand, warning: warning || null };
      let events = [];
      try {
        const parsed = JSON.parse(row.provider_events || "[]");
        if (Array.isArray(parsed)) events = parsed;
      } catch {
        events = [];
      }
      events.push(entry);
      await env.DB.prepare(
        `UPDATE payment_transactions
            SET status = ?1, provider_transaction_nsu = COALESCE(?2, provider_transaction_nsu),
                capture_method = 'INFINITE_TAP', provider_events = ?3, updated_at = ?4
          WHERE id = ?5`,
      )
        .bind(failed ? "refused" : "pending", nsu || null, JSON.stringify(events.slice(-20)), updatedAt, row.id)
        .run();
      outcome = failed
        ? `A venda não foi aprovada${warning ? ` (${warning})` : ""}. Tente novamente.`
        : `Venda registrada no agendamento ${row.booking_code}. A Mariana vai conferir o comprovante antes de confirmar a reserva.`;
    }
  }

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>InfiniteTap · Diniz Sitter</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf1ee;font-family:Arial,Helvetica,sans-serif;color:#392b2d;padding:24px}main{max-width:460px;background:#fff;border:1px solid #ead8d4;border-radius:18px;padding:28px}h1{font-size:20px;color:#7b334b;margin:0 0 12px}p{font-size:15px;line-height:1.5;margin:0 0 14px}small{color:#866f70;font-size:12px;word-break:break-all}</style></head><body><main><h1>InfiniteTap</h1><p>${outcome.replace(/[<>&]/g, "")}</p>${nsu ? `<p><b>NSU:</b> ${nsu.replace(/[<>&]/g, "")}</p>` : ""}${warning ? `<p><b>Aviso:</b> ${warning.replace(/[<>&]/g, "")}</p>` : ""}<small>Esta página não confirma pagamentos. A confirmação é feita no painel da Diniz Sitter.</small></main></body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
