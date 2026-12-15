# Relatório — Redesign completo do site Diniz Sitter

Data: 14 de dezembro de 2026
Repositório: `Lfrazatto/Sitter-Diniz` · produção: https://pet-amor.pages.dev
Commits desta fase: `b7471a2` (redesign), `60b8a2f` (carregamento sob demanda), `312742e` (ajuste do cabeçalho)

## 1. Páginas redesenhadas

| Página | Rota | O que mudou |
|---|---|---|
| Início | `/` | Hero novo com o título e o subtítulo pedidos, fotografia real, identificação de Osasco, indicadores reais, serviços com preço do banco, espécies, processo, sobre a Mariana, diferenciais, confiança, dúvidas, contato e agendamento |
| Minhas reservas | `/meus-agendamentos` | Mesmo novo layout; consulta por código + WhatsApp, reservas salvas no navegador e cancelamento preservados |
| Serviços | `/servicos` | Hero próprio, grade com 8 serviços, preço e duração vindos de `/api/settings`, CTA para o agendamento |
| Política de Privacidade | `/politica-de-privacidade` | Cabeçalho e rodapé novos, largura de leitura, seções, contato do controlador e navegação entre documentos |
| Termos de Uso | `/termos-de-uso` | Mesmo tratamento editorial; texto jurídico preservado, com ajuste de “cães, gatos, aves e pequenos animais” |
| Retorno do checkout | `/pagamento/retorno` | Estados de validação, pendente, erro e confirmado no novo visual, com código da reserva e cobrança |
| 404 | qualquer rota | Versão SPA com cabeçalho/rodapé e versão estática (`/404.html`) na nova paleta, sem emoji |
| Painel administrativo | `/admin` | Mantido como área interna, com login e layout próprios — não foi redesenhado de propósito |

## 2. Componentes criados e modificados

**Criados**

- `client/src/components/site/SiteHeader.tsx` — cabeçalho fixo, estado de rolagem, link ativo, CTA “Agendar atendimento”, menu mobile com foco, Escape, bloqueio de rolagem e `inert` quando fechado.
- `client/src/components/site/SiteFooter.tsx` — rodapé em quatro colunas (marca, navegação, serviços, contato), WhatsApp, Instagram, políticas e barra final.
- `client/src/components/site/Reveal.tsx` — revelação por `IntersectionObserver`, com atraso escalonado e respeito a `prefers-reduced-motion`.
- `client/src/components/site/CountUp.tsx` — contador animado por `requestAnimationFrame`, disparado apenas quando o indicador entra na tela.
- `client/src/components/site/serviceIcons.ts` — mapa de ícones por serviço.
- `client/src/lib/catalog.ts` — catálogo único de serviços (usado na home, em `/servicos` e no wizard) e formatação de moeda.
- `client/src/site.css` — sistema visual novo: tokens, tipografia, botões, cabeçalho, hero, indicadores, serviços, espécies, processo, sobre, diferenciais, confiança, FAQ, contato, rodapé, legal, pagamento, 404 e responsivo.
- `client/public/logo-cream.svg` — versão clara da marca para o rodapé escuro.

**Modificados**

- `Home.tsx`, `Services.tsx`, `Legal.tsx`, `PaymentReturn.tsx`, `NotFound.tsx` — novo markup e classes.
- `BookingWizard.tsx` — passa a ouvir o evento `ds:select-service`, permitindo escolher um serviço nos cartões do site sem recarregar a página. Nenhuma regra de reserva foi alterada.
- `App.tsx` — rotas secundárias com `React.lazy` + `Suspense`.
- `main.tsx` — importa `site.css` depois de `index.css` e `booking.css`.
- `index.css` — tokens `:root` atualizados para a paleta nova.
- `404.html` — página estática redesenhada.

## 3. Animações e microinterações

- Cabeçalho: altura de 80 px para 64 px, sombra e vidro sutis ao rolar; sublinhado animado nos links.
- Menu mobile: painel deslizante, fundo escurecido, entradas escalonadas, ícone que vira “x”, fechamento por Escape ou clique fora, foco no primeiro link.
- Hero: entrada em fade com atraso, zoom lento da foto, cartão flutuante com movimento suave de 7 s.
- Seções: revelações de 0,65 s com atraso de 55–60 ms entre cartões, acionadas ao entrar na tela.
- Indicadores: contagem de 0 até o número real em 1,1 s, uma única vez.
- Cartões: elevação discreta no hover, ícone que gira levemente, links que crescem.
- FAQ: abertura suave, seta que gira.
- Pagamento: check com entrada em escala.
- Tudo desativado ou reduzido em `prefers-reduced-motion: reduce`.

