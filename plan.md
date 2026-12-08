# Pet Amor — plano de implementação

## Direção do produto

A prévia será uma plataforma de Pet Sitter focada em agendamento simples para cães, gatos e pássaros, com uma área pública acolhedora e um painel administrativo operacional. O escopo desta entrega prioriza a experiência visual e o fluxo navegável completo; a integração de cobrança PIX ficará preparada para receber um provedor de pagamentos no servidor, sem dados bancários no frontend.

## Design

- **Movimento:** editorial pet-care com referência a interiores suaves, fotografia calorosa e cartões com cantos generosos.
- **Princípios:** acolhimento sem infantilização, leitura rápida no celular, transparência de preço e confiança operacional.
- **Filosofia de cor:** rosa blush e creme criam segurança e proximidade; vinho profundo dá contraste, autoridade e ação.
- **Paradigma de layout:** hero assimétrico com imagem em moldura orgânica, seguido por faixas de conteúdo e uma agenda em painel lateral, evitando uma grade rígida centralizada.
- **Assinaturas:** selo circular “cuidado com formação”, pequenos marcadores de patinha, e cards com bordas vinho muito discretas.
- **Interação:** cada ação mostra o próximo passo e o impacto no valor; escolhas de serviço atualizam o resumo imediatamente.
- **Animação:** entradas suaves de 200–350ms, hover com elevação sutil e seleção de agenda com mudança de cor clara; sem movimentos decorativos constantes.
- **Tipografia:** Fraunces para títulos acolhedores e DM Sans para interface, números e textos longos.
- **Essência:** cuidado profissional que deixa o tutor tranquilo quando precisa ficar longe. Personalidade: carinhosa, organizada, responsável.
- **Voz:** direta, calma e humana. Exemplos: “Seu pet fica bem cuidado. Você fica tranquilo.” / “Escolha um horário e deixe o resto com a gente.”
- **Marca:** wordmark “Pet Amor” com coração-patinha desenhado em linha simples.
- **Cor proprietária:** vinho ameixa #7B334B.

## Arquitetura

- `client/src/pages/Home.tsx`: home, serviços, sobre, dúvidas, contato e fluxo de agendamento em etapas.
- `client/src/pages/Admin.tsx`: dashboard, serviços, agenda, conteúdos e configuração segura de pagamento.
- `client/src/App.tsx`: rotas públicas e protegidas da prévia.
- `client/src/index.css`: tokens visuais, responsividade e componentes de apoio.
- `drizzle/schema.ts`: base preparada para usuários e futuros registros de clientes, animais, agendamentos e pagamentos.
- `server/routers.ts`: ponto de extensão para persistência, disponibilidade e webhook do provedor.
- `public/manus-routes.json`: manifesto de rotas para o preview.

## Segurança de pagamento

A administradora não deve digitar chave PIX, senha bancária ou cartão em código. A aba financeira explica que a conta deve ser conectada a um provedor (por exemplo, Stripe/Mercado Pago/Pagar.me) usando credenciais protegidas no servidor. O QR Code real deve ser criado pela API do provedor para cada cobrança, com webhook de confirmação; a prévia usa um estado demonstrativo claramente rotulado e não promete transferência real.
