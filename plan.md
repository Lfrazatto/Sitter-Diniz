# Diniz Sitter — plano operacional

## Produto

A Diniz Sitter é uma plataforma de Pet Sitter da Mariana para cães, gatos e pássaros em Osasco e região. A identidade mantém rosa, creme e vinho, mas a experiência deixa de ser apenas demonstrativa: agendamentos são persistidos no Cloudflare D1, o cliente pode consultar/cancelar a reserva e Mariana pode cancelar ou confirmar o sinal no painel `/admin`.

## Segurança e pagamentos

O painel `/admin` exige sessão HttpOnly assinada. A senha inicial e os segredos criptográficos vivem somente como secrets do Cloudflare Pages. A chave PIX é digitada exclusivamente no painel, enviada por HTTPS, cifrada no servidor com AES-GCM antes de ser salva no D1 e nunca entra no bundle público. No checkout, o servidor gera o payload PIX do sinal; o QR Code e o copia-e-cola são exibidos ao próprio pagador porque isso é necessário para efetuar a transferência. O status de pagamento só deve ser marcado como pago pela Mariana após conferência do extrato; confirmação bancária automática exigirá um provedor com webhook.

## Arquitetura publicada

- `client/src/pages/Home.tsx`: marca Diniz Sitter, fluxo de reserva, QR PIX retornado pelo servidor e área `/meus-agendamentos`.
- `client/src/pages/Admin.tsx`: login, agenda real, cancelamento, confirmação de pagamento e configuração cifrada de PIX.
- `functions/api/_lib.js`: sessões, cifragem, validação, geração do payload PIX e helpers D1.
- `functions/api/bookings.js`: criação, consulta e cancelamento do cliente.
- `functions/api/admin/*`: autenticação e operações exclusivas da Mariana.
- `db/schema.sql`: tabelas D1 de reservas, configurações privadas e auditoria.
- Cloudflare Pages: origem GitHub `Lfrazatto/Sitter-Diniz`, build `pnpm build`, saída `dist/public`, binding D1 `DB`.

## Limites assumidos

A chave PIX direta gera uma transferência para a conta vinculada, mas não fornece confirmação automática de pagamento. A confirmação automática deve ser adicionada depois com um provedor/conta que ofereça API Pix e webhook; nenhuma credencial bancária é inventada ou armazenada no código.
