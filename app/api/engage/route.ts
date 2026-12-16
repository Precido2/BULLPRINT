import { ensureKey, json, bad } from "@/lib/route";
import { recordEvents } from "@/lib/progress";
import { EVENT_KINDS, type EventKind } from "@/lib/game-defs";
import { loadActivity, callsByTrader, crowdFromActivity } from "@/lib/trader-intelligence";

export const dynamic = "force-dynamic";
const REF = /^[\w.\-:]{1,64}$/;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { events?: { kind?: unknown; ref?: unknown }[] } | null;
  const raw = Array.isArray(body?.events) ? body!.events!.slice(0, 10) : [];
  const events: { kind: EventKind; ref: string }[] = [];
  for (const e of raw) {
    if (typeof e.kind !== "string" || typeof e.ref !== "string" || !REF.test(e.ref) || !EVENT_KINDS.includes(e.kind as EventKind)) return bad();
    events.push({ kind: e.kind as EventKind, ref: e.ref });
  }
  if (!events.length) return bad();
  const ctx = ensureKey();

  try {
    const extra: { kind: EventKind; ref: string }[] = [];
    for (const e of events) {
      if (e.kind === "trader_view") {
        // "Early Observer": the trader has 5 or fewer calls this week.
        const calls = callsByTrader(await loadActivity(7)).get(Number(e.ref))?.groups ?? 0;
        if (calls <= 5) extra.push({ kind: "discover_new", ref: e.ref });
      }
      if (e.kind === "asset_view") {
        // "Most crowded asset" is verified server-side against this week's data, never trusted from the client.
        const top = crowdFromActivity(await loadActivity(7))[0];
        if (top && top.symbol.toUpperCase() === e.ref.toUpperCase()) extra.push({ kind: "crowded_view", ref: e.ref });
      }
    }
    const result = await recordEvents(ctx.key, [...events, ...extra]);
    return json({ ok: true, ...result }, ctx);
  } catch (err) {
    console.error("engage failed", err instanceof Error ? err.message : err);
    return json({ ok: false, error: "engage_failed" }, undefined, 500);
  }
}
