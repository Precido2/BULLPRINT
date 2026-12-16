import { CHALLENGES } from "@/lib/challenges";
import { awardChallenge } from "@/lib/progress";
import { ensureKey, json, bad } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown; answers?: unknown } | null;
  const ch = CHALLENGES.find((c) => c.id === body?.id);
  if (!ch || !Array.isArray(body?.answers) || body!.answers.length !== ch.questions.length) return bad();
  const answers = body!.answers as unknown[];
  const correct = ch.questions.map((q, i) => answers[i] === q.answer);
  const explanations = ch.questions.map((q) => q.why);
  if (!correct.every(Boolean)) return json({ ok: true, passed: false, correct, explanations });
  const ctx = ensureKey();
  const result = await awardChallenge(ctx.key, ch.id);
  return json({ ok: true, passed: true, correct, explanations, ...result }, ctx);
}
