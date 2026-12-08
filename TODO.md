# TODO — Diniz Sitter

## Experiência pública
- [x] A home apresenta a marca Diniz Sitter, Mariana, serviços para cães, gatos e pássaros, Osasco, FAQ e contato.
- [x] O design usa rosa, creme e vinho, com responsividade para celular.
- [x] O fluxo calcula o valor por visita, permite vários horários no mesmo dia e cobra o valor integral.

## Agendamentos reais
- [x] O cliente envia nome, WhatsApp, nome/tipo do pet, serviço, data e horários para a API.
- [x] O horário fica segurado por 30 minutos enquanto o pagamento é concluído.
- [x] A reserva é persistida no Cloudflare D1 apenas depois do pagamento aprovado.
- [x] O cliente consulta e cancela as reservas confirmadas em `/meus-agendamentos`.
- [x] A confirmação mostra o QR Code PIX do Asaas no valor integral.

## Painel `/admin`
- [x] O admin exige senha e sessão HttpOnly assinada.
- [x] Mariana vê pré-reservas e reservas confirmadas e pode cancelar, confirmar pagamento manual e apagar.
- [x] A aba Financeiro testa `/v3/myAccount` e mostra o diagnóstico real do Asaas sem expor a chave.
- [x] A aba PIX guarda a chave alternativa cifrada no servidor.

## Publicação
- [x] O projeto é publicado pelo GitHub `Lfrazatto/Sitter-Diniz` conectado ao Cloudflare Pages.
- [x] O Pages usa `pnpm build`, publica `dist/public` e possui binding D1 `DB`.
- [ ] Mariana deve garantir a chave de Produção válida em `ASAAS_API_KEY` e o webhook cadastrado no Asaas.
