#!/usr/bin/env node
/**
 * Backup do banco D1 do Diniz Sitter.
 *
 * Uso:
 *   pnpm db:backup                 (usa CLOUDFLARE_API_TOKEN e o ID do banco)
 *   pnpm db:backup -- "sitter-backup-2026-12-14.sql"
 *
 * Requer CLOUDFLARE_API_TOKEN com permissão D1 Edit/Read e o ID do banco em
 * D1_DATABASE_ID (ou CLOUDFLARE_D1_DATABASE_ID). O arquivo .sql gerado pelo
 * wrangler pode ser restaurado com: pnpm exec wrangler d1 execute <banco> --remote --file=<arquivo>
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const database = process.env.D1_DATABASE_ID || process.env.CLOUDFLARE_D1_DATABASE_ID;
if (!database) {
  console.error("Defina D1_DATABASE_ID com o ID do banco D1 do projeto antes de rodar o backup.");
  process.exit(1);
}
mkdirSync("backups", { recursive: true });
const name = process.argv[2] || `backups/diniz-sitter-${new Date().toISOString().slice(0, 10)}.sql`;
const result = spawnSync("pnpm", ["exec", "wrangler", "d1", "export", database, "--remote", "--output", name], { stdio: "inherit", env: process.env });
if (result.status !== 0) process.exit(result.status || 1);
console.log(`Backup salvo em ${name}. Guarde o arquivo fora do repositório (ele contém dados pessoais).`);
