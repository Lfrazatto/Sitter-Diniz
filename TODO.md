# TODO — Diniz Sitter

## Experiência pública
- [x] A home apresenta a marca Diniz Sitter, Mariana, serviços para cães, gatos e pássaros, Osasco, FAQ e contato.
- [x] O design usa rosa, creme e vinho, com responsividade para celular.
- [x] O fluxo calcula serviços, quantidade, duração, total e sinal de 30%.

## Agendamentos reais
- [x] O cliente envia nome, WhatsApp, nome/tipo do pet, serviço, data e horário para a API.
- [x] A reserva é persistida no Cloudflare D1 com código único e bloqueio de conflito no mesmo horário.
- [x] O cliente consulta e cancela usando código e WhatsApp em `/meus-agendamentos`.
- [x] A confirmação mostra QR Code PIX e copia-e-cola quando a Mariana configura a chave.

## Painel `/admin`
- [x] O admin exige senha e sessão HttpOnly assinada.
- [x] Mariana vê reservas reais e pode cancelar ou marcar o sinal como pago.
- [x] A aba PIX aceita chave, tipo, recebedor e cidade; a chave é cifrada no servidor e só retorna mascarada.
- [x] O painel informa que a confirmação automática exigirá webhook de provedor; não finge confirmação bancária.

## Publicação
- [x] O projeto permanece publicado pelo GitHub `Lfrazatto/Sitter-Diniz` conectado ao Cloudflare Pages.
- [x] O Pages usa `pnpm build`, publica `dist/public` e possui binding D1 `DB`.
- [ ] Mariana deve entrar em `/admin` com a senha inicial e cadastrar a chave PIX real da conta que receberá os sinais.
