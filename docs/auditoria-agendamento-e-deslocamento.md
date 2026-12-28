# Auditoria do agendamento e plano para deslocamento

O site existente pode receber o filtro de disponibilidade sem reconstrução. A integração de geolocalização e custo dinâmico não deve entrar em produção nesta etapa: faltam credenciais autorizadas e uma regra comercial compatível com os preços que já foram aprovados.

## Diagnóstico do site atual

A auditoria foi feita no repositório `/home/ubuntu/Sitter-Diniz`, branch `main`, commit `17fdc63`. O projeto usa React, TypeScript e Vite no frontend, com rotas por Wouter. As páginas do site ficam em `client/src`; o agendamento está em `client/src/components/booking/BookingWizard.tsx` e os estilos responsivos em `client/src/booking.css` e `client/src/index.css`.

O backend é formado por Cloudflare Pages Functions. O banco é o D1 existente `diniz-sitter-prod`; o bucket R2 `diniz-media` guarda mídia. O esquema SQL tem reservas, pagamentos, notificações, avaliações, configurações privadas e limites de requisição. Nenhuma consulta, alteração ou migração foi executada no D1 de produção nesta auditoria.

O cadastro avulso pede dados da pessoa, do pet e endereço. A consulta ViaCEP preenche campos do endereço pelo CEP; os demais campos são informados manualmente. O app valida campos no navegador e o endpoint valida novamente no servidor. A chave de pagamento não é necessária para criar uma pré-reserva; o checkout existente usa InfinitePay, e a confirmação automática depende da validação do pagamento. O painel já oferece login protegido, agenda, reservas, serviços, preços, pagamentos, e-mail e conteúdo do site.

A taxa avulsa está configurada em R$ 50 por visita e é recalculada no backend. A tabela fixa atual de pacotes contempla cinco serviços, com preços de uma a quatro semanas; a locomoção está inclusa. Pacotes são pedidos pelo WhatsApp para combinar horários. Eles não reservam horários nem iniciam checkout. Esses valores e fluxos serão preservados.

### O problema da disponibilidade

O endpoint `/api/availability?date=...&duration=...` calcula capacidade consultando no D1 reservas confirmadas, em análise e holds ainda válidos. A consulta considera duração e sobreposição entre visitas; inícios de reserva com IDs de serviço desconhecidos usam, de forma conservadora, a maior duração aceita pelo endpoint (120 minutos). O endpoint de reserva também rejeita sobreposição dentro do pedido e com reservas existentes. Essa validação final no servidor continua sendo a fonte de verdade.

Antes desta alteração, o calendário avulso permitia selecionar dias sem capacidade para a frequência escolhida, e o calendário de pacote não consultava a agenda. Pacotes também não criavam reserva: a Mariana confirma as datas e combina horários pelo WhatsApp.

Foi adicionada consulta em lote de até 31 dias por chamada, sem alterar o D1 de produção. A consulta aplica duração e frequência, calcula o máximo de visitas não sobrepostas e retorna somente agregados por data. A modalidade padrão mantém domingos fechados; `schedule=package` habilita domingo das 08h às 15h, igual ao sábado. Dias sem capacidade suficiente, não consultados ou com erro ficam indisponíveis. O pedido continua sem hold/checkout e depende de confirmação humana.

## Implementação do filtro de disponibilidade

O endpoint `/api/availability` aceita intervalo inclusivo de até 31 dias, duração validada e frequência necessária de 1 a 6 visitas. A resposta agrega capacidade por data sem dados pessoais. Para reservas existentes, a duração é reconstruída do catálogo atual por serviço; quando o serviço não é conhecido, usa-se 120 minutos para evitar superestimar a capacidade. Sem D1 ou com erro, não anuncia disponibilidade. O endpoint diário também falha fechado.

No agendamento avulso, o mês visível é consultado e a data só é selecionável se comportar o número de visitas pedido sem sobreposição, considerando a duração máxima dos serviços escolhidos e reservas ativas. Os inícios que cruzam uma visita ocupada não são oferecidos; a interface e o servidor também rejeitam horários do mesmo pedido que se sobrepõem. Domingo permanece fechado para avulsos.

