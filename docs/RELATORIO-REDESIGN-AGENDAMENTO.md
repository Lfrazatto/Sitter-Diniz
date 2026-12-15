# Relatório — Redesign premium do agendamento (Diniz Sitter)

Publicado em produção em https://pet-amor.pages.dev (commits `34a357f` e `9bdffe6`, branch `main`).
Escopo: apenas a experiência de agendamento (etapas 1 a 4 + confirmação), o restante do site, o painel, os preços, as regras da agenda e a integração InfinitePay ficaram como estavam.

## Capturas

![Etapa 1 — serviços](prints/agendamento-servicos.png)

![Etapa 2 — data e horários](prints/agendamento-data-horarios.png)

![Confirmação](prints/agendamento-sucesso.png)

## O que mudou na experiência

O wizard deixou de ser uma lista vertical dentro de um cartão único e passou a ter uma estrutura de duas colunas no desktop: o formulário à esquerda e um resumo do pedido sempre visível à direita. No celular, esse resumo vira uma barra compacta que fica presa abaixo do menu, abre e fecha com um toque e acompanha a rolagem.

A barra de etapas agora tem quatro passos nomeados (Serviços, Data e horários, Seus dados, Pagamento), com preenchimento animado da linha entre eles, círculo de conclusão com check e possibilidade de voltar clicando em uma etapa já concluída. A cada troca de etapa o conteúdo entra com um fade/slide curto, o foco do teclado vai para o título da etapa e o leitor de tela anuncia "Etapa X de 4".

Os serviços são cartões interativos com ícone, etiqueta, nome, descrição curta, duração e preço por visita. O cartão inteiro é o botão: adiciona e remove com `aria-pressed`, borda vinho, fundo rosado e um "check" no canto quando selecionado. O valor por visita aparece animado logo abaixo.

Na etapa de data e horários, o campo `input type=date` foi substituído por um calendário mensal com navegação de mês, dias passados e além de 120 dias desabilitados, dia atual marcado e dia escolhido em vinho. Os horários viraram uma grade com três estados visuais (disponível, selecionado e reservado), contador "x/6", botão "Limpar", aviso quando se tenta o sétimo horário e esqueleto de carregamento enquanto a agenda responde.

O formulário foi dividido em três blocos (Responsável, Endereço do atendimento, Sobre o pet), com máscara de WhatsApp e CEP, preenchimento automático pelo ViaCEP preservado, mensagens de erro logo abaixo do campo, borda vermelha, `aria-invalid`, foco automático no primeiro campo com problema e um resumo antes de enviar.

O pagamento ganhou cartões grandes para Pix e cartão de crédito, com descrição, ícone, estado de carregamento individual (sem clique duplo) e a contagem regressiva do hold de 30 minutos em destaque. Quando o backend responde, aparecem os estados de cobrança pendente, recusada e expirada, cada um com ações próprias (verificar agora, tentar novamente, reabrir checkout, fazer novo agendamento).

A confirmação tem check desenhado por SVG, patinhas discretas flutuando, código da reserva, pet, serviços, data, horários e valor pago, além do aviso de guardar o código.

## Animações e microinterações

Todas usam `transform` e `opacity` para não pesar no layout: transição das etapas, preenchimento da barra de progresso, troca de mês do calendário, valores monetários animados por `requestAnimationFrame` (com easing e respeito a `prefers-reduced-motion`), hover elevando levemente cartões, botões e horários, chevron do resumo girando, desenho do check e das patinhas na tela final. O contador do hold atualiza a cada segundo.

## Acessibilidade

Foco visível em todos os controles (contorno de 3 px), navegação completa por teclado, `aria-pressed` nos cartões de serviço e horários, `aria-current` no calendário e na etapa atual, `aria-live` nos avisos, contadores e anúncio de etapa, erros com `role="alert"` ligados ao campo por `aria-describedby`, textos alternativos e ícones decorativos com `aria-hidden`. Os textos auxiliares pequenos foram escurecidos para passar de 4,5:1 de contraste (os tons anteriores ficavam entre 2,1 e 4,3). Com `prefers-reduced-motion`, as animações são praticamente desligadas.

## Responsividade

Testado em 390 px, 1280 px e durante a validação em produção: sem rolagem horizontal (`scrollWidth` igual à largura da janela em todas as rotas). Em telas menores os cartões de serviço, o calendário e os horários se empilham, os rótulos da barra de progresso dão lugar aos números, o selo "ambiente seguro" some para liberar espaço e o resumo fica compacto.

## O que permaneceu inalterado

