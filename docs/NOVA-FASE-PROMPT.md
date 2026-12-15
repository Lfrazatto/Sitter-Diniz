# Nova fase — resumo operacional do pedido do usuário (15/12/2026)

Fonte: /home/ubuntu/upload/Promptparaoagentedecódigo—melhoriasdositeDinizSitter.docx (documento completo).

## Bloco 1 — Serviços e horários (FEITO)
- Remover "Alimentação e hidratação" de todas as camadas; manter arquivado no backend (ARCHIVED_SERVICES) para reservas antigas; catálogo passa de 8 para 7; métrica calculada; revisar priceRange (mín. R$ 30).
- Horário seg–sex 8h–20h; sábado 8h–15h; domingo fechado; último início = fechamento − duração (60 min → 19:00); slots de 30 min; sem visita terminando após fechamento; sábado mantido com último início 15:00 (decisão registrada).
- Textos, JSON-LD, e-mails, calendário, wizard e testes atualizados; métrica de horários vinda de /api/settings (schedule.weekdaySlots).

## Bloco 2 — Navegação e página da Mariana (EM ANDAMENTO)
- Menu: hambúrguer→X, painel deslizante, itens escalonados ~40 ms, sublinhado animado, header recolhe ao descer e volta ao subir (translateY, sem CLS), feedback de toque scale(.98), nada > 300 ms, prefers-reduced-motion.
- Home ≤ ~8.000 px no mobile: hero + 4 serviços + como funciona (3 passos) + agendamento + FAQ (6) + contato. Diferenciais/espécies/cobertura/textos longos saem da home.
- Menu agrupado (Agendar em destaque, Serviços, A Mariana, Ajuda) + pé com horário, WhatsApp, Instagram, Preferências de cookies, Privacidade e Termos; CTA final ≥56 px; aria-expanded/controls, foco preso, Esc, clique fora, retorno de foco, scroll lock.
- Nova página /sobre-a-mariana: abertura com foto, história, formação/credenciais, método em 4–5 pontos, especialidades, bastidores com lightbox, depoimentos, CTA; textos provisórios marcados [A PREENCHER: ...]; Person no JSON-LD, sitemap, meta.
- Conteúdo movido continua indexável (páginas próprias).

## Bloco 3 — Cookies/analytics (PARCIAL: banner e eventos existem; falta Consent Mode v2, revogação real, aria/focus trap, banner na 1ª visita)
- Banner discreto na 1ª visita: "Aceitar estatísticas" (primário), "Só o essencial", "Saiba mais"; mobile 48 px.
- GA4 só após consentimento; Consent Mode v2 (analytics_storage denied por padrão, granted após aceite).
- Eventos: page_view (SPA), view_item, begin_checkout (etapa 2), add_shipping_info (etapa 3), add_payment_info (etapa 4), purchase (retorno aprovado), review_submit, whatsapp_click; um evento por etapa para medir abandono.
- "Preferências de cookies" reabre modal, permite revogar (denied + apagar cookies _ga*), aria-expanded/controls, foco preso, Esc.
- CSP restritivo só com domínios do GA em uso.

## Bloco 4 — Performance (PARCIAL)
- Metas: Lighthouse mobile ≥90, LCP ≤2,5 s, TBT ≤200 ms, CLS ≤0,05, SI ≤3,5 s, JS inicial ≤120 KB gzip.
- Code splitting por rota (já existe) + wizard/modal/galeria sob demanda; remover JS não usado; reduzir Style & Layout (content-visibility:auto + contain-intrinsic-size); prerender/SSG das páginas públicas (hoje HTML ~3 KB vazio).
- Fontes self-host (FEITO) + preload + swap + size-adjust; imagens srcset 640/960/1280, fetchpriority no hero, lazy no resto, dimensões explícitas, AVIF/WebP.
- Nota: chunking manual de vendor QUEBROU o app (React undefined) — não repetir.

## Bloco 5 — Avaliações e acessibilidade para idosos
- CTA grande "Compartilhar minha experiência" no fim da galeria e no estado vazio: ≥56 px (ideal 60–64), largura total no mobile, fonte ≥18 px semibold, raio 14, vinho #7B334B, contraste ≥7:1, sombra, foco 3 px, aria-label; rola até o formulário e foca o primeiro campo.
- Página de avaliações: base 18 px, linha 1,6, contraste 7:1, rótulos acima, erros em texto, botão 56 px, nada abaixo de 16 px.
- Lightbox: botões ≥48 px, setas/Esc, alt, contador "3 de 8", swipe.
- Publicar ≥3 depoimentos reais (Mariana cadastra); nunca fictícios; manter estado vazio com CTA.
- Admin: fila de moderação com aprovar, editar, rejeitar e destacar; AggregateRating/Review no JSON-LD só com notas reais.

## Bloco 6 — Ajustes restantes
- Alvos ≥44 px: "Falar no WhatsApp" (15 px), links/títulos dos cards (24 px), etapas 01–05 (30 px).
- Schemas: FAQPage, Service+Offer por serviço (7), BreadcrumbList, LocalBusiness com horário 8h–20h e priceRange coerente.
- Domínio dinizsitter.com.br: preparar canonical/og/sitemap/JSON-LD e 301 de pet-amor.pages.dev sem quebrar links.
- Ficha do pet: medicamentos e horários, alimentação e porção, alergias, veterinário + telefone, contato de emergência, autorização veterinária, instruções de acesso/chave, foto opcional; e-mail obrigatório (feito); consentimento LGPD explícito não pré-marcado + aviso de retenção.
- Páginas locais: 7 serviços (feito) + bairros de Osasco (Centro, Km 18, Presidente Altino, Vila Yara, Jardim D'Abril, Bela Vista), texto único.
- Admin: rate limit no login (existe), 2FA opcional, log de acessos.

## Regras
Não inventar depoimentos/números/fotos/biografia; não mudar identidade visual; não criar reservas/cobranças de teste em produção; CSP restritivo; WCAG 2.2 AA; sem any desnecessário.

## Entrega
Um commit por bloco; relatório antes/depois (Lighthouse 4 notas, LCP, TBT, CLS, JS inicial, requisições, altura da home mobile); checklist item a item com pendências; capturas do menu (fechado/aberto), /sobre-a-mariana, banner de cookies, CTA grande e lightbox em 390 px e 1280 px.
