
## Gateway Asaas

Para ativar cobranças reais, configure como secrets do Cloudflare Pages: `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT` (`sandbox` ou `production`) e `ASAAS_WEBHOOK_TOKEN`. O endpoint de webhook é `https://pet-amor.pages.dev/api/payments/webhook` e deve ser cadastrado no painel ou na API do Asaas para eventos de cobrança.

O módulo usa o Sandbox por padrão quando `ASAAS_ENVIRONMENT` não está definido. Sem `ASAAS_API_KEY`, o fluxo antigo de Pix direto pela chave cadastrada continua disponível e as novas opções do gateway informam que a integração ainda não foi configurada.
