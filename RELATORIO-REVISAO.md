# Relatório de revisão técnica — Diniz Sitter

Data: 14/12/2026 · Produção: https://pet-amor.pages.dev · Repositório: Lfrazatto/Sitter-Diniz
Último commit publicado: `f5cd70e` (+ ajustes finais documentados neste relatório)

## 1. Resumo

O site passou por uma revisão completa nas áreas pedidas: segurança, pagamentos, agenda, e-mails, desempenho, SEO, identidade visual, LGPD, acessibilidade, banco/backups, testes/CI e painel administrativo. A migração do Asaas para a InfinitePay continua íntegra: o checkout é hospedado, iniciado pelo backend, o valor é calculado no servidor e o webhook é validado e idempotente. Nenhum registro histórico foi apagado e o visual vinho/rosa/creme foi mantido.

O que mudou de forma mais visível: o site ficou cerca de 92% mais leve em imagens (6,8 MB → 520 KB), ganhou páginas de Política de Privacidade e Termos de Uso, 404 em português, SEO por rota, cabeçalhos de segurança, login administrativo com bloqueio progressivo e um painel com indicadores financeiros e fila de reembolsos.

## 2. Principais melhorias

**Segurança.** O login do painel passou a comparar a senha em tempo constante (HMAC + comparação de tempo fixo), bloqueia 5 tentativas erradas por 15 minutos com espera progressiva (1 minuto a 1 hora), limita 30 tentativas por hora no total e registra cada tentativa na auditoria. Consultas de reserva por telefone foram removidas: o cliente vê a reserva pelo token salvo no navegador ou pelo código + WhatsApp, e a resposta nunca devolve endereço ou telefone. Consultas e cancelamentos têm limite de 10 por 10 minutos por IP. Todas as respostas agora levam CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` e COOP.

**Pagamentos.** A verificação de pagamento (`payment_check`) tenta duas vezes antes de considerar a transação pendente, reduzindo falso "aguardando" por instabilidade da InfinitePay. O valor continua sendo calculado no servidor a partir do catálogo configurado, o link é reaproveitado quando o cliente volta ao checkout, e reembolsos têm coluna própria e fila no painel. Sem `INFINITEPAY_HANDLE`/`INFINITEPAY_API_KEY`, a reserva é criada e o site avisa que o pagamento online está indisponível, em vez de travar a agenda.

**Agenda.** O backend valida data futura, janela de até 120 dias e horários entre 7h e 21h. Duas pessoas tentando o mesmo horário ao mesmo tempo: quem chega depois recebe 409 e a pré-reserva é liberada na hora. Pré-reservas não pagas expiram em 30 minutos e liberam o horário; o cancelamento pelo cliente também libera.

**E-mails.** Eventos de e-mail pendentes são reenviados com até 5 tentativas, tanto na abertura da aba E-mails quanto na de Pagamentos, sem bloquear a resposta ao navegador.

**Desempenho.** As fotos viraram WebP (pets-atendidos 1600×900, pets-home, galeria da Mariana) e o OG ficou em JPEG 1200×630; todas têm `width`/`height`, `loading="lazy"` e `decoding="async"`. Os assets com hash ficam em cache de um ano (`immutable`) e o HTML sempre revalida.

**SEO.** Título, descrição, canonical, Open Graph e Twitter Card por rota; JSON-LD de `LocalBusiness` na home; `robots.txt` (bloqueia `/admin` e `/api/`), `sitemap.xml` com as rotas públicas e página 404 real com status 404.

**LGPD.** Páginas completas de Política de Privacidade e Termos de Uso, links no rodapé e no consentimento do agendamento, e coleta mínima: a consulta pública não expõe endereço nem telefone de terceiros.

**Acessibilidade.** Zoom liberado (sem `maximum-scale`), skip-link, foco visível, `aria-pressed`/`aria-expanded`, `role="alert"` nas mensagens de erro, textos mínimos maiores e o selo falso "★★★★★ 5.0" foi removido — o site não inventa avaliações.

**Banco e backups.** Migração `0006_security_indexes.sql` (tabela `rate_limits` + índices), `schema.sql` atualizado e script `pnpm db:backup` que exporta as tabelas do D1 para JSON com data no nome.

**Testes e CI.** 29 testes automatizados (16 de fluxo/InfinitePay/legado + 13 de segurança) e workflow de CI com TypeScript, checagem de sintaxe das Functions, testes, build e varredura de segredos.

**Painel.** Indicadores de pendentes, aprovados, falhas, análise, confirmadas e reembolsos, valor aprovado no período, painel de reembolsos pendentes e filtros de expirados, recusados e reembolso.

## 3. Problemas encontrados e corrigidos

| Problema | Correção |
| --- | --- |
| Rotas do SPA (`/servicos`, `/admin`, páginas legais) respondiam 308 para a raiz quando um Function atendia a rota | O middleware entrega o `index.html` com status 200 preservando a URL; a raiz, o 404 e as APIs seguem o fluxo normal |
| Consulta por telefone permitia enumerar reservas de terceiros | Removida; agora token ou código + WhatsApp, com rate limit e resposta sem PII |
| Login sem limite de tentativas | Bloqueio progressivo, limite global e auditoria |
| Sem cabeçalhos de segurança e com zoom bloqueado no celular | CSP/HSTS/anti-clickjacking + `maximum-scale` removido |
| Imagens pesadas (6,8 MB) | WebP otimizado (520 KB) |
| Sem página 404, sem páginas legais, sem sitemap/robots | Criados, com status correto |
| Selo "★★★★★ 5.0" sem avaliações reais | Removido |
| Reembolso sem colunas no D1 de produção | `ensurePaymentSchema` cria `refund_*` de forma idempotente |
| Falha momentânea da InfinitePay deixava pagamento "pendente" | `payment_check` com 2 tentativas |

## 4. Testes executados

Locais: `node --test tests/*.test.mjs` → 29/29 passando; `npx tsc --noEmit` sem erros; `vite build` concluído; `node --check` em todas as Functions.

Em produção (14/12/2026, após deploy do commit `f5cd70e`):

| Verificação | Resultado |
| --- | --- |
| `/`, `/servicos`, `/politica-de-privacidade`, `/termos-de-uso`, `/admin`, `/pagamento/retorno` | 200 com CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` |
| Rota inexistente | 404 com a página "Essa página não existe." |
| `/api/rota-inexistente` | 404 JSON |
| `/robots.txt`, `/sitemap.xml` | 200, 5 URLs públicas |
| Assets | `cache-control: public, max-age=31536000, immutable`; WebP servidos como `image/webp` |
| Criação de reserva via API | 201, valor calculado no servidor (R$ 49,00), hold de 30 min |
| Duplicidade no mesmo horário | 409 |
| Data além de 120 dias | 400 |
| `GET /api/bookings?phone=...` | 400 (sem listagem por telefone) |
| `GET /api/bookings?code=...&phone=...` | erro claro pedindo código + WhatsApp (o código só existe após a reserva registrada) |
| `GET /api/bookings?token=...` | 200 sem telefone/endereço |
| Checkout sem credenciais | 503 com mensagem e link de WhatsApp |
| Fluxo completo no navegador (serviço → data → horário → dados → CEP → reserva) | POST 201, passo 4 com valor e aviso de indisponibilidade, zero erros de console/CSP |
| Home, Serviços, páginas legais, Admin e 404 em 390 px e 1280 px | sem rolagem horizontal, fontes carregando, títulos corretos |
| Login errado repetido | 429 com `retry-after` ao exceder o limite por IP (validado também no teste automatizado com IP fixo) |

## 5. Pendências e o que depende de credenciais

- `INFINITEPAY_HANDLE` e `INFINITEPAY_API_KEY` nos secrets do Pages: sem eles, Pix e cartão ficam desligados (mensagem de indisponibilidade). Não foi possível testar uma cobrança real nem o webhook em produção.
- `RESEND_API_KEY`, `EMAIL_FROM` e `EMAIL_TO`: sem eles nenhum e-mail sai; a fila e o reenvio estão prontos.
- `ADMIN_PASSWORD`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY` e `PUBLIC_SITE_URL`: necessários para login do painel, sessão, criptografia da chave Pix manual e links de retorno.
- Webhook da InfinitePay deve apontar para `https://pet-amor.pages.dev/api/payments/webhook` (a aba Financeiro mostra a URL e o checklist).
- Teste de cobrança real (Pix e cartão) e de reembolso só é possível com as credenciais acima.

## 6. Riscos e observações

- O deploy depende do GitHub Pages/Cloudflare Pages conectado ao repositório; o histórico de commits é público enquanto o repositório for público (não há segredos no código).
- O rate limit usa a tabela `rate_limits` no D1; em picos muito altos pode haver contenção, mas as consultas são por chave + janela.
- A confirmação administrativa continua separada da automática, como pedido: o pagamento manual entra na auditoria e não dispara reembolso.
- Reservas de teste criadas na validação (`Teste Revisao`, `Teste Interface`) ficam como pré-reservas expiradas no painel; podem ser apagadas por lá.

## 7. Banco de dados

Nenhuma tabela existente foi removida. Foram criadas/atualizadas de forma idempotente: `rate_limits` (rate limit), `admin_audit` (auditoria), colunas `refund_*` em `payment_transactions`, tabelas de notificações por e-mail e índices de data/status. O `schema.sql` reflete o estado final e `pnpm db:backup` gera um JSON com data para restauração.

## 8. Deploy e validação final

Publicação automática por push em `main`; o deploy levou cerca de 40 segundos. A validação em produção cobriu cabeçalhos, rotas, SEO, imagens, reservas, proteções de consulta e o fluxo completo no navegador. O repositório pode ser tornado privado a qualquer momento sem afetar o site já publicado, desde que o Pages continue conectado à conta que tem acesso ao repositório — recomendo testar um push depois da mudança e reverter se o deploy falhar.
