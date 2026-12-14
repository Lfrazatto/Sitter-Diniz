# Progresso da revisão (14/12/2026)

## Feito
- Segurança de reservas: GET por telefone removido; token individual (localStorage) ou código + WhatsApp; PATCH por token ou código+WhatsApp; resposta sem endereço/telefone (`publicBookingSummary`); rate limit 10/10min por IP em consultas e cancelamentos; auditoria `booking_lookup`, `booking_lookup_failed`, `booking_cancelled_customer`.
- Login admin: `passwordMatches` (HMAC tempo constante), 5 tentativas/15 min + bloqueio progressivo (1min→1h), limite global 30/h, auditoria login_failed/login_success/login_blocked/logout, cookie inalterado (HttpOnly/Secure/SameSite=Lax).
- `functions/_middleware.js`: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP; cache imutável para /assets.
- `functions/api/[[path]].js`: JSON 404 para rotas /api inexistentes.
- Agenda: validação 7h–21h, até 120 dias, resolução de corrida pós-INSERT (quem chegou depois perde e é liberado), expiração já existente, cancelamento libera horário.
- Pagamentos: `checkPayment` com 2 tentativas (400ms); estorno manual mantido.
- E-mails: `retryPendingEmails` (máx 5 tentativas) chamado no admin/email GET e payments GET; tabelas criadas idempotentemente.
- Painel: indicadores (pendentes, aprovados, falhas, análise, confirmadas, reembolsos), painel de reembolsos, filtros expired/refund_pending/refused.
- Performance: imagens WebP (6,8MB → 520KB), width/height, lazy, preconnect fontes; pets-home.webp 612x408; pets-atendidos.webp 1600x900; og-image.jpg 1200x630.
- SEO: title/description/OG/JSON-LD no index.html, useSeo por rota, robots.txt, sitemap.xml, _redirects, 404.html, página 404 SPA em português.
- LGPD: /politica-de-privacidade e /termos-de-uso (Legal.tsx), links no rodapé e consentimento na etapa 3.
- Acessibilidade: zoom liberado (sem maximum-scale), skip-link, foco visível, aria-pressed/expanded, role=alert, fontes mínimas maiores, selo falso "★★★★★ 5.0" removido.
- Banco: migration 0006 (rate_limits + índices), schema.sql atualizado, scripts/backup-d1.mjs + `pnpm db:backup`.
- Testes: tests/security.test.mjs (13 casos) somando 29 no total; CI .github/workflows/ci.yml (tsc, node --check, testes, build, varredura de segredos).

## Pendente
1. Calcular sha256 do JSON-LD em dist/public/index.html e adicionar ao script-src do CSP.
2. `node --test tests/*.test.mjs`, tsc, build.
3. Commit/push, aguardar Pages, verificar produção (headers, 404 JSON, robots/sitemap, páginas legais, reserva 201 + consulta protegida + checkout 503, console sem erros CSP).
4. Avaliar tornar o repositório privado (gh repo edit) e testar deploy; reverter se falhar.
5. Relatório final ao usuário (seções 14 do pedido).
