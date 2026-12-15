/**
 * Verificação TOTP (RFC 6238) sem dependências, usando WebCrypto.
 * O segredo fica na variável de ambiente ADMIN_TOTP_SECRET (base32) e nunca
 * é enviado ao navegador. Quando a variável não existe, o 2FA fica desligado.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(value) {
  const clean = String(value).replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let buffer = 0;
  const bytes = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Segredo inválido");
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

async function hotp(secret, counter) {
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const message = new Uint8Array(8);
  let value = counter;
  for (let index = 7; index >= 0; index -= 1) {
    message[index] = value & 0xff;
    value = Math.floor(value / 256);
  }
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = signature[signature.length - 1] & 0x0f;
  const binary = ((signature[offset] & 0x7f) << 24) | (signature[offset + 1] << 16) | (signature[offset + 2] << 8) | signature[offset + 3];
  return String(binary % 1000000).padStart(6, "0");
}

/** Aceita o código atual e os vizinhos (±30 s) para tolerar relógio atrasado. */
export async function verifyTotp(secretBase32, code, at = Date.now()) {
  const digits = String(code || "").replace(/\D/g, "");
  if (digits.length !== 6) return false;
  let secret;
  try { secret = base32Decode(secretBase32); } catch { return false; }
  const counter = Math.floor(at / 30000);
  for (const step of [-1, 0, 1]) {
    if (await hotp(secret, counter + step) === digits) return true;
  }
  return false;
}

export function totpEnabled(env) {
  return Boolean(env?.ADMIN_TOTP_SECRET);
}
