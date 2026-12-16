// Web identity without accounts. The cookie holds a follower key:
//   "web:<hex>" for anonymous browsers, or "tg:<chatId>" after linking Telegram.
// Follows are keyed on this value, so the dashboard and the bot share one state.
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const KEY_COOKIE = "bp_key";

// Chat ids are guessable, so a "tg:" cookie is only trusted with our signature on it.
function sign(key: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createHmac("sha256", secret).update(`bp_key:${key}`).digest("hex");
}

export function readFollowerKey(): string | null {
  const raw = cookies().get(KEY_COOKIE)?.value;
  if (!raw) return null;
  if (/^web:[a-f0-9]{32}$/.test(raw)) return raw;
  const [key, mac, extra] = raw.split(".");
  if (extra !== undefined || !/^tg:-?\d{1,20}$/.test(key) || !/^[a-f0-9]{64}$/.test(mac ?? "")) return null;
  return timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(sign(key), "hex")) ? key : null;
}

export function newWebKey(): string {
  return "web:" + randomBytes(16).toString("hex");
}

export function setFollowerKey(res: NextResponse, key: string) {
  res.cookies.set(KEY_COOKIE, key.startsWith("tg:") ? `${key}.${sign(key)}` : key, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
