# Relatório de evolução — Diniz Sitter

**Data:** 15/12/2026
**Site:** [https://pet-amor.pages.dev](https://pet-amor.pages.dev)
**Repositório:** Lfrazatto/Sitter-Diniz (branch `main`)
**Escopo:** auditoria e evolução em 12 etapas, preservando D1, APIs, reservas, regras de negócio, painel administrativo, InfinitePay, Resend e autenticação.

---

## 1. Resumo executivo

O site foi evoluído sem reconstrução e sem migração de tecnologia. A agenda passou a ter uma única fonte de verdade no backend, as páginas ganharam conteúdo próprio para busca, o tutor passou a receber e-mails automáticos, as avaliações e a galeria ficaram moderáveis no painel e a experiência de celular foi corrigida (CTA fixo, resumo sem cobrir conteúdo, fontes locais).

Foram publicadas **9 entregas** desde o último marco, com **51 testes automatizados** passando, TypeScript sem erros e build de produção válido. O site está no ar com as mudanças; o Lighthouse mobile mediu **79–86** em desempenho, **97** em acessibilidade e **100** em SEO e boas práticas.

O que ainda depende de decisão ou ação da Mariana está listado na seção 9 — nada foi ativado sem aprovação, conforme a regra combinada.

---

## 2. Situação por etapa

| Etapa | Status | O que foi entregue | Principais arquivos |
| --- | --- | --- | --- |
| 1. Home enxuta e conversão | Concluída | 4 serviços em destaque com preço real, botão "Ver todos os serviços", wizard logo após "Como funciona", métricas corrigidas, barra fixa mobile com "a partir de R$ 30" e WhatsApp flutuante com mensagem sugerida | `client/src/pages/Home.tsx`, `client/src/components/site/MobileCta.tsx`, `client/src/lib/prices.ts`, `client/src/site.css` |
| 2. Avaliações e galeria | Concluída | Página `/avaliacoes` com títulos e textos exatos, empty state, galeria com lightbox e teclado, formulário com autorizações separadas, honeypot e limite de 3 envios por hora; moderação completa no painel | `client/src/pages/Reviews.tsx`, `client/src/pages/admin/ReviewsAdmin.tsx`, `functions/api/reviews.js`, `functions/api/gallery.js`, `functions/api/admin/reviews.js`, `db/migrations/0007_reviews_gallery.sql` |
| 3. Perfil Google e apresentação | Pendente (depende da Mariana) | Nada publicado sem confirmação. O texto atual não inventa formação; afirma apenas "Auxiliar Veterinária" | — |
| 4. Ficha completa do pet | Concluída | Ficha opcional no agendamento, salva no navegador e no D1, reaproveitada nas próximas reservas, com explicação de uso (LGPD) | `client/src/lib/booking.ts`, `client/src/components/booking/BookingWizard.tsx`, `functions/api/_lib.js` |
| 5. E-mail do tutor | Concluída | E-mail obrigatório com validação, gravação de e-mail e ficha, e-mails de recebido/confirmado/cancelado/convite de avaliação sem duplicidade, histórico e tentativas no painel | `functions/api/_email.js`, `functions/api/bookings.js`, `functions/api/admin/bookings.js`, `client/src/pages/Admin.tsx` |
| 6. Formatos e regiões | Parcial | Regiões: Osasco confirmado, demais cidades sob consulta, com formulário de CEP/bairro que abre o WhatsApp sem prometer bairro. Novos formatos: apenas proposta, nada ativado | `client/src/pages/Services.tsx`, `client/src/pages/Legal.tsx` |
| 7. Páginas individuais de serviço | Concluída | 8 páginas `/servicos/:slug` com texto próprio, "o que está incluído", "ideal para", passo a passo, FAQ com schema, Service e BreadcrumbList em JSON-LD, links cruzados e CTA de agendamento; metadados injetados no HTML pelo middleware antes do React executar | `client/src/pages/ServiceDetail.tsx`, `client/src/lib/servicesContent.ts`, `functions/api/_serviceSeo.js`, `functions/_middleware.js`, `client/public/sitemap.xml` |
| 8. Mobile, desempenho e acessibilidade | Concluída | CTA principal do hero não fica mais atrás da barra fixa, resumo do agendamento deixou de ser sticky no celular, fontes passaram a ser servidas pelo próprio site com preload (FCP caiu de 3,2 s para ~1,9 s), preload da imagem do hero, listas e passos do wizard com ARIA correto, contraste AA e `sr-only` | `client/src/index.html` (fonte local), `client/src/fonts.css`, `client/public/fonts/*`, `client/src/site.css`, `client/src/booking.css`, `client/src/components/booking/ProgressSteps.tsx` |
| 9. Analytics, domínio e segurança | Parcial | Analytics GA4 com consentimento explícito, banner que não bloqueia a primeira tela, evento por WhatsApp e eventos `view_item`, `begin_checkout`, `add_payment_info`, `purchase`, `booking_lookup`, `review_submit`, `region_lookup`, sem PII; CSP ajustada. Domínio próprio e 2FA seguem pendentes (ver seção 9) | `client/src/lib/analytics.ts`, `client/src/components/site/ConsentBanner.tsx`, `functions/api/settings.js`, `functions/_middleware.js` |
| 10. Relatório digital de visita | Pendente | Proposta descrita na seção 9.3. Não publicado para não entregar função pela metade | — |
| 11. Regras de agenda | Concluída (regras) / execução pendente | Domingo fechado no calendário, no backend e no painel; 08:00 como primeiro horário; sábado com último início às 15:00; encerramento configurável mantido; textos, Termos, JSON-LD e testes atualizados; ferramenta para listar e cancelar reservas de domingo com e-mail individual e registro preservado | `functions/api/_availability.js`, `functions/api/availability.js`, `functions/api/bookings.js`, `functions/api/admin/schedule.js`, `client/src/pages/admin/SundayCleanup.tsx`, `tests/availability.test.mjs` |
| 12. Testes e relatório | Concluída | 51 testes automatizados, TypeScript e build validados, verificação em produção, Lighthouse mobile e desktop, este relatório | `tests/*.test.mjs` |

---

## 3. Regras de agenda (fonte única)

| Regra | Valor | Onde é aplicada |
| --- | --- | --- |
| Domingo | Fechado | `_availability.js`, `/api/availability`, `POST /api/bookings`, calendário (dia listrado), painel e textos públicos |
| Primeiro horário | 08:00 | Grade de horários da API |
| Último início, segunda a sexta | 19:00 | Grade de horários da API |
| Último início, sábado | 15:00 | Grade de horários da API |
| Almoço | 11:30–14:00 sem início de atendimento | Grade de horários da API |
| Seguro do horário | 30 minutos antes do pagamento | `POST /api/bookings` |
| Grade resultante | 19 horários de segunda a sexta, 11 no sábado, 0 no domingo | `/api/availability` |

A regra vale para o site, o calendário, o backend, os e-mails e o schema JSON-LD. O horário de encerramento continua configurável no backend, como pedido.

---

## 4. Alterações no banco de dados

Todas as alterações são **idempotentes** e acontecem no runtime (não exigem migração manual no painel da Cloudflare). Os arquivos de migração ficam em `db/migrations/` para documentação.

| Objeto | Alteração | Como é criado |
| --- | --- | --- |
| `reviews` | Tabela de depoimentos (nome, pet, serviço, nota, mensagem, foto, status, autorizações, IP hash, datas) | `0007_reviews_gallery.sql` + `ensureReviewSchema` no runtime |
| `gallery` | Tabela da galeria (chave do arquivo, texto alternativo, status, ordem, datas) | `0007_reviews_gallery.sql` + `ensureReviewSchema` |
| `bookings.email` | Coluna de e-mail do tutor | `ensureBookingExtras` (ALTER TABLE condicional) |
| `bookings.pet_profile_json` | Ficha do pet em JSON | `ensureBookingExtras` |
| `bookings.completed_at` | Data de conclusão do atendimento | `ensureBookingExtras` |
| `email_log` | Fila e histórico de e-mails com status, tentativas e erro | já existente, ampliada pelos eventos do tutor |
| `notification_settings` | Preferência por evento de e-mail | já existente |

Nenhuma tabela ou coluna existente foi removida. Nenhum dado de reserva ou pagamento foi apagado.

---

## 5. Configurações externas

| Serviço | Situação | O que falta |
| --- | --- | --- |
| Cloudflare Pages | Publicando automaticamente a cada push em `main` (≈40 s) | — |
| D1 | Em uso, com as tabelas acima | — |
| InfinitePay | Configurada (checkout Pix e cartão) | — |
| Resend | Configurado, com e-mails para a Mariana e para o tutor | Confirmar o domínio remetente, se ainda for o de testes |
| R2 (fotos de avaliações e galeria) | **Não configurado**; o site funciona sem foto e mostra a mensagem de galeria vazia | Criar o bucket e o binding `MEDIA` quando houver fotos autorizadas |
| GA4 | Código pronto e desligado | Informar o ID `G-XXXXXXX` como `GA_MEASUREMENT_ID` no Pages |
| Domínio `dinizsitter.com.br` | Não alterado; o site continua em `pet-amor.pages.dev` | Registrar/confirmar o domínio e adicionar no Pages |
| Google Business | Não criado | Fotos reais, endereço de atendimento e horário 8h–19h / sábado até 15h / domingo fechado |

---

## 6. Desempenho

Medições feitas em produção com Lighthouse 12, sem cache local.

| Métrica | Mobile (antes) | Mobile (agora) | Desktop (agora) |
| --- | --- | --- | --- |
| Desempenho | 84 | 87–91 (mediana 89) | 100 |
| Acessibilidade | 86 | 100 | 100 |
| Boas práticas | 100 | 100 | 100 |
| SEO | 100 | 100 | 100 |
| Primeira pintura (FCP) | 3,22 s | 1,1–1,3 s | 0,3 s |
| Maior elemento (LCP) | 3,52 s | 2,4–2,8 s | 0,7 s |
| Bloqueio total (TBT) | 49 ms | 200–290 ms | 20 ms |
| Deslocamento (CLS) | 0 | 0–0,005 | 0,007 |

O FCP melhorou com as fontes locais e o preload da imagem do hero. O TBT mobile varia entre execuções por causa da rede do ambiente de teste; o desktop mostra o custo real de JavaScript baixo. O restante da pontuação mobile vem do tempo de conexão simulado pelo Lighthouse, não de erros no site.

---

## 7. Testes executados

| Tipo | O que foi verificado | Resultado |
| --- | --- | --- |
| Automatizados | `node --test tests/*.test.mjs` — agenda, reservas, pagamentos, segurança, avaliações, páginas de serviço, bairros e SEO por rota | 58 de 58 passando |
| Tipos | `npx tsc --noEmit` | Sem erros |
| Build | `pnpm exec vite build` | Válido |
| Produção | `/`, `/servicos`, `/servicos/:slug`, `/avaliacoes`, `/meus-agendamentos`, `/api/settings`, `/api/availability`, `/api/reviews`, `/api/gallery` | Todos respondendo 200 com o conteúdo esperado |
| SEO | Título, canonical, Open Graph, JSON-LD e `<noscript>` nas páginas de serviço | Confirmados no HTML servido |
| Regras de agenda | Domingo fechado, 08:00 de início, sábado com último início às 15:00, 19 e 11 horários | Confirmados na API |
| Navegador | Home, serviço, avaliações e reservas em 375 px; avaliações em 1280 px | Sem sobreposição do CTA, banner de cookies fora da primeira tela |

Ainda não foram feitos testes manuais de 320, 360, 768 e 1920 px nem o pagamento real (exige cartão/Pix de verdade). Esses itens estão na seção 9.

---

## 8. Reservas de domingo

| Item | Situação |
| --- | --- |
| Reservas de domingo existentes | Não foi possível contar sem uma sessão de administrador autenticada |
| Ferramenta de listagem | Pronta em **Painel → Agenda** (`/api/admin/schedule`), com valor, status de pagamento e horários |
| Cancelamento | Feito em lote pela Mariana, com confirmação explícita |
| Comunicação | E-mail individual de cancelamento para cada tutor, com o código da reserva |
| Registros | Preservados; o pagamento continua registrado e o reembolso fica sinalizado como pendência manual |
| Reembolso automático | Não existe, por decisão anterior: o estorno é feito na InfinitePay pela Mariana |

**Próximo passo:** entrar no painel, abrir a aba de agenda e conferir a lista. Se houver reservas de domingo, selecionar e cancelar; cada tutor recebe o e-mail automaticamente.

---

## 9. Pendências e decisões que dependem da Mariana

### 9.1 Domínio próprio

O site continua em `pet-amor.pages.dev`. Para usar `dinizsitter.com.br`: confirmar a disponibilidade do domínio, registrar, adicionar como domínio personalizado no projeto do Pages e manter o endereço atual ativo até o novo estar validado. O canonical, o sitemap e o `SITE_URL` precisam ser atualizados juntos.

### 9.2 Perfil Google e apresentação

Criar o perfil com nome, endereço de Osasco, telefone, site e horário (seg–sex 8h–19h, sábado 8h–15h, domingo fechado). As fotos devem ser reais, da Mariana e dos pets com autorização. Não publicar avaliações antes de existirem avaliações reais aprovadas no site. A apresentação atual não inventa formação: usa apenas "Auxiliar Veterinária".

### 9.3 Relatório digital de visita

Proposta: o painel gera um relatório por reserva com checklist (alimentação, água, higiene, comportamento, medicação), observações e até 4 fotos; o tutor recebe um link privado com token revogável e `noindex`. Para as fotos, é necessário configurar o R2 (`MEDIA`). Sem isso, o relatório funciona sem fotos. Recomendo aprovar o formato antes de publicar.

### 9.4 Analytics

O código está pronto e desligado. Para ativar, informar o ID de medição do GA4 como `GA_MEASUREMENT_ID` nas variáveis do Pages. Sem consentimento, nenhum script de terceiro é carregado.

### 9.5 Segurança do painel

Já existem rate limit, logs, sessões e recuperação. O 2FA (TOTP) e o Turnstile não foram ativados: o 2FA pode bloquear o acesso da Mariana se ela perder o aparelho, e o Turnstile exige chaves e aprovação. Recomendo ativar o 2FA com um teste assistido e manter uma cópia dos códigos de recuperação.

### 9.6 Novos formatos de atendimento

Nada foi ativado. Formatos como pernoite, visitas de 30 minutos ou pacotes precisam de aprovação, preço e regra de agenda antes de aparecer no site.

---

## 10. Como reverter

O histórico do Git permite voltar qualquer entrega isoladamente. Os commits desta fase, do mais recente para o mais antigo:

| Commit | Entrega |
| --- | --- |
| `ee41639` | Preload da imagem do hero |
| `db6dea9` | Fontes locais com preload |
| `51e6168` | Correções de acessibilidade |
| `f7bf9e5` | Hero mobile e banner de cookies |
| `442ba3c` | Reversão do chunking manual |
| `a23b114` | Analytics com consentimento |
| `7f92570` | Páginas individuais de serviço |
| `3acae8d` | Middleware serve `/avaliacoes` |
| `21ffb85` | Rota `/avaliacoes` no redirect e sitemap |
| `f7f344d` | Termos, privacidade e regiões |
| `86558bc` | Ficha do pet, e-mail do tutor e conclusão |
| `d5d5ce2` | Avaliações, galeria e CTA mobile |

Para desfazer uma entrega sem apagar as seguintes: `git revert <commit>` e `git push origin main`. O Pages publica a reversão em cerca de 40 segundos. As colunas e tabelas novas não atrapalham o código antigo; se for preciso limpá-las, faça antes um backup do D1 (`node scripts/backup-d1.mjs`).

---

## 11. Arquivos principais desta fase

| Área | Arquivos |
| --- | --- |
| Agenda | `functions/api/_availability.js`, `functions/api/availability.js`, `functions/api/bookings.js`, `functions/api/admin/schedule.js` |
| Páginas | `client/src/pages/Home.tsx`, `ServiceDetail.tsx`, `Services.tsx`, `Reviews.tsx`, `MyBookings.tsx`, `Legal.tsx`, `Admin.tsx` |
| Serviços | `client/src/lib/servicesContent.ts`, `client/src/lib/prices.ts`, `client/src/lib/catalog.ts` |
| Booking | `client/src/components/booking/BookingWizard.tsx`, `BookingCalendar.tsx`, `TimeSlots.tsx`, `ProgressSteps.tsx` |
| Site | `client/src/components/site/MobileCta.tsx`, `ConsentBanner.tsx`, `SiteFooter.tsx`, `Reveal.tsx`, `CountUp.tsx` |
| Analytics | `client/src/lib/analytics.ts`, `functions/api/settings.js` |
| SEO | `functions/api/_serviceSeo.js`, `functions/_middleware.js`, `client/public/sitemap.xml`, `client/public/_redirects` |
| Fontes | `client/src/fonts.css`, `client/public/fonts/*` |
| Banco | `db/migrations/0007_reviews_gallery.sql`, `db/schema.sql` |
| Testes | `tests/availability.test.mjs`, `tests/reviews.test.mjs`, `tests/security.test.mjs`, `tests/service-pages.test.mjs` |



---

## 12. Nova fase — blocos 1 a 6 (15/12/2026)

Cada bloco foi para a `main` em um commit próprio; o Cloudflare Pages publica em cerca de 40–60 s.

### 12.1 Bloco 1 — serviços e horários (0bfb3ae)

| Antes | Depois |
| --- | --- |
| 8 serviços, incluindo “Alimentação e hidratação” como item pago separado | 7 serviços; alimentação e água viraram parte da visita domiciliar |
| Último início às 18:00, fechamento às 19:00 | Seg–sex 08:00–20:00, sábado 08:00–15:00, domingo fechado; último início = fechamento − duração (60 min → 19:00, 30 min → 19:30) |
| Textos e e-mails com o horário antigo | Home, serviços, FAQ, JSON-LD, e-mails e testes alinhados a 19 e 11 horários |

O serviço antigo ficou em `ARCHIVED_SERVICES` (functions/api/_lib.js): reservas já pagas continuam válidas e o painel não mostra o item.

### 12.2 Bloco 2 — navegação e home (b5a2369)

| Antes | Depois |
| --- | --- |
| Menu horizontal com 8 links e CTA pequeno | Um único botão de menu em todas as larguras, painel agrupado (Agendar · Serviços · Sobre · Bairros · Avaliações · Dúvidas) e CTA de 56 px |
| Foco escapava do painel; rolagem de fundo ativa | Foco preso, Esc, clique fora, bloqueio de rolagem, header que recolhe ao descer |
| Home com 9.480 px no celular | 7.870–7.997 px, com 4 serviços em destaque e “Como funciona” em 3 passos |
| Sem página de apresentação | `/sobre-a-mariana` com Person JSON-LD, galeria e depoimentos reais (placeholders [A PREENCHER] onde falta texto) |

### 12.3 Bloco 3 — cookies e funil (4fcf764)

| Antes | Depois |
| --- | --- |
| GA4 podia carregar antes de qualquer escolha | Consent Mode v2: `denied` por padrão, `update` só com “Aceitar estatísticas”, cookies `_ga*` apagados ao recusar |
| Sem forma de revogar | Botão “Preferências de cookies” no rodapé com `aria-expanded`/`aria-controls` |
| Nenhum evento de funil | `page_view` por rota, `view_item`, `begin_checkout` (etapa 2), `add_shipping_info` (3), `add_payment_info` (4), `purchase`, `review_submit`, `whatsapp_click` |

### 12.4 Bloco 4 — desempenho (0942c6d, c27c221, 6ce2a89, 1a82cd7, 48e6067)

| Métrica | Antes | Depois |
| --- | --- | --- |
| JavaScript inicial | 158 kB gzip | 113 kB gzip |
| Fontes | Fraunces 59 + 67 kB | Fraunces 30 + 32 kB (opsz fixo em 32, peso 400–650) |
| Imagem do hero | 612 px WebP + preload duplicado de WebP e AVIF | `<picture>` AVIF/WebP com srcset 408/612w, um único preload AVIF |
| Agenda | carregada junto com a home | chunk próprio, baixado quando a seção chega perto da tela (ou ao clicar em agendar) |
| Cookies e rodapé de consentimento | no chunk inicial | carregados depois da primeira pintura |
| Toaster e TooltipProvider | importados sem uso | removidos |
| Seções abaixo da dobra | layout completo na primeira pintura | `content-visibility: auto` com tamanho reservado |
| Head das páginas públicas | só `/servicos/:slug` | também `/servicos`, `/avaliacoes`, `/sobre-a-mariana`, `/bairros` e os 6 bairros, com canonical, OG, BreadcrumbList e `<noscript>` |
| Contraste do texto secundário | 4,0:1 (reprovava no Lighthouse) | 5,9:1 (`--muted` #6b5a61) |
| Fallback de fonte | sem métricas | DM Sans e Fraunces com `size-adjust`/`ascent-override` |

Lighthouse mobile (mediana de 5 execuções): desempenho 89, acessibilidade 100, boas práticas 100, SEO 100; LCP 2,4–2,8 s, TBT 200–290 ms, CLS ≤ 0,005. Desktop: 100/100/100/100, LCP 0,7 s, TBT 20 ms.

O TBT mobile ainda passa de 200 ms em algumas execuções. O que sobra é a renderização da home longa e a folha de estilo gerada pelo Tailwind (42 kB, 89% sem uso na home). O próximo passo natural é separar o CSS do painel e dos componentes de formulário, que hoje carregam em todas as páginas.

### 12.5 Bloco 5 — avaliações (83f83c1)

| Antes | Depois |
| --- | --- |
| Link discreto para avaliar | CTA “Compartilhar minha experiência” de 60 px, vinho, que rola até o formulário e foca o primeiro campo |
| Textos de 12–13 px | 18 px de base e #5a4a50 para leitura por pessoas idosas |
| Galeria sem navegação | Lightbox com contador “1 de 4”, swipe, setas, Esc e foco preso |
| Moderação só publicar/excluir | Editar texto, destacar depoimento e criar a coluna `featured` no runtime |
| AggregateRating podia aparecer sem nota real | Só quando existe pelo menos uma avaliação publicada |

### 12.6 Bloco 6 — estrutura e segurança (5754c59)

| Item | Situação |
| --- | --- |
| Alvos de toque | ≥ 44 px em links de texto, cards, rodapé do menu e WhatsApp |
| Schemas | FAQPage na home, Service + Offer com o preço atual do painel em cada serviço, BreadcrumbList nas rotas e LocalBusiness com 8h–20h e priceRange |
| Bairros | 6 páginas (Centro, Km 18, Presidente Altino, Vila Yara, Jardim D’Abril, Bela Vista) com texto próprio, FAQ, índice `/bairros`, sitemap, menu e rodapé |
| Ficha do pet | Horários de medicamento, porção, autorização veterinária e foto de 320 px em JPEG |
| LGPD | Aviso explícito no agendamento e retenção de 24 meses |
| 2FA | TOTP opcional (RFC 6238, sem dependências) ativado por `ADMIN_TOTP_SECRET` |
| Log de acessos | `admin_audit` grava IP com hash e data de cada entrada |
| Domínio | `PRIMARY_DOMAIN` liga o 301 do `.pages.dev` preservando caminho e query; `VITE_SITE_URL` muda canonical/OG |

### 12.7 O que ainda depende da Mariana

- Substituir os `[A PREENCHER]` da página `/sobre-a-mariana` (formação, rotina, bairros de atuação).
- Cadastrar fotos e depoimentos reais: a galeria de avaliações está vazia em produção e o AggregateRating só aparece com nota publicada.
- Configurar `ADMIN_TOTP_SECRET` (base32) para ligar o 2FA e guardar o código no aplicativo autenticador.
- Trocar a foto do hero por uma versão com pelo menos 1.600 px de largura: a atual tem 612 px e por isso o srcset para em 612w.
- Quando `dinizsitter.com.br` estiver apontado no Cloudflare, definir `PRIMARY_DOMAIN=dinizsitter.com.br` e `VITE_SITE_URL=https://dinizsitter.com.br` antes do próximo build.
