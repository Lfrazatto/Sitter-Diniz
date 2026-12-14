## Pagamentos com a InfinitePay (Checkout Integrado)

A integração usa apenas a API oficial do Checkout Integrado:

- `POST https://api.checkout.infinitepay.io/links` — cria o link de pagamento;
- `POST https://api.checkout.infinitepay.io/payment_check` — confirma o status real da cobrança.

A conta é identificada pela handle (`INFINITEPAY_HANDLE`, a InfiniteTag sem o `$`) ou por uma API Key (`INFINITEPAY_API_KEY`, prefixo `inchk_`) enviada no header `X-Api-Key` — somente pelo backend.

### Secrets necessários no Cloudflare Pages (Production)

| Variável | Obrigatória | Para que serve |
| --- | --- | --- |
| `INFINITEPAY_HANDLE` | sim (ou a API Key) | identifica a conta na criação do link |
| `INFINITEPAY_API_KEY` | recomendada | habilita `options.single_payment`, `options.valid_until` e a escolha de métodos por link |
| `PUBLIC_SITE_URL` | recomendada | URL pública usada na `redirect_url` e na `webhook_url` (padrão `https://pet-amor.pages.dev`) |
| `INFINITEPAY_DOC_NUMBER` | opcional | CPF/CNPJ da conta enviado no deep link do InfiniteTap |

O webhook é `https://pet-amor.pages.dev/api/payments/webhook`. Ele é enviado em cada link criado; não precisa cadastrar a URL na InfinitePay.

### Fluxo de reserva

1. O cliente escolhe serviços, data e horários; o horário fica segurado por 30 minutos.
2. O backend recalcula o total a partir de `bookings.total_cents` (o navegador nunca define o valor).
3. `POST /api/payments` cria o link na InfinitePay com `order_nsu`, `redirect_url` e `webhook_url`, e devolve a URL do checkout hospedado.
4. O cliente paga com Pix ou cartão (até 12x) na página da InfinitePay.
5. A confirmação acontece só por `/payment_check`: no webhook, no retorno do checkout ou na consulta do painel. Voltar do checkout não confirma nada.
6. O webhook não tem assinatura — por isso todo aviso é validado em `/payment_check` antes de marcar a reserva como paga.

### Limitações oficiais da plataforma

- Não existe ambiente de testes: a validação real é uma compra de R$ 1,00, que pode ser estornada no App.
- A API não estorna nem cancela cobranças: o estorno é feito no App/Conta Web e o painel apenas registra o pedido e a conclusão.
- Não há limite configurável de parcelas: o checkout mostra até 12x (mínimo de R$ 1,00 por parcela).
- O cartão fica sempre habilitado no link; `options.payment_methods_enabled` só permite desligar o Pix.

### InfiniteTap

O deep link `infinitepaydash://infinitetap-app` é gerado no painel (Financeiro → InfiniteTap) com valor em centavos, modalidade, parcelas, `order_id` e `result_url`. O retorno (`/api/payments/tap-return`) apenas registra NSU/autorização como **aguardando confirmação**; a baixa é sempre administrativa.

### D1 e migrações

A migração `0005_infinitepay.sql` adiciona `provider_slug`, `provider_transaction_nsu`, `capture_method`, `confirmation_mode` e `provider_events`. O backend também executa esse `ALTER TABLE` de forma idempotente no primeiro acesso, para funcionar mesmo se a migração ainda não tiver sido aplicada. Registros históricos com `provider = 'asaas'` permanecem no banco para consulta.

### Reembolsos

Cancelar uma reserva paga libera o horário e coloca o reembolso em `refund_pending`. O estorno é feito pela Mariana no App/Conta Web da InfinitePay; depois ela clica em **Concluir reembolso** no histórico de transações, o que grava `refunded`, envia o e-mail de reembolso e registra a auditoria.

### Segurança e cabeçalhos (revisão de dezembro/2026)

`functions/_middleware.js` aplica a todas as respostas CSP com hash do JSON-LD inline, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP e cache imutável para `/assets/*`. As rotas do SPA são servidas pelo próprio middleware com status 200 (o rewrite do `_redirects` vira 308 para `/` quando um Function atende a rota). `/api/*` inexistente devolve 404 JSON.

O login do painel compara a senha em tempo constante e bloqueia 5 tentativas por 15 minutos com espera progressiva, além do limite global de 30 por hora; tentativas ficam em `admin_audit`. Consultas públicas de reserva usam token ou código + WhatsApp, com rate limit e resposta sem telefone/endereço.

### Backup do D1

`pnpm db:backup` exporta o banco para `backups/diniz-sitter-AAAA-MM-DD.sql` com `wrangler d1 export`. Requer `CLOUDFLARE_API_TOKEN` com D1 Read/Edit e o ID do banco em `D1_DATABASE_ID`; não altera dados. O guia completo de banco, restauração e Time Travel está em `docs/GUIA-BANCO-D1.md`.

### CI

`.github/workflows/ci.yml` roda em cada push/PR: instala com pnpm 10.18, `tsc --noEmit`, `node --check` em `functions/`, os 29 testes, o build e uma varredura simples de segredos. O deploy continua sendo feito pelo Cloudflare Pages ao publicar `main`.
