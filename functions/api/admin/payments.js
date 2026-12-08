import { AsaasError, asaasConfig, asaasRequest, error, explainAsaasError, isAdmin, json, now } from "../_lib.js";

function baseReport(config) {
  return {
    environment: config.environment,
    environmentDeclared: config.environmentDeclared,
    baseUrl: config.baseUrl,
    userAgent: config.userAgent,
    webhookConfigured: config.webhookConfigured,
    key: config.key,
    testedAt: now(),
  };
}

function buildChecks(config, { account = null, failure = null } = {}) {
  const checks = [];
  checks.push({
    id: "key_present",
    label: "Chave carregada da variável protegida do backend",
    ok: config.key.present && config.key.length > 0,
    detail: config.key.present ? `ASAAS_API_KEY encontrada (${config.key.length} caracteres).` : "ASAAS_API_KEY não está definida neste ambiente.",
  });
  const formatOk = Boolean(config.key.length) && config.key.startsWithDollar && !config.key.hasInternalWhitespace && !config.key.hasBearerPrefix;
  checks.push({
    id: "key_format",
    label: "Formato da chave (o $ inicial preservado, sem espaços nem Bearer)",
    ok: formatOk,
    detail: formatOk
      ? `Formato esperado. Prefixo identificado: ${config.key.prefix === "production" ? "Produção ($aact_prod_)" : config.key.prefix === "sandbox" ? "Sandbox ($aact_hmlg_)" : "não reconhecido"}.`
      : config.key.notes.map((note) => note.message).join(" ") || "Não foi possível validar o formato.",
  });
  checks.push({
    id: "environment_url",
    label: "URL da API de Produção (https://api.asaas.com/v3)",
    ok: config.environment === "production" && config.baseUrl === "https://api.asaas.com/v3",
    detail: `Ambiente configurado: ${config.environment}. URL usada: ${config.baseUrl}.`,
  });
  checks.push({
    id: "environment_match",
    label: "Ambiente da chave igual ao ambiente da URL",
    ok: !config.environmentMismatch,
    detail: config.environmentMismatch
      ? `A chave tem prefixo de ${config.key.prefix === "sandbox" ? "Sandbox" : "Produção"}, mas o backend está configurado para ${config.environment}.`
      : "Prefixo da chave compatível com o ambiente configurado.",
  });
  checks.push({
    id: "backend_only",
    label: "Requisição feita exclusivamente pelo backend",
    ok: true,
    detail: "A chave existe apenas no runtime do Cloudflare Pages (Pages Functions). Nenhuma chamada autenticada é feita pelo navegador.",
  });
  checks.push({
    id: "authentication",
    label: "GET /v3/myAccount respondendo HTTP 200",
    ok: Boolean(account),
    detail: account ? `HTTP 200 · conta ${account.name || account.email || "identificada"} validada em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` : failure ? `${failure.title}: ${failure.message}` : "Ainda não validado.",
  });
  checks.push({
    id: "webhook",
    label: "Webhook de confirmação configurado",
    ok: config.webhookConfigured,
    detail: config.webhookConfigured ? "ASAAS_WEBHOOK_TOKEN definido; o webhook confirma a reserva automaticamente." : "Sem ASAAS_WEBHOOK_TOKEN a confirmação depende da reconciliação por consulta ao Asaas.",
  });
  return checks;
}

async function runDiagnostics(env) {
  const config = asaasConfig(env);
  const base = baseReport(config);

  if (!config.configured) {
    const diagnosis = explainAsaasError({ source: "config", code: "access_token_not_found" });
    return json({ ok: false, status: "missing_credentials", ...base, httpStatus: null, code: "access_token_not_found", asaasMessage: null, diagnosis, checks: buildChecks(config, { failure: diagnosis }) });
  }

  try {
    const started = Date.now();
    const account = await asaasRequest(env, "/myAccount", { method: "GET" });
    const safeAccount = {
      name: account?.name || account?.company || null,
      email: account?.email || null,
      walletId: account?.walletId || null,
      accountNumber: account?.accountNumber || null,
    };
    return json({
      ok: true,
      status: "connected",
      ...base,
      httpStatus: 200,
      latencyMs: Date.now() - started,
      code: null,
      asaasMessage: null,
      diagnosis: null,
      account: safeAccount,
      checks: buildChecks(config, { account: safeAccount }),
    });
  } catch (cause) {
    const diagnosis = cause instanceof AsaasError ? cause.diagnosis : explainAsaasError({ status: 0, code: "network_error", description: cause instanceof Error ? cause.message : "" });
    return json({
      ok: false,
      status: "failed",
      ...base,
      httpStatus: cause instanceof AsaasError ? cause.status || null : null,
      code: cause instanceof AsaasError ? cause.code : "network_error",
      asaasMessage: cause instanceof AsaasError ? cause.description || null : null,
      diagnosis,
      checks: buildChecks(config, { failure: diagnosis }),
    });
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  return runDiagnostics(env);
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const url = new URL(request.url);
  if (url.searchParams.get("test") === "1") return runDiagnostics(env);
  if (!env.DB) return error("Banco não configurado.", 503);
  const status = String(url.searchParams.get("status") || "").trim();
  const method = String(url.searchParams.get("method") || "").trim();
  const filters = [];
  const values = [];
  if (status) {
    filters.push(`p.status = ?${values.length + 1}`);
    values.push(status);
  }
  if (method) {
    filters.push(`p.method = ?${values.length + 1}`);
    values.push(method);
  }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const result = await env.DB.prepare(
    `SELECT p.*, b.customer_name, b.service_label, b.appointment_date, b.appointment_time FROM payment_transactions p LEFT JOIN bookings b ON b.code = p.booking_code ${where} ORDER BY p.created_at DESC LIMIT 300`,
  )
    .bind(...values)
    .all();
  const transactions = (result.results || []).map((row) => ({
    id: row.id,
    bookingCode: row.booking_code,
    customerName: row.customer_name,
    serviceLabel: row.service_label,
    appointmentDate: row.appointment_date,
    appointmentTime: row.appointment_time,
    method: row.method,
    installments: row.installments,
    amountCents: row.amount_cents,
    status: row.status,
    providerPaymentId: row.provider_payment_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
  return json({ transactions, gateway: { configured: asaasConfig(env).configured, environment: asaasConfig(env).environment, webhookConfigured: asaasConfig(env).webhookConfigured } });
}