| Item | Situação |
| --- | --- |
| Preços e duração | Vêm de `/api/settings` (catálogo do D1). Em produção, o wizard mostrou Fluido terapia R$ 30,00 e Banho R$ 40,00, diferentes dos padrões do código, provando que o banco manda. |
| Regras da agenda | Até 6 horários por dia, janela de 7h às 21h, reservas até 120 dias, mínimo de amanhã, horários ocupados bloqueados e conflito revalidado no backend (409 devolve o usuário à etapa 2 com a mensagem do servidor). |
| Hold de 30 minutos | Mantido e exibido na nova interface. |
| Pagamento | InfinitePay segue como único processador; o checkout continua sendo aberto pelo backend e a confirmação só acontece quando o backend valida a transação. Nada de cartão no site. |
| ViaCEP | Mesma consulta pública, agora com indicador de "buscando/preenchido". |
| Backend e banco | Nenhuma função, tabela ou regra alterada. |
| Demais páginas | Início (resto da página), Serviços, páginas legais, 404, Admin, Minhas reservas e retorno do checkout continuam com o mesmo visual e comportamento. |
| Identidade | Vinho, rosa e creme, Fraunces e DM Sans, logo e imagens originais. |

## Componentes novos

`client/src/components/booking/BookingWizard.tsx` (orquestra etapas, validação, hold e pagamento), `ProgressSteps.tsx`, `ServiceCard.tsx`, `BookingCalendar.tsx`, `TimeSlots.tsx`, `SummaryPanel.tsx`, `AnimatedMoney.tsx` e `ui.tsx` (campo com erro, avisos e painéis de estado). Apoio em `client/src/lib/booking.ts` (tipos, preços padrão, máscaras, datas e armazenamento local) e estilos em `client/src/booking.css`. `Home.tsx` caiu de 417 para cerca de 190 linhas, ficando só com a página e a consulta "Minhas reservas".

## Testes executados

| Teste | Resultado |
| --- | --- |
| `node --test tests/*.test.mjs` | 33/33 passando |
| `npx tsc --noEmit` e `vite build` | sem erros |
| Playwright local, desktop e celular | fluxo das 4 etapas, seleção/deseleção de serviços, dois horários, total recalculado, validação com 9 erros e foco no primeiro campo, máscaras, resumo, sem erros de console |
| Estados simulados | pagamento pendente, recusado, sucesso (código, detalhes e valor), expirado (sem botões de pagamento) |
| Bordas | limite de 6 horários com aviso, conflito 409 devolvendo à etapa 2, foco visível de 3 px por teclado |
| Rotas do site (local e produção) | 6 rotas em 390 e 1280 px, status 200, sem erros de console, sem rolagem horizontal |
| Produção | POST `/api/bookings` 201 com hold de R$ 98,00 (2 visitas × R$ 49,00 do banco), `gatewayConfigured: true`, Pix e cartão exibidos, hold de 30 min contando; nenhum pagamento real foi feito |
| Minhas reservas | carrega em 390 px, sem erros |

## Problemas encontrados durante a implementação

A regra `overflow: hidden` do `.site-shell` impedia o `position: sticky`; troquei por `overflow-x: clip` com `overflow-y: visible`. O hover dos horários e do calendário apagava o estado selecionado por especificidade de CSS; as regras de hover foram restritas aos itens não selecionados. Os nomes de mês e dia saíam com "De" maiúsculo por causa de `text-transform: capitalize`; a capitalização passou a ser feita em JavaScript. No estado expirado ainda aparecia a mensagem antiga "Escolha Pix ou cartão"; ela foi escondida junto com os botões de checkout. Por fim, a data inicial padrão é amanhã e o horário 10:00; se esse horário já estiver ocupado, ele é removido automaticamente quando a agenda carrega.

## Limitações conhecidas

O calendário não pinta dias totalmente lotados porque o backend só informa os horários ocupados de uma data por vez (`GET /api/bookings?date=`). Pintar o mês inteiro exigiria um endpoint novo ou 30 requisições por mês; a disponibilidade continua sendo mostrada e validada ao escolher o dia. O campo "informações adicionais do pet" do roteiro não foi criado porque o banco não tem essa coluna e isso mudaria o contrato da reserva. O teste de produção em 15/03/2027 deixou um hold de 30 minutos que expira sozinho e não gera cobrança (o backend recusa cancelar reservas ainda não pagas, por segurança). A barra de navegação do topo ainda quebra "Como funciona" e "Minhas reservas" em duas linhas por volta de 1280 px — é anterior a este trabalho e ficou fora do escopo.
