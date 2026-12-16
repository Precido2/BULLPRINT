import { readFollowerKey } from "@/lib/identity";
import { getProgress } from "@/lib/progress";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return json({ ok: true, progress: await getProgress(readFollowerKey()) });
  } catch {
    return json({ ok: false, error: "progress_unavailable" }, undefined, 503);
  }
}