Nos pacotes, o intervalo escolhido (até 28 dias) consulta a agenda em modo específico e pode incluir domingos das 08h às 15h, seguindo o horário de sábado. Só datas com capacidade não sobreposta para a frequência/duração aparecem como disponíveis. Erro de API/D1 limpa a seleção e bloqueia o envio. O pedido segue pelo WhatsApp, sem hold nem checkout; a disponibilidade é preliminar e Mariana confirma datas/horários antes de qualquer pagamento.

**Decisão comercial registrada:** a responsável autorizou domingos para pacotes e confirmou a janela de sábado, 08h–15h. Essa exceção é package-only; o agendamento avulso continua fechado aos domingos. A oferta permanece em 14 visitas por semana (2 por dia durante 7 dias), com valores numéricos e locomoção inclusa inalterados. O preço fixo só aparece quando todas as datas do período têm capacidade e estão selecionadas; seleções parciais ou frequências diferentes seguem para orçamento manual.

## Auditoria de geolocalização e custos

O fluxo existente não geocodifica endereços, calcula rotas viárias, compara transportes ou estima taxa por quilometragem. ViaCEP preenche informações postais; não fornece coordenadas nem rota. Também não existe uma seção de deslocamento no admin. A especificação informa um endereço de origem residencial, mas esse endereço não está no site nem no esquema atual. Ele não será exposto publicamente.

A arquitetura futura pode usar um adaptador privado de provedor com operações de geocodificação e rota. O backend chamaria ida e volta em separado e apresentaria distância, duração, provedor e horário de consulta. O frontend não receberia chave de API. A origem ficaria em `private_settings`, já criptografado; eventual chave seria um segredo do Cloudflare Pages. Um cache só seria implementado conforme os termos do provedor e com prazo de expiração explícito.

| Opção | Limite e preço oficial consultado | Condições e adequação |
|---|---|---|
| Google Routes e Geocoding | Routes Essentials: 10.000 eventos mensais sem cobrança; depois US$ 5 por 1.000 na primeira faixa. Routes Pro: 5.000 sem cobrança; depois US$ 10 por 1.000. Geocoding Essentials: 10.000 sem cobrança; depois US$ 5 por 1.000. [1] [2] [3] | Exige faturamento habilitado e chave. Recursos com tráfego podem entrar no SKU Pro. As coordenadas de Routes/Geocoding podem ser guardadas temporariamente por até 30 dias; há exceções restritas para dados de Geocoding ligados ao mesmo usuário. [4] [5] |
| Mapbox Directions e Geocoding | Directions: 100.000 solicitações/mês sem cobrança; primeira faixa posterior a US$ 2 por 1.000. Geocoding temporário: 100.000/mês sem cobrança, depois US$ 0,75 por 1.000. Geocoding permanente: sem franquia grátis, a partir de US$ 5 por 1.000. [6] | Geocoding temporário não permite armazenar os resultados. Geocoding permanente cobra desde a primeira solicitação. A política aplicável à retenção precisa ser conferida para a escolha final. [6] |
| openrouteservice | Standard gratuito: Directions V2 2.000/dia e 40/min; Geocoding 3.000/dia e 100/min. Há limites adicionais de distância e opções por endpoint. [7] [8] | Requer conta e chave. É a alternativa de menor custo publicado para um primeiro piloto, mas a página consultada não publica preço excedente ou SLA. Confirmar termos de dados pessoais antes de enviar endereço residencial. |
| GraphHopper | Free: 500 créditos/dia apenas para uso não comercial. Basic: € 69/mês e 5.000 créditos/dia. Standard: € 199/mês. Premium: € 479/mês. [9] | O plano gratuito não serve ao site comercial. Os três planos pagos exigem custo mensal e chave. |
| OSRM demo | O projeto não publica tarifa de API para o servidor demo. [10] | O acesso pode ser retirado sem aviso e não há garantia de qualidade ou disponibilidade. Uso comercial exige app público, atribuição e ausência de paywall; não é uma dependência apropriada para precificar reservas. |
| Nominatim público | Limite de uma requisição por segundo por aplicação; não há SLA comercial. [11] | Proíbe autocomplete e consultas sistemáticas. Pede cache e identificação da aplicação. A política alerta contra envio de dados pessoais ou confidenciais. Não enviar endereço residencial nem usá-lo como geocodificador de produção. |
| HERE | A página oficial permite iniciar conta gratuita ou falar com vendas, mas não traz tabela numérica de preços ou limites na página consultada. [12] | Não há base para estimar custo sem confirmar plano. |