## 4. Responsividade

- Breakpoints em 1120, 980, 720, 640 e 380 px.
- Grades de serviços: 4 → 3 → 2 → 1 colunas; diferenciais 3 → 2 → 1; confiança 2 → 1; rodapé 4 → 2 → 1.
- Navegação vira menu compacto em 980 px; CTA do cabeçalho sai do fluxo nesse ponto.
- Hero empilha com a foto primeiro no celular; botões ocupam a largura toda em 640 px.
- Tipografia fluida com `clamp()`; áreas de toque com pelo menos 42 px no menu.
- Medido em 320, 360, 390, 768, 1024, 1280, 1366 e 1440 px: **zero rolagem horizontal** em todas as rotas.

## 5. Testes realizados

**Automatizados**

- `npx tsc --noEmit`: sem erros.
- `node --test tests/*.test.mjs`: **33 testes aprovados**, 0 falhas.
- `vite build`: concluído; bundle inicial de 512 kB (151 kB gzip), CSS de 190 kB (34 kB gzip), imagens WebP com `loading="lazy"` fora da primeira dobra.

**Playwright — local (wrangler + D1 local) e produção**

- 7 rotas × 2 viewports (1366×900 e 390×844): h1 correto, cabeçalho e rodapé presentes, console sem erros de aplicação.
- Cabeçalho: classe `is-scrolled` aplicada após rolar.
- Menu mobile: abre, fecha com Escape, link “Sobre” leva a `#sobre` sem recarregar.
- Cartões de serviço: clique pré-seleciona o serviço no wizard e atualiza a URL (`/?service=fluido#agendamento`).
- Agendamento: etapa 1 → 2 com **18 horários livres**, etapa 2 → 3 com resumo (2 visitas, R$ 98,00) e validação de formulário vazio exibindo os seis erros esperados.
- Preços da home idênticos aos da API de produção: R$ 49, 54, 30, 40, 40, 40, 35 e 45.
- Indicadores: 8 serviços, 10 tipos de pets, 18 horários por dia, 7h–21h.
- Admin: tela “Painel protegido / Entrar no admin” carregando normalmente.
- Desempenho (headless, produção): LCP ≈ 2,5 s, CLS 0,0086, 15 requisições.
- Contraste: texto secundário 4,5:1 no creme e 4,86:1 no papel; vinho sobre creme 7,93:1; branco sobre vinho 8,69:1.

## 6. Problemas encontrados e corrigidos

1. **Cabeçalho não fixava**: `.site-shell { overflow: hidden }` criava um contexto de rolagem. Substituído por `overflow-x: clip`, liberando o `position: sticky`.
2. **Números dos indicadores minúsculos**: a regra de rótulo atingia o `<span>` do contador. Seletor restrito a `> div > span`.
3. **Botão do rodapé invisível**: `.ds-footer a` sobrescrevia a cor do botão claro. Cor corrigida com regra específica.
4. **“Voltar ao site” colado ao selo nas páginas legais**: o link inline dividia a linha com o eyebrow; agora é bloco.
5. **404 estática com paleta antiga e emoji**: reescrita com a identidade nova.
6. **Faixa irregular no topo do hero**: o desfoque do cabeçalho criava um retângulo claro sobre o gradiente; fundo sólido no topo e vidro apenas ao rolar.
7. **Peso do JavaScript**: admin, serviços, legais, retorno de pagamento e 404 saíram do bundle inicial (608 kB → 512 kB).
8. **Links do menu recarregavam a home**: âncoras agora são locais quando já se está na página inicial, com `scroll-margin-top` para não ficarem sob o cabeçalho.

## 7. Funcionalidades preservadas

- Banco Cloudflare D1, schema e dados intactos.
- APIs de settings, reservas e pagamentos sem alteração de contrato.
- Regras de horário (7h–21h), limite de 6 horários por reserva, hold de 30 minutos e bloqueio de conflitos.
- Preços dinâmicos vindos do painel, recalculados no servidor.
- Checkout InfinitePay (Pix e cartão), confirmação por validação no gateway e estados de pagamento.
- E-mails de notificação e reembolso manual.
- Painel administrativo, autenticação, cadastro de serviços e histórico.
- Consulta e cancelamento de reservas em “Minhas reservas”.
- SEO por rota, `noindex` nas páginas internas e metadados sociais.
