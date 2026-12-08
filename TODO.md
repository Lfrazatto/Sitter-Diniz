# TODO — Pet Amor

## Prévia pública navegável
- [ ] A home apresenta a proposta “Seu pet merece cuidado, mesmo quando você estiver longe!”, formação como Auxiliar Veterinária, diferenciais, serviços, dúvidas, contato e região Osasco–SP.
- [ ] O design usa rosa-claro, rosa pastel, vinho, branco, bordas arredondadas, fotos/ilustrações de pets e responsividade para celular.
- [ ] A navegação contém Início, Serviços, Agendamento, Sobre mim, Dúvidas frequentes, Contato e CTA “Agendar um serviço”.

## Agendamento e cálculo
- [ ] O cliente escolhe visita viagem (R$ 49), pós-operatório (R$ 54), fluído (R$ 20) ou banho (R$ 20), com quantidade e resumo atualizado.
- [ ] O fluxo mostra etapas curtas: serviço, data/horário, dados do tutor e confirmação.
- [ ] O resumo apresenta serviço, quantidade, duração, valor total, sinal de 30% e formas de pagamento configuráveis.
- [ ] A agenda exibe horários de 08:00 a 21:00 com estados disponível, reservado, indisponível e selecionado.

## Área administrativa
- [ ] O painel mostra agenda do dia, próximos atendimentos, faturamento previsto e pendências.
- [ ] A administradora pode revisar preços e duração dos serviços, bloquear horários/dias e revisar reservas.
- [ ] Existe uma aba financeira que não pede dados bancários em texto aberto nem os expõe no navegador.
- [ ] A configuração PIX orienta a conexão a um provedor e deixa o QR Code real para uma integração server-side com webhook.

## Infraestrutura
- [ ] O projeto usa servidor e banco gerenciados, com rotas preparadas para persistência e autenticação.
- [ ] O projeto não é publicado automaticamente neste trabalho; o próximo passo de publicação será via GitHub conectado ao Cloudflare, mediante configuração explícita.
