# Referência da API da InfinitePay (Checkout Integrado)

Fonte: https://www.infinitepay.io/checkout-documentacao (consultado em 14/12/2026)

## Criar link

`POST https://api.checkout.infinitepay.io/links`

Header opcional: `X-Api-Key: inchk_...` (só no servidor). Sem a chave, a conta é identificada por `handle` (InfiniteTag sem `$`). Com a chave, a `handle` é opcional; se as duas forem enviadas precisam ser da mesma conta (senão 403).

```json
{
  "handle": "sualoja",
  "items": [{ "description": "Serviço", "price": 1000, "quantity": 1 }],
  "order_nsu": "pedido-123",
  "redirect_url": "https://site/pagamento/retorno",
  "webhook_url": "https://site/api/payments/webhook",
  "customer": { "name": "João", "email": "joao@email.com", "phone_number": "+5511999887766" },
  "address": { "cep": "12345678", "street": "Rua", "number": "1", "neighborhood": "Centro", "city": "São Paulo", "state": "SP", "complement": "Apto 2" },
  "options": { "single_payment": true, "valid_until": "2026-12-31T23:59:59-03:00", "payment_methods_enabled": ["pix"], "require_delivery_address": false }
}
```

Resposta: `{ "url": "https://checkout.infinitepay.com.br/..." }`. Preço em centavos (mínimo R$ 1,00). Requisição idêntica pode devolver o mesmo link. `options` exige API Key: `single_payment` (um pagamento por link), `valid_until` (expiração), `payment_methods_enabled` (só permite desligar o Pix; cartão fica sempre ligado), `assured_installments` (0–12, define quem absorve as taxas; não limita o número de parcelas), `discounts`.

## Consultar status

`POST https://api.checkout.infinitepay.io/payment_check`

```json
{ "handle": "sualoja", "order_nsu": "123456", "transaction_nsu": "UUID", "slug": "codigo-da-fatura" }
```

Resposta: `{ "success": true, "paid": true, "amount": 1500, "paid_amount": 1510, "installments": 1, "capture_method": "pix" }`. O `order_nsu` sozinho não basta. `amount` é o valor original e `paid_amount` o efetivamente pago (podem diferir com taxas repassadas).

## Webhook

Sem assinatura. A documentação recomenda confirmar cada aviso em `/payment_check`. Responder 2xx rápido; erro deve responder 400 para reenvio. Eventos configuráveis: `created`, `paid`, `settled`, `canceled`, `refunded`, `payment_failed`.

Corpo (exemplo de pagamento aprovado):

```json
{ "invoice_slug": "abc123", "amount": 1000, "paid_amount": 1010, "installments": 1, "capture_method": "credit_card", "transaction_nsu": "UUID", "order_nsu": "UUID-do-pedido", "receipt_url": "https://comprovante.com/123", "items": [] }
```

## Retorno do checkout

`redirect_url` recebe `receipt_url`, `order_nsu`, `slug`, `capture_method` e `transaction_nsu`. O cliente precisa clicar em "Continuar" para voltar.

## InfiniteTap (deep link)

`infinitepaydash://infinitetap-app?amount=100&payment_method=credit&installments=1&order_id=1294&result_url=...&app_client_referrer=POCApp&handle=...&doc_number=...`

- valor mínimo 100 (R$ 1,00); máximo 12 parcelas, cada uma com pelo menos R$ 1,00;
- retorno traz `order_id`, `nsu`, `aut`, `card_brand`, `user_id`, `access_id`, `handle`, `merchant_document` e, em falha, `warning`;
- sem chave de API; exige o app InfinitePay no celular.

## Limitações

- Não existe sandbox (o botão "Testar API" cria link real).
- A API não cancela nem estorna; isso é feito no App/Conta Web.
- Não há checkout transparente, iframe, tokenização de cartão nem limite configurável de parcelas.
- Não há consulta de link pelo `order_nsu`: guardar sempre a `url` retornada.
