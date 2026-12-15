# Migração Asaas → InfinitePay

## O que foi removido

- Módulo `asaasRequest`/`AsaasError` e todo o bloco de configuração Asaas em `functions/api/_lib.js`.
- Criação de cliente e de cobrança no Asaas (`POST /v3/customers`, `POST /v3/payments`, `GET /pixQrCode`).
- Webhook do Asaas com header `asaas-access-token` e o mapa de eventos `PAYMENT_*`.
- Estorno automático por `POST /v3/payments/{id}/refund`.
- Diagnóstico `GET /v3/myAccount` no painel.
- Opções de boleto e cartão de débito na tela de pagamento.
- Textos "Asaas" no site, no painel e nos documentos.
- Secrets `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT` e `ASAAS_WEBHOOK_TOKEN` deixam de ser necessários (podem ser apagados no Cloudflare).

## O que foi implementado (API oficial)

| Recurso | Implementação |
| --- | --- |
| Criação de cobrança | `POST /links` com `items` em centavos, `order_nsu`, `redirect_url`, `webhook_url`, `customer` e `address` |
| Checkout | Página hospedada da InfinitePay (Pix ou cartão em até 12x); não há checkout transparente |
| Consulta de status | `POST /payment_check` com `order_nsu` + `transaction_nsu` + `slug` |
| Confirmação automática | Webhook → validação em `/payment_check` → reserva confirmada |
| Pagamento recusado/pendente | Status `refused`/`pending`; reserva só confirma com `paid: true` |
| Duplicidade | `single_payment` (com API Key), reaproveitamento do link pendente e `last_event_id` |
| Histórico | `payment_transactions.provider_events` (JSON) + `admin_audit` |
| Reembolso | Registro manual (`refund_pending` → `refunded`) porque a API não estorna |
| InfiniteTap | Deep link oficial gerado no painel + registro de NSU sem baixa automática |
| Presencial | Registro administrativo com `confirmation_mode = admin` |

## Arquivos alterados

- `functions/api/_infinitepay.js` (novo): configuração, `links`, `payment_check`, deep link, migração leve e liquidação idempotente.
- `functions/api/payments.js`: criação do link e consulta de status.
- `functions/api/payments/webhook.js`: validação obrigatória em `/payment_check`.
- `functions/api/payments/tap-return.js` (novo): retorno do InfiniteTap.
- `functions/api/_refund.js`: fluxo de reembolso manual.
- `functions/api/bookings.js`: gate de configuração, e-mails de novo agendamento/pendente, cancelamento com reembolso.
- `functions/api/admin/payments.js`: diagnóstico, histórico, pagamento presencial, InfiniteTap e reembolso.
- `functions/api/admin/bookings.js`: confirmação administrativa registrada.
- `functions/api/admin/settings.js`, `functions/api/settings.js`: status do provedor.
- `functions/api/_email.js`: evento `payment_refunded` e filtro de envio.
- `functions/api/_lib.js`: remoção do bloco Asaas.
- `client/src/pages/Home.tsx`: etapa 4 com checkout hospedado.
- `client/src/pages/PaymentReturn.tsx` (novo): retorno do checkout.
- `client/src/pages/Admin.tsx`: Financeiro, Configurações e Ajuda.
- `client/src/pages/Services.tsx`, `client/src/App.tsx`.
- `db/schema.sql`, `db/migrations/0005_infinitepay.sql`, `CLOUDFLARE.md`, `TODO.md`, `package.json`.
- `tests/infinitepay.test.mjs` (novo): 10 testes com `fetch` e D1 simulados.
- `tests/flow.test.mjs` (novo): 5 testes de fluxo ponta a ponta com D1 real em memória (`node:sqlite`).
- `tests/legacy.test.mjs` (novo): garante que a reserva funciona em um banco criado antes das migrações 0003/0004/0005.
- `docs/INFINITEPAY-API.md` (novo): resumo da API oficial consultada.

## Banco de dados em produção

O D1 de produção foi criado antes das migrações 0003 (notificações), 0004 (reembolso) e 0005 (InfinitePay). Por isso `ensureEmailSchema()` e `ensurePaymentSchema()` criam tabelas e colunas ausentes de forma idempotente: `POST /api/bookings` chama as duas antes do primeiro `INSERT`, e qualquer falha ao agendar e-mail é registrada no log sem derrubar a reserva. Não é necessário rodar SQL manualmente.

## Robustez da verificação (revisão de dezembro/2026)

`checkPayment` tenta o `payment_check` duas vezes com pequena pausa antes de devolver "pendente". Reembolsos ganharam colunas próprias (`refund_status`, `refund_requested_at`, `refunded_at`) criadas de forma idempotente no D1 de produção e uma fila visível no painel (Financeiro → Reembolsos pendentes, com **Concluir reembolso**). O estorno em si continua sendo feito pela Mariana na conta da InfinitePay.

## Handle com maiúsculas e API Key juntas (403)

A InfinitePay responde `403 Forbidden` quando o corpo do `/links` leva uma `handle` que não é idêntica à tag da conta dona da API Key — inclusive diferença de maiúsculas/minúsculas. Por isso o backend só envia `handle` quando **não** existe API Key; com a chave, ela sozinha identifica a conta. O valor de `INFINITEPAY_HANDLE` deve sempre ser copiado exatamente como aparece na InfiniteTag (`diniz-maris`, não `Diniz-maris`).

## Lembretes automáticos de reembolso pendente

Como a InfinitePay não tem estorno por API, o site vigia os reembolsos em `refund_pending` e envia e-mail para a dona da conta (`EMAIL_TO` ou o endereço salvo no painel) quando o pedido completa **24 horas** e, de novo, **72 horas** sem conclusão. O lembrete traz o código da reserva, o valor, o nome da cliente e o passo a passo (estornar no App/Conta Web e clicar em **Concluir reembolso**). Cada aviso é único por reserva — a tabela `notification_events` impede duplicidade — e nada é enviado se o reembolso for concluído antes. Como o Pages não tem cron, a varredura (`queueRefundReminders`) roda de forma oportunista quando o painel ou a tela de pagamento é aberta.
