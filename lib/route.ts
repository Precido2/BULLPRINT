import { NextResponse } from "next/server";
import { newWebKey, readFollowerKey, setFollowerKey } from "./identity";

export type KeyCtx = { key: string; isNew: boolean };
export function ensureKey(): KeyCtx {
  const existing = readFollowerKey();
  return { key: existing ?? newWebKey(), isNew: !existing };
}
export function json(body: unknown, ctx?: KeyCtx, status = 200) {
  const res = NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
  if (ctx?.isNew) setFollowerKey(res, ctx.key);
  return res;
}
export const bad = (error = "bad_request", status = 400) => json({ ok: false, error }, undefined, status);
