"use client";
import { useEffect, useState } from "react";

type T = { id: number; name: string };

export default function RuleBuilder({ bot }: { bot?: string }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<T[]>([]);
  const [who, setWho] = useState<T>({ id: 0, name: "any trader" });
  const [asset, setAsset] = useState("");
  const [dir, setDir] = useState("a");
  const [wr, setWr] = useState(0);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const j = await (await fetch(`/api/v1/traders?limit=20${q.trim().length > 1 ? `&q=${encodeURIComponent(q.trim())}` : ""}`)).json();
        if (j.ok) setList(j.data.map((t: T) => ({ id: t.id, name: t.name })));
      } catch { /* "Any trader" still works */ }
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const sym = asset.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const options = who.id && !list.some((t) => t.id === who.id) ? [who, ...list] : list;
  const way = dir === "l" ? "a long" : dir === "s" ? "a short" : "a position";

  return (
    <div className="rule">
      <label>Find a trader<input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Peter Brandt" /></label>
      <label>Trader<select className="input" value={who.id} onChange={(e) => setWho(options.find((t) => t.id === Number(e.target.value)) ?? { id: 0, name: "any trader" })}>
        <option value={0}>Any trader</option>
        {options.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      <label>Coin or ticker<input className="input" value={sym} onChange={(e) => setAsset(e.target.value)} placeholder="BTC (empty means any)" /></label>
      <label>Direction<select className="input" value={dir} onChange={(e) => setDir(e.target.value)}>
        <option value="a">Long or short</option><option value="l">Long only</option><option value="s">Short only</option>
      </select></label>
      <label className="wide">Minimum 30-day win rate: {wr ? `${wr}%` : "off"}<input type="range" min={0} max={90} step={5} value={wr} onChange={(e) => setWr(Number(e.target.value))} /></label>
      <p className="wide" aria-live="polite">When <b>{who.name}</b> opens {way} on <b>{sym || "any asset"}</b>{wr ? `, and their win rate is at least ${wr}%` : ""}, message me.</p>
      {bot
        ? <a className="btn wide" href={`https://t.me/${bot}?start=r_${who.id}_${sym || "ANY"}_${dir}_${wr}`} target="_blank" rel="noopener noreferrer">Turn on in Telegram</a>
        : <p className="wide muted">The Telegram bot isn&apos;t configured on this site yet.</p>}
    </div>
  );
}
