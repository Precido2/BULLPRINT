"use client";
// "Bull explains": one call rendered as a 16s animated video on a canvas, so what plays is exactly what downloads.
import { useEffect, useRef, useState } from "react";
import { explainEvent } from "./CallExplain";
import { fmtPct, fmtPrice } from "@/lib/text";
import { LOCAL_COINS } from "@/lib/coins";
import type { FeedItem } from "@/lib/feed";

const W = 720, H = 900, SCENE = 3200, TOTAL = SCENE * 5;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const i = new Image();
  i.crossOrigin = "anonymous"; // a blocked remote logo fails to load instead of tainting the canvas
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = src;
});

export default function CallStory({ g: latest, onClose }: { g: FeedItem; onClose: () => void }) {
  const [g] = useState(latest); // frozen at open, so a feed refresh cannot restart a recording
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = useRef(0);
  const rec = useRef<MediaRecorder | null>(null);
  const spoken = useRef(-1);
  const voiceRef = useRef(false);
  const [run, setRun] = useState(0);
  const [voice, setVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [art, setArt] = useState<{ coin: HTMLImageElement | null; bull: HTMLImageElement | null }>({ coin: null, bull: null });
  const [closes, setCloses] = useState<number[]>([]);
  const ev = g.events[0];
  const mk = ev ? g.market[ev.id] : undefined;
  const sym = ev ? ev.asset.symbol.toUpperCase() : "";

  useEffect(() => {
    if (!ev) return;
    (async () => {
      const local = LOCAL_COINS.has(sym) ? await loadImg(`/coins/${sym}.svg`) : null;
      const coin = local ?? (ev.asset.logoUrl ? await loadImg(ev.asset.logoUrl) : null);
      setArt({ coin, bull: await loadImg("/logo.svg") });
    })();
    if (mk) fetch(`/api/market/candles?coin=${encodeURIComponent(mk.coin)}&range=7D`)
      .then((r) => r.json()).then((d) => d.ok && setCloses(d.candles.map((c: { c: number | null }) => c.c).filter((n: number | null) => n !== null)))
      .catch(() => {});
  }, [ev, mk, sym]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    const r = rec.current;
    if (r) { r.onstop = null; if (r.state !== "inactive") r.stop(); }
  }, []);

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !ev) return;
    const long = ev.direction === "long";
    const move = mk?.changePct ?? null;
    const good = move === null ? null : long ? move >= 0 : move <= 0;
    const tone = long ? "#4ff0a0" : "#ff7d93";
    const moveTone = good === false ? "#ff7d93" : "#4ff0a0";
    const captions = [
      `${g.trader.name} just made a call. Let me break it down.`,
      explainEvent(ev, null),
      closes.length ? `Here is ${sym} over the last 7 days, with the caller's price marked.` : "No price chart is available for this asset.",
      move === null ? "There is no live price to compare yet." : `The market is ${fmtPct(move, 2)} from the call, ${good ? "in favour of" : "against"} the ${ev.direction}.`,
      "Do your own research. Follow the trader to catch the next move.",
    ];

    const text = (s: string, y: number, size: number, color = "#fff", weight = 700, x = W / 2) => {
      c.font = `${weight} ${size}px system-ui, sans-serif`; c.fillStyle = color; c.textAlign = "center"; c.fillText(s, x, y, W - 80);
    };
    const wrap = (s: string, y: number) => {
      c.font = "500 27px system-ui, sans-serif";
      const lines = [""];
      for (const w of s.split(" ")) {
        const next = `${lines[lines.length - 1]} ${w}`.trim();
        if (c.measureText(next).width > W - 130) lines.push(w); else lines[lines.length - 1] = next;
      }
      lines.slice(0, 4).forEach((l, i) => text(l, y + i * 38, 27, "#e8ecf3", 500));
    };
    const coin = (x: number, y: number, r: number) => {
      c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = "#151a22"; c.fill(); c.clip();
      if (art.coin) c.drawImage(art.coin, x - r, y - r, r * 2, r * 2); else text(sym.slice(0, 4), y + r * 0.22, r * 0.6, "#fff", 800, x);
      c.restore();
    };

    const draw = (t: number) => {
      const n = Math.min(4, Math.floor(t / SCENE));
      const p = ease((t - n * SCENE) / 900);
      c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      [[180 + 90 * Math.sin(t / 2100), 230, tone], [540 + 90 * Math.cos(t / 1700), 640, "#3b6cff"]].forEach(([x, y, col]) => {
        const gr = c.createRadialGradient(x as number, y as number, 0, x as number, y as number, 340);
        gr.addColorStop(0, `${col}40`); gr.addColorStop(1, `${col}00`);
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
      });
      for (let i = 0; i < 5; i++) {
        c.fillStyle = "#ffffff22"; c.fillRect(30 + i * 134, 24, 124, 5);
        c.fillStyle = "#fff"; c.fillRect(30 + i * 134, 24, 124 * Math.min(1, Math.max(0, t / SCENE - i)), 5);
      }
      if (art.bull) c.drawImage(art.bull, 30, 46, 52, 52);
      c.font = "800 26px system-ui, sans-serif"; c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText("BULLPRINT", 94, 82);

      c.save(); c.globalAlpha = p; c.translate(0, (1 - p) * 36);
      if (n === 0) {
        if (art.bull) { const s = 260 * (0.8 + 0.2 * p); c.drawImage(art.bull, (W - s) / 2, 190, s, s); }
        text("Bull explains", 520, 58, "#fff", 800); text(g.trader.name, 580, 34, "#aab3c2");
      } else if (n === 1) {
        coin(W / 2, 300 + 10 * Math.sin(t / 380), 110);
        text(`$${sym}`, 500, 68, "#fff", 800);
        text(long ? "▲ LONG" : "▼ SHORT", 565, 42, tone, 800);
        text(ev.price === null ? "Price not recorded" : `Entry ${fmtPrice(ev.price)}`, 622, 32, "#cdd3dc");
      } else if (n === 2 && closes.length > 1) {
        coin(100, 170, 34);
        text(`$${sym} · 7 days`, 182, 30, "#fff", 700, 290);
        const all = ev.price === null ? closes : [...closes, ev.price];
        const lo = Math.min(...all), span = Math.max(...all) - lo || 1;
        const y = (v: number) => 620 - ((v - lo) / span) * 370;
        const upto = Math.max(2, Math.ceil(closes.length * ease((t - n * SCENE) / 2400)));
        c.beginPath();
        closes.slice(0, upto).forEach((v, i) => { const x = 60 + (i / (closes.length - 1)) * 600; if (i) c.lineTo(x, y(v)); else c.moveTo(x, y(v)); });
        c.strokeStyle = moveTone; c.lineWidth = 5; c.lineJoin = "round"; c.shadowColor = moveTone; c.shadowBlur = 20; c.stroke(); c.shadowBlur = 0;
        if (ev.price !== null) {
          c.setLineDash([10, 10]); c.strokeStyle = "#ffffff88"; c.lineWidth = 2; c.beginPath(); c.moveTo(60, y(ev.price)); c.lineTo(660, y(ev.price)); c.stroke(); c.setLineDash([]);
          text(`Call ${fmtPrice(ev.price)}`, y(ev.price) - 12, 24, "#fff", 700, 150);
        }
      } else if (n === 2 || n === 3) {
        coin(W / 2, 250, 70);
        text(move === null ? "No live price" : fmtPct(move * p, 2), 470, move === null ? 48 : 110, moveTone, 800);
        if (mk) text(`Now ${fmtPrice(mk.current)}`, 540, 34, "#cdd3dc");
        text("Market move, not the trader's verified PnL", 610, 22, "#8a93a3", 500);
      } else {
        if (art.bull) c.drawImage(art.bull, W / 2 - 90, 230, 180, 180);
        text("Read it. Check it.", 500, 52, "#fff", 800); text("Then decide.", 565, 52, tone, 800);
      }
      c.restore();

      c.fillStyle = "#ffffff12"; c.strokeStyle = "#ffffff30"; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(30, 680, W - 60, 190, 30); c.fill(); c.stroke();
      wrap(captions[n], 728);

      if (voiceRef.current && spoken.current !== n && window.speechSynthesis) {
        spoken.current = n; window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(captions[n].replace(/\$/g, "")));
      }
    };

    let id = 0;
    start.current = performance.now(); spoken.current = -1;
    const tick = (now: number) => {
      const t = Math.min(TOTAL - 1, Math.max(0, now - start.current));
      draw(t);
      if (t < TOTAL - 1) id = requestAnimationFrame(tick);
      else if (rec.current?.state === "recording") rec.current.stop();
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [run, art, closes, ev, mk, sym, g]);

  function save() {
    const el = canvas.current;
    if (!el || !el.captureStream || typeof MediaRecorder === "undefined") return setNote("This browser cannot record video. Screen-record instead.");
    const type = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    if (!type) return setNote("This browser cannot record video. Screen-record instead.");
    const chunks: Blob[] = [];
    const r = new MediaRecorder(el.captureStream(30), { mimeType: type, videoBitsPerSecond: 5_000_000 });
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(chunks, { type }));
      a.download = `bullprint-${sym}-${ev.direction}.${type.includes("mp4") ? "mp4" : "webm"}`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setSaving(false); setNote("Video saved (no voice track).");
    };
    rec.current = r; setSaving(true); setNote("Recording 16s. Keep this tab open.");
    r.start(); setRun((n) => n + 1);
  }

  if (!ev) return null;
  return (
    <div className="modal-back story-back" onClick={onClose} role="dialog" aria-modal aria-label={`Bull explains the ${sym} call`}>
      <div className="story" onClick={(e) => e.stopPropagation()}>
        <canvas ref={canvas} width={W} height={H} className="story-video" aria-label={explainEvent(ev, mk?.changePct)} />
        <div className="story-ctrl">
          <button className="btn" disabled={saving} onClick={() => setRun((n) => n + 1)}>Replay</button>
          <button className="btn" aria-pressed={voice} onClick={() => { voiceRef.current = !voice; setVoice(!voice); window.speechSynthesis?.cancel(); setRun((n) => n + 1); }} disabled={saving}>{voice ? "Voice on" : "Voice off"}</button>
          <button className="btn" disabled={saving} onClick={save}>{saving ? "Recording…" : "Save video"}</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        {note && <p className="small" role="status">{note}</p>}
      </div>
    </div>
  );
}
