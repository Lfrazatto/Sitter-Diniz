
## Gateway Asaas

A integração usa **Produção**: URL base `https://api.asaas.com/v3`, header `access_token` (a chave é enviada integralmente, com o `$` inicial), `Content-Type: application/json` quando há corpo e `User-Agent: DinizSitter/1.0 (+https://pet-amor.pages.dev)`. Nunca é usado `Authorization: Bearer` e a chave só existe no runtime das Pages Functions.

Secrets necessários no Cloudflare Pages (ambiente Production): `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT=production` e `ASAAS_WEBHOOK_TOKEN`. O webhook é `https://pet-amor.pages.dev/api/payments/webhook` e deve ser cadastrado no Asaas com o header `asaas-access-token` igual ao secret.

Validação: `/admin` → Financeiro → "Testar conexão real" executa `GET /v3/myAccount` no backend e mostra status HTTP, código de erro do Asaas e checklist sem exibir a credencial.

Fluxo de reserva: o cliente escolhe serviços, data e um ou mais horários no mesmo dia. O horário fica segurado por 30 minutos e a cobrança é criada no valor **integral**. A reserva (código DS-XXXX) só é gerada quando o Asaas aprova o pagamento — pelo webhook ou pela reconciliação por consulta.

### D1 e migrações

O banco de produção deve receber as migrações em `db/migrations` antes de publicar funções que dependem delas. Em especial, `0002_address_notifications.sql` adiciona as colunas de endereço usadas pelo POST `/api/bookings`; sem essa migração o Worker pode retornar erro 1101 em HTML, embora o frontend espere JSON. O frontend também trata respostas não-JSON com uma mensagem segura, sem expor detalhes internos.

### Reembolsos

Ao cancelar uma reserva paga, o backend solicita automaticamente o estorno integral no Asaas para Pix e cartão pelo endpoint `POST /v3/payments/{id}/refund`. O status é salvo como `refund_pending` até o Asaas informar `DONE`, quando passa a `refunded`. Cancelamentos por boleto ficam bloqueados até que o estorno seja concluído pelo fluxo bancário do Asaas, que exige dados do recebedor. Reservas pagas não podem ser apagadas diretamente antes do cancelamento e da tentativa de reembolso.
