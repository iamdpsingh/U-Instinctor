import { generateKeyPairSync, sign, verify } from "node:crypto";

const HEADER = "v4.public.";
export const MAX_TTL_SECONDS = 900; // Hard 15-minute ceiling (ADR-0012).

function le64(n) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(n), 0);
  return buf;
}

/**
 * PASETO Pre-Authentication Encoding (PAE) preventing canonicalization ambiguity.
 */
function pae(pieces) {
  const chunks = [le64(pieces.length)];
  for (const p of pieces) {
    const buf = Buffer.isBuffer(p) ? p : Buffer.from(p, "utf8");
    chunks.push(le64(buf.length), buf);
  }
  return Buffer.concat(chunks);
}

export function generateEd25519KeyPair() {
  return generateKeyPairSync("ed25519");
}

/**
 * Signs a PASETO v4.public Ed25519 entitlement token enforcing TTL <= 15m (900s).
 */
export function signPasetoV4Public(claims, privateKey, { ttlSeconds = MAX_TTL_SECONDS, footer = "", nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0 || ttlSeconds > MAX_TTL_SECONDS) {
    throw new Error(`PASETO v4 TTL must be within 1..${MAX_TTL_SECONDS}s (ADR-0012)`);
  }
  const payloadObj = {
    ...claims,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const message = Buffer.from(JSON.stringify(payloadObj), "utf8");
  const footerBuf = Buffer.from(footer, "utf8");
  const m2 = pae([HEADER, message, footerBuf, Buffer.alloc(0)]);
  const sig = sign(null, m2, privateKey);
  const bodyB64 = Buffer.concat([message, sig]).toString("base64url");
  return footerBuf.length > 0 ? `${HEADER}${bodyB64}.${footerBuf.toString("base64url")}` : `${HEADER}${bodyB64}`;
}

/**
 * Verifies a PASETO v4.public token; expired/invalid tokens fail-closed to Local T0/T1 BYOK mode.
 */
export function verifyPasetoV4Public(token, publicKey, { nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (typeof token !== "string" || !token.startsWith(HEADER)) {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "invalid_paseto_header" };
  }
  const parts = token.split(".");
  if (parts.length !== 3 && parts.length !== 4) {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "malformed_paseto_segments" };
  }
  const raw = Buffer.from(parts[2], "base64url");
  if (raw.length <= 64) {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "truncated_paseto_payload" };
  }
  const message = raw.subarray(0, raw.length - 64);
  const sig = raw.subarray(raw.length - 64);
  const footerBuf = parts[3] ? Buffer.from(parts[3], "base64url") : Buffer.alloc(0);
  const m2 = pae([HEADER, message, footerBuf, Buffer.alloc(0)]);

  if (!verify(null, m2, publicKey, sig)) {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "invalid_ed25519_signature" };
  }

  let claims;
  try {
    claims = JSON.parse(message.toString("utf8"));
  } catch {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "invalid_claims_json" };
  }
  if (typeof claims.exp !== "number" || nowSec >= claims.exp) {
    return { valid: false, fallbackMode: "local_t0_t1_byok", reason: "entitlement_token_expired" };
  }
  return { valid: true, claims, footer: footerBuf.toString("utf8") };
}
