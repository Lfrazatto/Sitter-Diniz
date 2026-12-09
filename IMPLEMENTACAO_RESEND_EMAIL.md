# Migração de notificações para Resend

## Decisão aplicada

A integração específica do WhatsApp Cloud API foi removida do painel, do endpoint administrativo e do código de envio. Os links públicos de WhatsApp para contato continuam no site porque são canais de atendimento, não a integração automática de notificações.

Registros antigos da fila foram preservados. A migração marca esses registros com `channel = 'whatsapp'`. Novas notificações usam `channel = 'email'`.

## E-mails implementados

O backend cria eventos idempotentes para novo agendamento, confirmação, cancelamento, alteração, pagamento confirmado, pagamento pendente e falha no pagamento. O evento é registrado somente depois de o agendamento existir no D1.

O envio usa `https://api.resend.com/emails`, autenticação `Authorization: Bearer`, `User-Agent` da aplicação e `Idempotency-Key` exclusiva. A API retorna um ID de mensagem. Esse retorno é armazenado como `accepted`; ele não é tratado como entrega.

O conteúdo HTML possui seções para cliente, telefone, pet, serviço, data, horários, valor, status de pagamento, status do agendamento, endereço completo e código da reserva. Campos opcionais de endereço são omitidos quando vazios.

O webhook `/api/webhooks/resend` valida `svix-id`, `svix-timestamp` e `svix-signature`. Eventos aceitos podem ser atualizados para `delivered` ou `failed`. Eventos de webhook repetidos são ignorados pela tabela `email_webhook_events`.

## Painel administrativo

A antiga seção de WhatsApp foi substituída por “Configuração de e-mail”. Ela mostra o remetente, destinatário, ambiente, configuração mascarada, total, pendentes e falhas. Inclui teste de conexão, envio explícito de e-mail de teste, ativação global, controles por evento e histórico com filtros por tipo, status, período e código da reserva.

Falhas podem ser tentadas novamente pelo painel. O limite é de cinco tentativas por evento. O status do e-mail permanece separado do status do pagamento.

## Secrets necessários

Configure no backend da Cloudflare Pages:

- `RESEND_API_KEY`
- `EMAIL_FROM`
- `EMAIL_TO`
- `EMAIL_ENVIRONMENT`, opcional; o padrão é `production`.
- `EMAIL_NOTIFICATIONS_ENABLED`, opcional; o padrão é ativo.
- `RESEND_WEBHOOK_SECRET`, necessário para atualizar entrega e falha por webhook.

O domínio usado em `EMAIL_FROM` precisa ser verificado no Resend. A documentação do Resend informa que é necessário verificar um domínio próprio antes de enviar mensagens [1]. O remetente deve usar esse domínio verificado.

## Migração do D1

Aplique, nesta ordem, as migrações pendentes:

1. `db/migrations/0002_address_notifications.sql`
2. `db/migrations/0003_resend_email.sql`

A primeira adiciona endereço e a fila sem apagar reservas antigas. A segunda adiciona o canal, o ID do Resend, assunto e a tabela de webhooks. A conta Meta e os números de WhatsApp não são alterados.

## Primeiro teste

1. Verifique um domínio no painel do Resend e publique os registros DNS solicitados.
2. Crie uma API key com permissão de envio.
3. Configure os secrets acima.
4. Aplique as migrações no D1.
5. Faça login no painel e abra “Configuração de e-mail”.
6. Use “Testar conexão”.
7. Use “Enviar e-mail de teste”.
8. Crie um agendamento fictício sem concluir pagamento real e confira o evento pendente.
9. Para confirmação real, use somente o fluxo de pagamento já existente.
10. Cadastre o webhook do Resend apontando para `/api/webhooks/resend` e configure o respectivo secret.

O projeto não foi considerado operacional sem os secrets e sem um teste real autorizado. Nenhum pagamento ou e-mail real foi enviado durante esta alteração.

## Validações executadas

Foram executados build estático, TypeScript, verificação de sintaxe de todos os endpoints JavaScript e `git diff --check`. Também foram testados o template HTML com dados fictícios e a migração em SQLite com uma reserva antiga preservada.

O build ainda apresenta apenas o aviso existente do script `/api/platform/config.js` sem `type="module"` e o aviso de tamanho do bundle.

## Referências

[1]: https://resend.com/docs/dashboard/domains/introduction "Resend Verified Domains"
[2]: https://resend.com/docs/api-reference/introduction "Resend API Authentication and Response Codes"
[3]: https://resend.com/docs/api-reference/emails/send-email "Resend Send Email API"
[4]: https://resend.com/docs/webhooks/verify-webhooks-requests "Resend Verify Webhook Requests"
[5]: https://resend.com/docs/webhooks/introduction "Resend Webhooks"
