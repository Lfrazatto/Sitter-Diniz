# Progresso — Evolução Diniz Sitter (prompt de 15/12/2026)

Fonte: /home/ubuntu/upload/pasted_content_5.txt (projeto completo, fases A–D).
Site: https://pet-amor.pages.dev · repo /home/ubuntu/Sitter-Diniz · base: 3580a8e.
Produção D1 NÃO acessível por API (token sem D1); alterações de banco via SQL idempotente no runtime + migrations no repo. Senha admin desconhecida; ações administrativas são entregues como ferramentas no painel para a Mariana executar.

## Decisões e fatos do código
- Horários atuais do wizard: 08:00–11:30 e 14:00–19:00 (19 slots), sábado e domingo iguais; backend aceita 07:00–21:00 (divergência).
- Público diz 7h–21h; JSON-LD priceRange R$20–54 e abre 08:00–21:00 (errado; mínimo real R$30).
- Serviços com categoria repetida "Atendimentos": viagem, pos, fluido.
- Home atual: hero, métricas, 8 serviços, espécies, processo, sobre, diferenciais, confiança, wizard, (meus agendamentos), FAQ, contato. Wizard ~y=4887 desktop e ~y=9096 mobile.
- /meus-agendamentos usa Home (hero + wizard + área no fim) → criar página dedicada.
- Admin é monólito em client/src/pages/Admin.tsx (linhas longas), tabs: visao, reservas, pagamentos, clientes, servicos, email, seguranca (verificar).
- Backend: functions/api/bookings.js POST valida 7h–21h; GET aceita token, code+phone (rateLimit 10/10min) ou date (busy).
- Admin login: rate limit 5/15min + global, audit log, cookie sessão (SESSION_SECRET). Sem 2FA.
- Email: functions/api/_email.js (Resend, scheduleEmailEvent, EMAIL_EVENTS: new_booking, booking_confirmed, booking_cancelled, booking_changed, payment_confirmed, payment_pending, payment_failed, payment_refunded, refund_reminder_24h/72h). Notificações atuais vão para EMAIL_TO (admin).
- D1 schema: bookings (sem email/pet_profile/completed), payment_transactions, admin_audit, notification_events/settings, rate_limits, private_settings.
- R2 não configurado (nenhum binding visível); uploads de fotos devem degradar com aviso até a Mariana criar bucket MEDIA.
- CSS: site.css novo + booking.css; resumo sticky em .bk-summary (checar top no mobile).
- Build: pnpm exec vite build → dist/public; testes node --test tests/*.test.mjs (33); deploy push main (~40s).

## Regras de agenda aprovadas (obrigatórias)
- Domingo fechado (frontend, backend, calendário, admin, schema, e-mails).
- Seg–sex: início 08:00; encerramento mantido 19:00 (slots atuais). Almoço 11:30–14:00 sem slots.
- Sábado: início 08:00; último INÍCIO 15:00 (slots 08:00–11:30 e 14:00–15:00).
- Centralizar em functions/api/_availability.js; GET /api/availability?date= devolve rules, closed, slots, bookedTimes; POST revalida.
- Domingos futuros: admin lista e cancela em lote com auditoria + e-mail; NÃO apagar; pagos → refund_pending e sinalização.

## Plano de implementação
A. Agenda central + frontend (calendar/TimeSlots/wizard) + textos/horas/JSON-LD + admin "Domingos" + testes unitários.
B. Página Minhas Reservas dedicada; Home com 4 serviços + CTA; wizard após "Como funciona"; barra fixa mobile + WhatsApp float; resumo mobile; alvos 44px.
C. Avaliações/Galeria: tabelas reviews/gallery (ensure runtime), APIs públicas e admin, página /avaliacoes com formulário, lightbox, estados vazios reais, R2 opcional (MEDIA), moderação no painel.
D. Ficha completa do pet (JSON em bookings.pet_profile_json) + e-mail do tutor + e-mail de confirmação + convite de avaliação ao concluir; docs legais (chaves, emergência, cancelamento); cobertura "Osasco e região" sem prometer bairros.
E. Páginas de serviço /servicos/:slug, schemas Service/Offer/FAQ/Breadcrumb, sitemap, prerender pós-build (HTML inicial com conteúdo), srcset hero, acessibilidade.
F. Analytics com consentimento (GA_MEASUREMENT_ID via settings), 2FA opcional TOTP, relatório de visita + link privado, área do cliente, docs domínio próprio, relatório final em tabela.

## Pendências que exigem a Mariana
- Confirmar bairros/cidades atendidos e taxas (não publicar sem confirmação).
- Criar bucket R2 MEDIA + binding para fotos.
- Informar GA4 ID (se quiser analytics real).
- Aprovar novos serviços/pacotes (não ativar).
- Domínio próprio (comprar/configurar DNS).
- Perfil Google (criar/verificar).
- Certificado de Auxiliar Veterinária (publicar só com documento).
- Confirmar fechamento seg–sex (usado 19:00 conforme agenda atual).
