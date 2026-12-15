# Progresso da fase (15/12/2026)

## Concluído e publicado
- Bloco 1 (commit 0bfb3ae): serviço Alimentação arquivado, 7 serviços, horário até 20h, último início = fechamento − duração, sábado 8h–15h, textos/JSON-LD/e-mails/testes atualizados.
- Bloco 2 (b5a2369): header/menu agrupado, home enxuta (7.997 px no mobile), /sobre-a-mariana com placeholders [A PREENCHER], Person JSON-LD, sitemap.
- Bloco 3 (4fcf764): banner na 1ª visita, Consent Mode v2, GA4 só após aceite, revogação com remoção de _ga*, page_view SPA, eventos do funil, ficha do pet ampliada e LGPD.
- Bloco 5 (83f83c1): CTA de 60 px, avaliações legíveis (18 px), lightbox com contador/swipe, moderação com editar/destacar, AggregateRating real.
- Bloco 6 (commit acima): bairros, schemas, alvos de 44 px, 2FA opcional, log com IP, domínio preparado.

## Pendências
- Bloco 4 (performance): medir Lighthouse mobile/desktop no site publicado, avaliar JS inicial (chunk principal ~157 kB gzip → meta 120 kB), srcset do hero 640/960/1280, AVIF/WebP, prerender/noscript das rotas públicas, content-visibility.
- Relatório antes/depois, checklist item a item e pasta de capturas para entrega.
- 2FA só entra em uso depois de configurar ADMIN_TOTP_SECRET no Cloudflare (base32).
- Domínio: configurar PRIMARY_DOMAIN e VITE_SITE_URL quando dinizsitter.com.br estiver apontado.
- Conteúdo: substituir os [A PREENCHER] da página da Mariana; cadastrar depoimentos/fotos reais.
