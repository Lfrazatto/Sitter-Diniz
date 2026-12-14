# Diniz Sitter — Pet Sitter

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.


## Segurança e operação

- Consulta de reserva pelo cliente: token individual (salvo no navegador) ou código + WhatsApp; nunca por telefone sozinho.
- Login do painel com bloqueio progressivo (5 tentativas/15 min) e auditoria em `admin_audit`.
- Cabeçalhos de segurança aplicados por `functions/_middleware.js` (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy).
- Backup do banco: `D1_DATABASE_ID=<id> CLOUDFLARE_API_TOKEN=<token> pnpm db:backup`.
- Testes: `pnpm test:payments` (não faz cobranças reais). CI em `.github/workflows/ci.yml`.
