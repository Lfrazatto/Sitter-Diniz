# Notas — prompt de correções (16:34, 15/12/2026)

Arquivo original: /home/ubuntu/upload/Prompt_de_correções_—_site_Diniz_Sitter_(pet-amor.md

## Status do que já existe
- MEDIA/R2: código pronto (uploadPhoto valida tipo 2 MB, UUID key, /api/media/:key, admin mostra storage). Falta wrangler.toml + README.
- Login: rateLimit 5/15min já existe, BLOCK_MS=60s → trocar para 15 min + mensagem com minutos.
- Resend: _email.js pronto (RESEND_API_KEY, EMAIL_FROM, EMAIL_TO); produção sem secrets → manual.
- GA: measurementId vem de /api/settings (env GA_MEASUREMENT_ID), vazio em produção. Adicionar VITE_GA_ID + aviso console + snippet consent default no index.html (hash CSP).
- Sábado: saturdayLastStart 15:00 fixo em _availability.js, admin/schedule.js, client booking.ts (slotsForDate sem duração), BookingCalendar label. Regra: último início = 15:00 − duração (60 → 14:00).

## Pendente implementar
- About.tsx: aplicar PARTE A (textos exatos no prompt).
- Reviews form: CSS min-width, validação por campo (aria-invalid/describedby/foco), arquivo estilizado, esconder foto se sem MEDIA ("Foto disponível em breve") → /api/reviews GET expor photoUpload.
- Admin "Conteúdo do site" tab: /api/site-content (GET público com fallback, PUT admin, D1 tabela site_content), campos hero home/sobre, história 3 parágrafos + destaque, 3 cards, aviso legal, rodapé, email/whatsapp; máx 2000 chars; Salvar/Restaurar.
- SITE_URL: sitemap/robots gerados no build com VITE_SITE_URL; middleware troca pet-amor.pages.dev pelo domínio (PUBLIC_SITE_URL/PRIMARY_DOMAIN).
- Prerender: script pós-build com Playwright (rotas públicas), main.tsx limpa root antes de render.
- Hero srcset 640/1024/1536; footer links 44px.
- Textos: "pequenos animais" → "aves e pets ornamentais"; visita domiciliar sem "alimentação e hidratação" (catalog.ts text, servicesContent + _serviceSeo metaDescription, includes item).
- A.5 (medicamentos no passo 02): só mudar se Mariana confirmar → pendência.
- Part D pendências: fluido terapia, banho, pós-op, medicação, instituição/ano, cursos, tempo de atuação, foto do Pipo, domínio.

## Entrega esperada (Parte E)
1 arquivos alterados 1 linha cada; 2 checklist 22 itens; 3 ações manuais Cloudflare (R2 bucket diniz-media + binding MEDIA; Resend secrets; GA VITE_GA_ID; domínio); 4 capturas: /sobre-a-mariana mobile, /avaliacoes mobile, agenda sábado, admin Conteúdo; 5 pendências.
