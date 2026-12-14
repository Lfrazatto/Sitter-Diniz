# Relatório de entrega — migração Asaas → InfinitePay

Site: https://pet-amor.pages.dev
Repositório: https://github.com/Lfrazatto/Sitter-Diniz (branch `main`)
Data: 14/12/2026

## 1. Situação

A migração está publicada em produção. O checkout online fica **desligado** até as credenciais da InfinitePay serem cadastradas no Cloudflare; enquanto isso, o agendamento continua funcionando e cada reserva aparece no painel para confirmação manual da Mariana. Todo o restante do site (layout, cadastro de clientes, animais, serviços e valores, calendário, agendamentos, endereço obrigatório, painel, e-mails Resend e histórico) foi preservado.

## 2. O que saiu do Asaas

- Configuração, cliente HTTP e tratamento de erro do Asaas em `functions/api/_lib.js`.
- Criação de cliente e cobrança (`POST /v3/customers`, `POST /v3/payments`, `GET /pixQrCode`).
- Webhook com `asaas-access-token` e o mapa de eventos `PAYMENT_*`.
- Estorno automático por `POST /v3/payments/{id}/refund`.
- Diagnóstico `GET /v3/myAccount` no painel.
- QR Code Pix, linha digitável de boleto e cartão de débito na tela de pagamento.
- Textos "Asaas" no site, no painel e na documentação.
- Secrets `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT` e `ASAAS_WEBHOOK_TOKEN` (podem ser apagados).

## 3. O que entrou da InfinitePay

| Recurso | Como funciona |
| --- | --- |
| Criação da cobrança | `POST https://api.checkout.infinitepay.io/links` com `items` em centavos, `order_nsu`, `redirect_url`, `webhook_url`, `customer` e `address` |
| Checkout | Página hospedada da InfinitePay (Pix ou cartão em até 12x). Não existe checkout transparente, iframe nem armazenamento de cartão |
| Consulta de status | `POST /payment_check` com `handle`, `order_nsu`, `transaction_nsu` e `slug` |
| Confirmação automática | Webhook recebe o aviso, valida em `/payment_check` e só então confirma a reserva |
| Valor | Calculado no backend a partir dos serviços; se o valor pago divergir, o pagamento vai para "revisão" |
| Duplicidade | Link pendente reaproveitado, `single_payment` quando há API Key e eventos deduplicados |
| Histórico | `payment_transactions` com `provider_events` (JSON) e `admin_audit` |
| Reembolso | Registro manual: "reembolso solicitado" → "reembolso concluído", com comprovante |
| InfiniteTap | Deep link oficial gerado no painel; o retorno registra o NSU como pendente e nunca marca pago |
| Presencial | Registro administrativo com `confirmation_mode = admin` |

Status de pagamento usados: `pending` (aguardando), `paid` (aprovado), `refused` (recusado), `expired`, `cancelled`, `review` (conferência), `refund_pending` e `refunded`.

## 4. Arquivos principais

- `functions/api/_infinitepay.js` (novo): configuração, links, payment_check, deep link, schema e baixa idempotente.
- `functions/api/payments.js`: criação/reaproveitamento do link e validação do retorno.
- `functions/api/payments/webhook.js`: webhook validado em `/payment_check`.
- `functions/api/payments/tap-return.js` (novo): retorno do InfiniteTap.
- `functions/api/_refund.js`: reembolso manual.
- `functions/api/bookings.js`: reservas, e-mails e cancelamento.
- `functions/api/admin/payments.js`: diagnóstico, presencial, InfiniteTap e reembolso.
- `functions/api/admin/bookings.js`: confirmação administrativa auditada.
- `functions/api/_email.js`: evento de reembolso e criação automática das tabelas de notificação.
- `client/src/pages/Home.tsx`: etapa 4 com o checkout InfinitePay.
- `client/src/pages/PaymentReturn.tsx` (novo): página `/pagamento/retorno`.
- `client/src/pages/Admin.tsx`: abas Financeiro, Configurações e Ajuda.
- `db/schema.sql` e `db/migrations/0005_infinitepay.sql`: colunas novas.
- `tests/infinitepay.test.mjs`, `tests/flow.test.mjs`, `tests/legacy.test.mjs`.
- `INFINITEPAY.md`, `docs/INFINITEPAY-API.md` e `CLOUDFLARE.md`.

## 5. Variáveis de ambiente

| Variável | Obrigatória | Função |
| --- | --- | --- |
| `INFINITEPAY_HANDLE` | Sim | InfiniteTag da conta (sem `$`), usada nos links e no payment_check |
| `INFINITEPAY_API_KEY` | Opcional | Habilita `single_payment`, `valid_until` e valida o retorno |
| `PUBLIC_SITE_URL` | Recomendada | URL usada em `redirect_url` e `webhook_url` |
| `INFINITEPAY_DOC_NUMBER` | Opcional | CPF/CNPJ enviado no deep link do InfiniteTap |

Onde configurar: Cloudflare → Workers & Pages → projeto do site → Settings → Variables and Secrets → Production. O binding `DB` (D1) permanece o mesmo. Depois de salvar, faça um novo deploy.

## 6. Passos que dependem da aprovação da conta

1. Concluir a aprovação da conta InfinitePay (conta no nome da mãe da responsável).
2. Copiar a InfiniteTag em Configurações da conta e cadastrar em `INFINITEPAY_HANDLE`.
3. Criar uma API Key (`inchk_...`) no painel de desenvolvedores e cadastrar em `INFINITEPAY_API_KEY`.
4. Fazer um pagamento real de teste (a InfinitePay não tem sandbox) e conferir no painel que a reserva foi confirmada.
5. Configurar o webhook no painel da InfinitePay apontando para `https://pet-amor.pages.dev/api/payments/webhook` (a URL também é enviada em cada link).

## 7. Testes e verificações

- `node --test tests/*.test.mjs`: 16 testes aprovados (10 unitários, 5 de fluxo com D1 real e 1 de banco legado).
- `npx tsc --noEmit`: sem erros.
- `pnpm exec vite build`: build concluído.
- Produção: `/api/health` OK, `/api/settings` com `payment.provider = infinitepay`, criação de reserva retornando 201, checkout retornando aviso claro sem credenciais, webhook recusando corpo vazio, painel e rotas novas respondendo.

## 8. Limitações oficiais da InfinitePay

- Não existe ambiente de sandbox; todo link gerado é real.
- A API não cancela nem estorna pagamentos; isso é feito no App ou na Conta Web e registrado no painel.
- Não há limite configurável de parcelas (o cliente pode parcelar em até 12x).
- O cartão de crédito está sempre habilitado; só é possível desabilitar o Pix.
- Não há checkout transparente, tokenização de cartão ou consulta de link pelo `order_nsu` (por isso a URL é guardada no banco).
- O InfiniteTap exige o app InfinitePay no celular e não confirma pagamento automaticamente.

## 9. Observações

- Durante a validação foram criadas duas reservas de teste com o nome "Teste Manus" (15/01/2027 às 08:00 e 10/02/2027 às 09:30). Elas expiram sozinhas em 30 minutos e podem ser excluídas no painel em Agendamentos.
- O banco de produção não tinha as tabelas de notificação nem as colunas de reembolso/provedor; agora elas são criadas automaticamente na primeira reserva, sem SQL manual.
- A senha do painel e as configurações de e-mail não foram alteradas.
