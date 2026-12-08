import { AsaasError, asaasAuthKey, asaasConfig, asaasRequest, json, sha256Hex } from "./_lib.js";

// Endpoint temporário de verificação. Só responde com um token de uso único
// registrado no D1; é removido logo após a validação da integração.
async function probe(headers) {
  const response = await fetch("https://api.asaas.com/v3/myAccount", { method: "GET", headers });
  const text = await response.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = {};
  }
  return { status: response.status, code: data?.errors?.[0]?.code || null, description: data?.errors?.[0]?.description || null };
}

async function flowProbe(env) {
  const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const result = {};
  let customerId = null;
  let paymentId = null;
  try {
    let customer;
    try {
      customer = await asaasRequest(env, "/customers", { method: "POST", body: { name: "Teste Integracao Diniz Sitter", mobilePhone: "11987654321", externalReference: "diniz-diag-temp" } });
      result.customer = "criado com celular";
    } catch (phoneCause) {
      result.customerPhoneError = phoneCause instanceof AsaasError ? phoneCause.code : "erro";
      customer = await asaasRequest(env, "/customers", { method: "POST", body: { name: "Teste Integracao Diniz Sitter", externalReference: "diniz-diag-temp" } });
      result.customer = "criado sem celular";
    }
    customerId = customer.id;
    const payment = await asaasRequest(env, "/payments", { method: "POST", body: { customer: customerId, billingType: "PIX", value: 1, dueDate: today, description: "Teste temporario de integracao", externalReference: `diniz-diag-${Date.now()}` } });
    paymentId = payment.id;
    result.payment = { id: payment.id, status: payment.status, value: payment.value, billingType: payment.billingType, invoiceUrl: Boolean(payment.invoiceUrl) };
    const pix = await asaasRequest(env, `/payments/${encodeURIComponent(paymentId)}/pixQrCode`, { method: "GET" });
    result.pixQrCode = { hasImage: Boolean(pix?.encodedImage), imageBytesApprox: pix?.encodedImage ? Math.round((pix.encodedImage.length * 3) / 4) : 0, hasPayload: Boolean(pix?.payload), payloadStartsWith: pix?.payload ? pix.payload.slice(0, 4) : null, expirationDate: pix?.expirationDate || null };
  } catch (cause) {
    result.error = cause instanceof AsaasError ? { status: cause.status, code: cause.code, description: cause.description } : String(cause);
  } finally {
    if (paymentId) {
      try {
        await asaasRequest(env, `/payments/${encodeURIComponent(paymentId)}`, { method: "DELETE" });
        result.cleanupPayment = "removida";
      } catch (cause) {
        result.cleanupPayment = `falhou: ${cause instanceof AsaasError ? cause.code : "erro"}`;
      }
    }
    if (customerId) {
      try {
        await asaasRequest(env, `/customers/${encodeURIComponent(customerId)}`, { method: "DELETE" });
        result.cleanupCustomer = "removido";
      } catch (cause) {
        result.cleanupCustomer = `falhou: ${cause instanceof AsaasError ? cause.code : "erro"}`;
      }
    }
  }
  return result;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const token = String(url.searchParams.get("t") || "").trim();
  if (!token || !env.DB) return new Response("Not found", { status: 404 });
  const row = await env.DB.prepare("SELECT token_hash, expires_at FROM asaas_diag_tokens WHERE token_hash = ?1").bind(await sha256Hex(token)).first();
  if (!row || Date.parse(row.expires_at) < Date.now()) return new Response("Not found", { status: 404 });
  const config = asaasConfig(env);
  const key = asaasAuthKey(env);
  const flow = url.searchParams.get("flow") === "1" ? await flowProbe(env) : null;
  const legacy = await probe({ accept: "application/json", "content-type": "application/json", access_token: key });
  const legacyNoContentType = await probe({ accept: "application/json", access_token: key });
  try {
    const started = Date.now();
    const account = await asaasRequest(env, "/myAccount", { method: "GET" });
    return json({
      ok: true,
      httpStatus: 200,
      latencyMs: Date.now() - started,
      environment: config.environment,
      baseUrl: config.baseUrl,
      userAgent: config.userAgent,
      key: config.key,
      account: { name: account.name || account.company || null, email: account.email || null, walletId: account.walletId || null },
      legacyRequest: legacy,
      legacyWithoutContentType: legacyNoContentType,
      flow,
    });
  } catch (cause) {
    if (cause instanceof AsaasError) return json({ ok: false, environment: config.environment, baseUrl: config.baseUrl, key: config.key, status: cause.status, code: cause.code, asaasMessage: cause.description, diagnosis: cause.diagnosis, legacyRequest: legacy, legacyWithoutContentType: legacyNoContentType, flow });
    return json({ ok: false, environment: config.environment, baseUrl: config.baseUrl, error: String(cause) });
  }
}
