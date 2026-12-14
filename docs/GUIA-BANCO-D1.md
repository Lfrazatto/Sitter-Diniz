# Guia passo a passo: banco de dados (Cloudflare D1) do Diniz Sitter

Este guia mostra como criar, conectar, migrar, verificar e fazer backup do banco que guarda reservas, clientes, pagamentos e e-mails do site.

> **Situação atual:** o site em produção (https://pet-amor.pages.dev) **já tem um banco D1 conectado e funcionando** — a criação de reserva foi testada hoje e retornou 201. Use este guia para recriar o banco em outra conta, montar um ambiente de testes (staging) ou conferir a configuração atual.

## Visão geral da arquitetura

```
Navegador  →  Cloudflare Pages (site + Functions em /api)
                        │ binding chamado DB
                        ▼
                 Cloudflare D1 (SQLite gerenciado)
                        ├── bookings            reservas e pré-reservas
                        ├── payment_transactions pagamentos InfinitePay
                        ├── notification_events  fila de e-mails (Resend)
                        ├── notification_settings preferências de e-mail
                        ├── private_settings     catálogo de preços e chave Pix cifrada
                        ├── admin_audit          auditoria do painel
                        ├── email_webhook_events eventos do Resend
                        └── rate_limits          bloqueio de tentativas
```

O banco **não é configurado dentro do site**. Ele é criado no painel da Cloudflare e conectado ao projeto do Pages por um *binding* chamado exatamente **`DB`**. O código lê esse binding (`env.DB`) em todas as funções de `/api`.

## Pré-requisitos

1. Conta Cloudflare com o projeto Pages **pet-amor** (o site).
2. Acesso ao repositório GitHub **Lfrazatto/Sitter-Diniz** (o deploy é automático a cada push em `main`).
3. Node.js 20+ e pnpm instalados na sua máquina, para usar o `wrangler` (CLI da Cloudflare). Alternativa: fazer tudo pelo painel, sem CLI.
4. Uma sessão do wrangler autenticada: `pnpm dlx wrangler login` (abre o navegador para autorizar).

## Passo 1 — Criar o banco D1

1. Entre em **https://dash.cloudflare.com** com a conta dona do projeto.
2. No menu lateral, abra **Workers & Pages** → aba **D1** (em algumas contas: **Storage & Databases** → **D1 SQL Database**).
3. Clique em **Create database** (ou **Create**).
4. Nome: **`diniz-sitter-db`** (o nome é livre, mas use um sem espaços; ele não precisa ser igual ao binding `DB`).
5. Localização: escolha a região mais próxima do Brasil — **Eastern North America (ENAM)** costuma dar a menor latência para Osasco. A região não muda o funcionamento, só a velocidade.
6. Confirme em **Create**.

Depois de criar, a tela do banco mostra o **Database ID** (algo como `a1b2c3d4-...`). **Copie e guarde** — você vai usar no backup e em comandos.

Pela linha de comando, o equivalente é:

```bash
pnpm dlx wrangler d1 create diniz-sitter-db
```

O comando imprime o `database_id`; anote.

## Passo 2 — Criar as tabelas (schema)

O projeto tem o schema completo em `db/schema.sql`. Você pode aplicar de dois jeitos.

### Opção A — pelo painel (sem instalar nada)

1. Abra o banco `diniz-sitter-db` → aba **Console** (ou **Query**).
2. Abra o arquivo `db/schema.sql` do repositório, copie **todo** o conteúdo.
3. Cole no console e clique em **Execute**.
4. Repita para as migrações que ainda não estiverem no schema, na ordem: `0002_address_notifications.sql`, `0003_resend_email.sql`, `0004_refunds.sql`, `0005_infinitepay.sql`, `0006_security_indexes.sql`. Todas usam `IF NOT EXISTS`, então rodar de novo não quebra nada.
5. Confira com a consulta:

```sql
SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;
```

Devem aparecer: `admin_audit`, `bookings`, `email_webhook_events`, `notification_events`, `notification_settings`, `payment_transactions`, `private_settings`, `rate_limits` (e as tabelas internas do D1, que começam com `_` ou `sqlite_`).

### Opção B — pela linha de comando (recomendado para repetir)

Na raiz do repositório:

```bash
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/schema.sql
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/migrations/0002_address_notifications.sql
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/migrations/0003_resend_email.sql
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/migrations/0004_refunds.sql
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/migrations/0005_infinitepay.sql
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=db/migrations/0006_security_indexes.sql
```

O `--remote` é essencial: sem ele o wrangler cria um banco local de teste, e o site continua sem dados. O `--file` evita erro de aspas e acentos no SQL.

> Observação: o próprio código também cria tabelas e colunas ausentes de forma idempotente (`ensureEmailSchema`, `ensurePaymentSchema`, `ensureSecuritySchema`) no primeiro acesso. Isso é uma rede de segurança para bancos antigos, **não substitui** o passo acima.

## Passo 3 — Conectar o banco ao site (binding `DB`)

1. No painel, vá em **Workers & Pages** → **pet-amor** (o projeto Pages).
2. Abra **Settings** → **Bindings** (em contas novas: **Settings** → **Bindings** → **Add binding**).
3. Clique em **Add** → **D1 database**.
4. Preencha:
   - **Variable name:** `DB` — precisa ser exatamente isso, com maiúsculas.
   - **D1 database:** `diniz-sitter-db`.
5. Salve em **Save** / **Add binding**.
6. Se aparecer a opção de ambiente, faça o mesmo em **Production** e, se quiser testar antes, em **Preview** (pode ser o mesmo banco ou um separado — veja o Passo 8).

Um binding novo **só passa a valer no próximo deploy**. Vá em **Deployments**, abra o último deploy e clique em **Retry deployment** (ou faça um push qualquer em `main`).

## Passo 4 — Configurar as variáveis e secrets

Ainda em **Settings** → **Environment variables** (Production), cadastre como **encrypted/secret**:

| Nome | Obrigatório | O que faz |
| --- | --- | --- |
| `ADMIN_PASSWORD` | sim | senha do painel `/admin` |
| `SESSION_SECRET` | sim | assina o cookie de sessão (use 32+ caracteres aleatórios) |
| `DATA_ENCRYPTION_KEY` | sim | cifra a chave Pix manual guardada no banco |
| `PUBLIC_SITE_URL` | recomendado | `https://pet-amor.pages.dev`, usado nos links de retorno |
| `INFINITEPAY_HANDLE` | para pagar | handle da InfinitePay (InfiniteTag sem `$`) |
| `INFINITEPAY_API_KEY` | recomendado | API Key `inchk_...` da InfinitePay |
| `INFINITEPAY_DOC_NUMBER` | opcional | CPF/CNPJ para o InfiniteTap |
| `RESEND_API_KEY` | para e-mails | envio de notificações |
| `EMAIL_FROM` | para e-mails | remetente verificado no Resend |
| `EMAIL_TO` | para e-mails | e-mail que recebe os avisos |

Depois de salvar, **refaça o deploy** (as variáveis também só entram em vigor no deploy seguinte). Para gerar valores aleatórios:

```bash
openssl rand -base64 32   # use a saída em SESSION_SECRET e DATA_ENCRYPTION_KEY
```

## Passo 5 — Verificar se está tudo conectado

1. Abra `https://pet-amor.pages.dev/admin` e entre com a `ADMIN_PASSWORD`.
2. Aba **Visão geral**: se carregar números (mesmo zerados), o banco respondeu.
3. Faça uma reserva de teste em `/agendar` com data futura; ela deve aparecer em **Agendamentos** como pré-reserva.
4. Teste a API direto no terminal:

```bash
curl -s https://pet-amor.pages.dev/api/settings | head -c 200
curl -s -X POST https://pet-amor.pages.dev/api/bookings \
  -H "content-type: application/json" \
  -d '{"customerName":"Teste","phone":"11999998888","petName":"Bolt","petType":"Cães","services":["viagem"],"date":"2027-05-10","times":["10:00"],"address":{"cep":"06000-000","state":"SP","city":"Osasco","neighborhood":"Centro","street":"Rua A","number":"10"}}'
```

Resposta `201` com `"provider":"infinitepay"` = banco e agenda funcionando. Depois apague a reserva de teste pelo painel (**Agendamentos** → apagar) para não deixar lixo.

Se aparecer **“A agenda ainda não está conectada ao banco”** (HTTP 503), o binding não existe ou o deploy não foi refeito — volte ao Passo 3.

## Passo 6 — Backup e restauração

### Exportar

Pelo painel: abra o banco → **Export** → escolha **Schema + data** → baixe o `.sql`.

Pela linha de comando (é o que o projeto usa):

```bash
export CLOUDFLARE_API_TOKEN="seu_token_com_D1_Read"
export D1_DATABASE_ID="a1b2c3d4-..."
pnpm db:backup
# gera backups/diniz-sitter-AAAA-MM-DD.sql
```

O token precisa da permissão **D1 Edit** (leitura já basta para exportar). Nunca comite a pasta `backups/`.

### Restaurar

```bash
pnpm dlx wrangler d1 execute diniz-sitter-db --remote --file=backups/diniz-sitter-2026-12-14.sql
```

### Time Travel (desfazer erro recente)

O D1 guarda versões por até 30 dias:

```bash
pnpm dlx wrangler d1 time-travel info diniz-sitter-db --remote
pnpm dlx wrangler d1 time-travel restore diniz-sitter-db --remote --bookmark=<bookmark>
```

Use com cuidado: o restore volta o banco inteiro para aquele instante.

## Passo 7 — Monitoramento e manutenção

- **Métricas:** banco → **Metrics** (leituras, gravações, latência, erros).
- **Consultas lentas:** aba **Insights** mostra as queries mais custosas.
- **Índices:** o projeto já cria índices para data/status, criação, transações e fila de e-mails (migração `0006`).
- **Retenção:** reserve um backup mensal antes de qualquer mudança grande (por exemplo, antes de aplicar uma migração nova).
- **Pré-reservas:** expiram sozinhas em 30 minutos e liberam o horário; não é preciso limpar manualmente.

## Passo 8 — Ambiente de testes (opcional, recomendado antes de mexer no banco real)

1. Crie um segundo banco: `diniz-sitter-staging` (Passo 1) e aplique o schema (Passo 2).
2. No projeto Pages, em **Settings → Bindings**, adicione o binding `DB` para o ambiente **Preview** apontando para `diniz-sitter-staging`.
3. Crie uma branch `staging` no GitHub e configure o Pages para publicar previews dela (ou use um projeto Pages separado).
4. Teste reservas, pagamentos e o painel nesse ambiente antes de publicar em produção.

## Passo 9 — Migrar para outra conta Cloudflare

1. Crie o banco novo na conta de destino (Passo 1) e aplique o schema (Passo 2).
2. Exporte o banco antigo (Passo 6) e importe no novo.
3. Reconecte o repositório ao Pages da nova conta e refaça o binding `DB` e os secrets (Passo 3 e 4).
4. Aponte o domínio (se houver) para o novo projeto e valide com o Passo 5.

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| “A agenda ainda não está conectada ao banco” (503) | binding ausente, nome diferente de `DB` ou deploy antigo | refaça o binding e o deploy |
| Painel abre mas listas vazias | banco conectado, porém sem tabelas | aplique `db/schema.sql` (Passo 2) |
| `no such table: ...` em uma rota | migração não aplicada | rode a migração correspondente com `--remote` |
| Dados desaparecem após novo deploy | binding de Preview apontando para banco vazio | confira o ambiente (Production x Preview) |
| `wrangler d1 execute` sem efeito no site | faltou `--remote` | repita com `--remote` |
| Erro de permissão no wrangler | token sem D1 Edit | gere um token com **D1 Edit** e **Account Settings Read** |
| Login do painel recusa a senha | `ADMIN_PASSWORD` ausente ou deploy não refeito | cadastre o secret e refaça o deploy |

## Segurança

- O D1 não tem acesso público: só as Functions do Pages (com o binding `DB`) falam com ele.
- Nunca coloque o `database_id`, tokens ou senhas no código ou no GitHub; use **Environment variables (encrypted)**.
- Tokens de API para backup devem ser temporários, com escopo mínimo (**D1 Read/Edit** apenas no banco do projeto) e revogados depois do uso.
- O banco guarda dados pessoais (nome, telefone, endereço): faça backup cifrado e não compartilhe exports por canais abertos.
