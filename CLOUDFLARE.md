# Deploy no Cloudflare Pages

Este repositório publica automaticamente pelo Cloudflare Pages a partir da branch `main`.

- Comando de build: `pnpm build`
- Diretório publicado: `dist/public`
- Projeto Pages: `pet-amor`
- Rota administrativa: `/admin`

O ambiente de build do Cloudflare instala as dependências com pnpm; por isso não se deve executar um segundo `npm install` no comando de build.

Os segredos de sessão, cifragem e acesso do painel são mantidos como secrets do Cloudflare Pages; não devem ser adicionados ao repositório. Alterações nesses secrets entram em vigor no próximo deployment da branch `main`.

Toda alteração enviada para `main` dispara um novo deploy de produção.