Nenhuma opção foi ativada e nenhuma chave foi criada. Google é a opção com documentação mais clara de preço e restrições de retenção, mas exige billing. openrouteservice publica quotas gratuitas mais amplas para uso inicial, mas é necessário confirmar termos, proteção de dados e suporte do plano. A escolha final depende da autorização de conta/chave e da avaliação de privacidade; o código deve permitir trocar o provedor.

### Transporte e regra comercial

A API oficial de estimativas da Uber exige aprovação para acesso. Os termos proíbem usar a API para comparar preços da Uber com serviços concorrentes. A API de viagens para convidados requer OAuth com escopo `guests.trips`. Não há autorização nem credencial no projeto. [13] [14]

A documentação da 99 encontrada é corporativa e exige token/API de empresa, solicitado à equipe responsável ou ao gerente de conta. Não há uma API pública confirmada para estimativas em qualquer site consumidor. [15] [16] Moto por aplicativo também não tem uma integração autorizada disponível no projeto. Nenhuma dessas modalidades pode exibir preço ou disponibilidade como se fosse dado real.

O Diário Oficial de Osasco publicou o Decreto Municipal 15.048/2026. Ele fixa bandeirada de R$ 6,55, quilômetro da bandeira I em R$ 4,80, quilômetro da bandeira II em R$ 6,72, hora parada em R$ 55 e adicional de bagagem em R$ 3,60. Para corridas de Osasco à Capital e a outras cidades da Grande São Paulo, prevê acréscimo de retorno de 50%, com exceção dos retornos de passageiros ao Município de Osasco. [17] Esses parâmetros definem tarifa regulamentada de táxi, não preço de Uber/99 nem o custo de deslocamento da Mariana. A fórmula exata precisa de validação operacional antes de virar orçamento automático.

A pendência comercial restante é distinta da regra de agenda já aprovada: a especificação pede custo variável por rota e visita, enquanto a cobrança atual mantém taxa avulsa fixa de R$ 50 e locomoção inclusa nos pacotes. Aplicar rota, margem ou adicionais mudaria a cobrança; por isso, o cálculo dinâmico segue fora desta publicação. A regra 14 versus 12 visitas foi resolvida: pacote contempla 14 visitas em sete dias, com domingos das 08h às 15h; avulsos continuam fechados aos domingos. O preço fixo só é exibido para cobertura integral disponível de duas visitas por dia. Antes de integrar custo dinâmico, ainda será necessário decidir se a estimativa será apenas informativa no admin ou se substituirá a taxa avulsa fixa, além de preservar o tratamento comercial dos pacotes.

## Plano de implementação por fases

