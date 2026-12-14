# TODO — Diniz Sitter

## Experiência pública
- [x] A home apresenta a marca Diniz Sitter, Mariana, serviços para cães, gatos e pássaros, Osasco, FAQ e contato.
- [x] O design usa rosa, creme e vinho, com responsividade para celular.
- [x] O fluxo calcula o valor por visita, permite vários horários no mesmo dia e cobra o valor integral.

## Agendamentos reais
- [x] O cliente envia nome, WhatsApp, nome/tipo do pet, serviço, data e horários para a API.
- [x] O horário fica segurado por 30 minutos enquanto o pagamento é concluído.
- [x] A pré-reserva é persistida no D1 na criação (hold de 30 min) e só vira confirmada após o pagamento validado no backend.
- [x] O cliente consulta e cancela as reservas confirmadas em `/meus-agendamentos`.
- [x] O checkout hospedado da InfinitePay processa Pix e cartão no valor integral.

## Painel `/admin`
- [x] O admin exige senha e sessão HttpOnly assinada.
- [x] Mariana vê pré-reservas e reservas confirmadas e pode cancelar, confirmar pagamento manual e apagar.
- [x] A aba Financeiro verifica handle, API Key, webhook e checklist da InfinitePay sem expor a chave.
- [x] A aba PIX guarda a chave alternativa cifrada no servidor.

## Publicação
- [x] O projeto é publicado pelo GitHub `Lfrazatto/Sitter-Diniz` conectado ao Cloudflare Pages.
- [x] O Pages usa `pnpm build`, publica `dist/public` e possui binding D1 `DB`.
- [ ] Mariana deve cadastrar `INFINITEPAY_HANDLE` (e, se possível, `INFINITEPAY_API_KEY`) nos secrets do Cloudflare Pages.

## Revisão técnica de dezembro/2026
- [x] CSP, HSTS, anti-clickjacking, nosniff, Referrer-Policy e Permissions-Policy em todas as respostas.
- [x] Login admin com comparação em tempo constante, bloqueio progressivo e auditoria.
- [x] Consulta de reservas sem listagem por telefone (token ou código + WhatsApp, sem PII).
- [x] Validação de janela de 120 dias, horário 7h–21h e resolução de corrida no mesmo horário (409).
- [x] Página 404 real, robots.txt, sitemap.xml, páginas de Privacidade e Termos.
- [x] Imagens WebP (6,8 MB → 520 KB), SEO por rota e remoção do selo de avaliação falso.
- [x] 29 testes, CI no GitHub Actions e script `pnpm db:backup`.
- [ ] Testar cobrança real de Pix e cartão e o webhook depois de configurar `INFINITEPAY_HANDLE`/`INFINITEPAY_API_KEY`.
- [ ] Configurar `RESEND_API_KEY`, `EMAIL_FROM` e `EMAIL_TO` para ativar os e-mails.
