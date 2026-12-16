"use client";
import { useState } from "react";
import { useGame } from "./GameProvider";
import { XP_RULES } from "@/lib/game-defs";

type Ch = { id: string; title: string; blurb: string; questions: { q: string; options: string[] }[] };

function Challenge({ ch }: { ch: Ch }) {
  const { progress, apply } = useGame();
  const done = progress?.challengesDone.includes(ch.id) ?? false;
  const [open, setOpen] = useState(false);
  const [ans, setAns] = useState<(number | null)[]>(ch.questions.map(() => null));
  const [res, setRes] = useState<{ correct: boolean[]; explanations: string[]; passed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const r = await fetch("/api/challenge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: ch.id, answers: ans }) });
      const j = await r.json();
      if (j.ok) { setRes(j); if (j.passed) apply(j); }
    } finally { setBusy(false); }
  }
  return (
    <div className="card flat">
      <div className="row-between"><div><b>{ch.title}</b><div className="small muted">{ch.blurb}</div></div>{done ? <span className="pill long">✓ Completed</span> : <button className="btn btn-sm" onClick={() => setOpen((o) => !o)}>{open ? "Close" : `Start · +${XP_RULES.challenge} XP`}</button>}</div>
      {open && !done && (
        <div className="stack" style={{ marginTop: 14 }}>
          {ch.questions.map((q, qi) => (
            <fieldset key={qi} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 650, marginBottom: 8 }}>{qi + 1}. {q.q}</legend>
              <div className="stack" style={{ gap: 6 }}>
                {q.options.map((o, oi) => (
                  <label key={oi} className="note" style={{ cursor: "pointer", display: "flex", gap: 10, borderColor: ans[qi] === oi ? "var(--lime)" : undefined }}>
                    <input type="radio" name={`${ch.id}-${qi}`} checked={ans[qi] === oi} onChange={() => setAns((a) => a.map((v, i) => (i === qi ? oi : v)))} />{o}
                  </label>
                ))}
              </div>
              {res && <div className={`small ${res.correct[qi] ? "ok" : "error"}`} style={{ marginTop: 6 }}>{res.correct[qi] ? "Correct. " : "Not quite. "}{res.correct[qi] ? res.explanations[qi] : "Try again."}</div>}
            </fieldset>
          ))}
          <div className="row"><button className="btn btn-solid" disabled={busy || ans.some((a) => a === null)} onClick={submit}>{busy ? "Checking…" : "Submit answers"}</button>{res && !res.passed && <span className="small muted">All answers must be correct to earn XP. Retry as often as you like.</span>}</div>
        </div>
      )}
    </div>
  );
}
export default function Challenges({ items }: { items: Ch[] }) { return <div className="stack">{items.map((c) => <Challenge key={c.id} ch={c} />)}</div>; }