1. **Auditoria e plano:** concluídos. Foram lidos o frontend, as Pages Functions, o D1 schema, os endpoints de configurações e o painel. Não houve acesso ao banco de produção.
2. **Disponibilidade:** implementada e publicada no commit `b17ed6f`. Endpoint em lote limitado a 31 dias; calendário avulso e pacote filtrados por visitas não sobrepostas e duração. Domingo 08h–15h é habilitado somente no modo pacote; avulso permanece fechado. Erros falham fechado. Valores, locomoção inclusa e pedido por WhatsApp foram preservados.
3. **Geolocalização e rota:** após escolha de provedor e disponibilização de chave autorizada, criar adaptadores no backend, validar endereços sem aceitar aproximações como exatas, calcular ida e volta separadamente e aplicar cache conforme termos. Configuração sugerida: segredo `MAPS_API_KEY` em Cloudflare Pages; provedor selecionado por `MAPS_PROVIDER`; endereço de origem em configuração privada do admin. Esses nomes são propostas, não credenciais existentes.
4. **Custos e admin:** implementar só após decisão comercial. Preservar o snapshot de preço da reserva. Separar cálculo de rota, estimativa de táxi e custo efetivamente cobrado; exibir a fonte e a hora do cálculo. Uber/99 só podem entrar com aprovação e credenciais. Tarifas de táxi precisam de fórmula validada.
5. **Testes:** `pnpm check` passou; `pnpm test` passou (8 testes); `pnpm test:payments` passou (91 testes, incluindo D1 em memória); `pnpm build`, `node --check` nas Pages Functions e `git diff --check` passaram. Os testes incluem capacidade por duração/intervalos, conflito entre reservas, domingo package-only 08h–15h, domingo avulso fechado, holds ativos/expirados, consulta em lote e falha sem D1. Nenhum pagamento real foi executado. O build mantém os avisos existentes de `VITE_GA_ID` ausente e `/api/platform/config.js` sem `type="module"`.
6. **Prévia visual e publicação:** a prévia Vite foi inspecionada em viewport móvel de 390×844 px nos fluxos de pacote e avulso; calendário e documento não apresentaram overflow horizontal, e não houve erros de console. Como Vite estático não executa Pages Functions, as chamadas de disponibilidade falharam de modo fechado (datas indisponíveis e envio bloqueado); a capacidade positiva é coberta pelos testes com D1 em memória, não por consulta ao D1 de produção. A PR #1 foi integrada em `main` no commit `b17ed6f`; CI final e check Cloudflare Pages concluíram com sucesso. `https://pet-amor.pages.dev/` respondeu HTTP 200, e o bundle publicado do `BookingWizard` corresponde byte a byte à build validada. Nenhum D1/R2 de produção, segredo ou pagamento real foi consultado/alterado.
7. **Documentação:** este relatório registra escopo, regra comercial, resultados e limitações. Nenhuma API de geocodificação, rotas ou transporte foi ativada; seus custos e dependências permanecem conforme a auditoria acima.

## Fontes

[1]: https://developers.google.com/maps/billing-and-pricing/pricing "Google Maps Platform pricing"
[2]: https://developers.google.com/maps/documentation/routes/usage-and-billing "Routes API usage and billing"
[3]: https://developers.google.com/maps/documentation/geocoding/usage-and-billing "Geocoding API usage and billing"
[4]: https://developers.google.com/maps/documentation/geocoding/policies "Geocoding API policies"
[5]: https://cloud.google.com/maps-platform/terms/maps-service-terms "Google Maps Platform service-specific terms"
[6]: https://www.mapbox.com/pricing "Mapbox pricing"
[7]: https://openrouteservice.org/plans/ "openrouteservice plans"
[8]: https://giscience.github.io/openrouteservice/hosted-api-restrictions/ "openrouteservice hosted API restrictions"
[9]: https://www.graphhopper.com/pricing/ "GraphHopper pricing"
[10]: https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy "Project OSRM API usage policy"
[11]: https://operations.osmfoundation.org/policies/nominatim/ "Nominatim usage policy"
[12]: https://www.here.com/get-started/pricing "HERE pricing"
[13]: https://developer.uber.com/docs/v1-estimates-price "Uber Price Estimates API"
[14]: https://developer.uber.com/docs/guest-rides/references/api/v1/guest-trips-estimates-post "Uber Guest Rides Estimates API"
[15]: https://github.com/99Taxis/corp-api-v2-documentation "99 Corporate API documentation"
[16]: https://99app.com/ajuda/empresa/como-solicitar/ "99 Empresas — solicitar API"
[17]: https://osasco.sp.gov.br/wp-content/uploads/2026/03/iomo-2976.pdf "Imprensa Oficial de Osasco, edição 2976, decreto 15.048"
