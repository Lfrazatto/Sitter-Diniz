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

## Fotos em depoimentos (bucket R2 `diniz-media`)

As fotos de depoimentos ficam no R2, nunca no código. Para ativar:

1. Cloudflare → **R2** → **Create bucket** → nome `diniz-media` (plano gratuito aceita). Opcional: outro bucket `diniz-media-preview` para previews.
2. Declare o binding: no painel, **Pages → projeto → Settings → Functions → R2 bucket bindings → Add → variable `MEDIA`, bucket `diniz-media`**. Ou descomente o bloco `[[r2_buckets]]` em `wrangler.toml` (ele vem comentado porque o Pages não publica se o bucket não existir). Outra opção pelo painel: **Pages → projeto → Settings → Functions → R2 bucket bindings → Add → variable `MEDIA`, bucket `diniz-media`**.
3. Faça um novo deploy (`git push` na `main`).

Sem o binding, o site funciona normalmente: o admin mostra o aviso "bucket R2 de fotos (binding MEDIA) ainda não está configurado" e o formulário público esconde o campo de foto ("Foto disponível em breve").

Limites do upload: `image/jpeg`, `image/png` ou `image/webp`, até 2 MB, 1 foto por depoimento; o nome do arquivo é um UUID gerado no servidor e a foto é servida em `/api/media/:chave`.

## Google Analytics 4

- Defina `VITE_GA_ID` (ex.: `G-XXXXXXX`) nas variáveis de build do Pages (Settings → Variables and secrets → **Production**, tipo texto). O ID é lido no build e vai para `<meta name="ds-ga-id">`; `GA_MEASUREMENT_ID` (servidor) também funciona.
- O gtag **não** é carregado antes da decisão do visitante. `consent default` é `denied`; ao clicar em "Aceitar estatísticas" o consent é atualizado e o script é injetado fora do caminho crítico. "Só o essencial" não carrega nada. "Preferências de cookies" (rodapé) reabre o banner.

## Domínio próprio e sitemap

- Defina `VITE_SITE_URL` (build) e `PUBLIC_SITE_URL` (servidor) com o domínio final, ex.: `https://dinizsitter.com.br`. Canonical, `og:url`, JSON-LD, `sitemap.xml` e `robots.txt` passam a usar esse endereço.
- Com `PRIMARY_DOMAIN` definido no servidor, o endereço `.pages.dev` redireciona em 301 para o domínio próprio.

## Conteúdo do site (admin)

Admin → **Conteúdo do site**: edita título e subtítulo do topo (início e Sobre a Mariana), história, destaque, cards de formação, aviso legal, rodapé e contatos. Gravado na tabela `site_content` do D1; a API pública é `/api/site-content` (GET). Se a API falhar, as páginas usam os textos padrão do código. "Restaurar padrão" apaga os textos salvos. Limite de 2.000 caracteres por campo.
