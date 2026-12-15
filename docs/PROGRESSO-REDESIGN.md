# Redesign premium do agendamento — notas de trabalho

## Contexto
- Prompt do usuário: /home/ubuntu/upload/pasted_content_3.txt (14 seções). Preservar vinho/rosa/creme, tipografia Fraunces + DM Sans, preços vindos de /api/settings, regras de agenda (até 6 horários, hold 30 min, validação no backend), integração InfinitePay.
- Estado: site em produção pet-amor.pages.dev, repo /home/ubuntu/Sitter-Diniz, deploy automático ao push em main.
- Wizard atual está em client/src/pages/Home.tsx (417 linhas), passos 1..5 (1 serviços, 2 data/horários, 3 dados, 4 pagamento, 5 sucesso). "Minhas reservas" fica na mesma página (lookup por token/código+WhatsApp).
- Estilos em client/src/index.css (arquivo grande, uma linha por bloco). Tokens: --wine #7b334b, --blush #f8e6e4, --rose #eeb8b4, --cream #fffaf7, --ink #392b2d, --muted #866f70, --line #ead8d4, --green #527b66.
- Serviços carregados de /api/settings (defaultServices em Home.tsx, com desc/tag/duration). Preços NUNCA fixos no frontend quando vierem do banco.
- API: POST /api/bookings {customerName, phone, petName, petType, services[], date, times[], address{cep,state,city,neighborhood,street,number,complement,reference}} → 201 {hold{token, expiresAt, holdMinutes, serviceLabel, date, times, totalCents, gatewayConfigured, provider}}; 409 slot_conflict; 400 validações.
- POST /api/payments {token, method: PIX|CREDIT_CARD} → 201 {transaction{checkoutUrl,...}} ou 503 payment_unavailable.
- GET /api/payments?token=... → status da transação; GET /api/bookings?token=... → reserva.
- ViaCEP: https://viacep.com.br/ws/{cep}/json/ (CSP connect-src já permite).

## Plano de implementação
1. Novos componentes em client/src/components/booking/:
   - BookingWizard.tsx (orquestra passos 1-4 + estados)
   - ProgressSteps.tsx (barra animada, aria-current)
   - ServiceCard.tsx (ícone, nome, desc, preço, duração, adicionar/remover, estado selected)
   - AnimatedMoney.tsx (tween com requestAnimationFrame, respeita prefers-reduced-motion, centavos)
   - BookingSummary.tsx (painel fixo desktop / acordeão mobile; serviços, visitas, duração, valor/visita, horários, total)
   - BookingCalendar.tsx (mês navegável, dias disponíveis/indisponíveis, destaque, transição)
   - TimeSlots.tsx (livres/selecionados/ocupados, máx. 6)
   - FormField.tsx (label flutuante, erro próximo, máscaras WhatsApp/CEP)
   - SuccessScreen.tsx (check animado + patinhas), StatusScreen.tsx (pendente/recusado/expirado/erro)
2. Substituir a seção de agendamento em Home.tsx pelo BookingWizard, mantendo lookup e resto da página.
3. CSS novo em client/src/booking.css (importar no index.css ou main.tsx), animações transform/opacity, prefers-reduced-motion, breakpoints 700/900.
4. Testes: build + Playwright (fluxo completo mobile/desktop), sem erros de console; depois push e validar produção.

## Pendências
- Descobrir como os horários são carregados hoje (grep availability/slots em Home.tsx).
- Após implementar: relatório final com melhorias, animações, componentes, testes, problemas e o que ficou inalterado.
