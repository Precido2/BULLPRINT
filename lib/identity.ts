// Web identity without accounts. The cookie holds a follower key:
//   "web:<hex>" for anonymous browsers, or "tg:<chatId>" after linking Telegram.
// Follows are keyed on this value, so the dashboard and the bot share one state.
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const KEY_COOKIE = "bp_key";

export function readFollowerKey(): string | null {
  return cookies().get(KEY_COOKIE)?.value ?? null;
}

export function newWebKey(): string {
  return "web:" + randomBytes(16).toString("hex");
}

export function setFollowerKey(res: NextResponse, key: string) {
  res.cookies.set(KEY_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
