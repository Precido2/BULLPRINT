// Verifies Centaur webhook signatures. Header: `t=<unix>,v1=<hex>[,v1=<hex>]`; each v1 is the lowercase hex
// HMAC-SHA256 of `<t>.<raw body>` keyed by the whole secret string including the whsec_ prefix.
import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 300;

export function verifyCentaurSignature(header: string | null, rawBody: string, secrets: string[], nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secrets.length) return false;
  let timestamp: number | null = null;
  const signatures: Buffer[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.trim().split("=");
    if (key === "t") timestamp = Number(value);
    if (key === "v1" && value && /^[0-9a-f]+$/i.test(value)) signatures.push(Buffer.from(value, "hex"));
  }
  if (timestamp === null || !Number.isInteger(timestamp) || Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return false;
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    for (const sig of signatures) if (sig.length === expected.length && timingSafeEqual(sig, expected)) return true;
  }
  return false;
}

/** Secrets are comma separated so a rotation can run with the old and new secret side by side. */
export const webhookSecrets = () => (process.env.CENTAUR_WEBHOOK_SECRET ?? "").split(",").map((s) => s.trim()).filter(Boolean);
