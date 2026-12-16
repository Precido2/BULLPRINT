import { db } from "@/lib/supabase";
import { cleanQuery } from "@/lib/text";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = cleanQuery(new URL(req.url).searchParams.get("q") ?? "");
  if (q.length < 2) return json({ ok: true, traders: [], assets: [] });
  try {
    const sb = db();
    const [t, a] = await Promise.all([
      sb.from("traders").select("id, name, slug").or(`name.ilike.%${q}%,slug.ilike.%${q}%`).limit(6),
      sb.from("assets").select("id, name, symbol").or(`symbol.ilike.%${q}%,name.ilike.%${q}%`).limit(6),
    ]);
    return json({ ok: true, traders: t.data ?? [], assets: a.data ?? [] });
  } catch {
    return json({ ok: false, traders: [], assets: [] }, undefined, 503);
  }
}
