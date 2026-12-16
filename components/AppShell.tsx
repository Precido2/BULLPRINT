"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./icons";
import { LiveStatus } from "./LivePrices";
import { useGame } from "./GameProvider";

const NAV = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/feed", label: "Live Feed", icon: "feed" },
  { href: "/traders", label: "Traders", icon: "traders" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
  { href: "/markets", label: "Markets", icon: "markets" },
  { href: "/following", label: "Following", icon: "following" },
  { href: "/achievements", label: "Achievements", icon: "achievements" },
  { href: "/settings", label: "Settings", icon: "settings" },
];
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

type Hit = { href: string; label: string; sub?: string };

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [sel, setSel] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const pages = NAV.filter((n) => n.label.toLowerCase().includes(q.toLowerCase())).map((n) => ({ href: n.href, label: n.label, sub: "Page" }));
    if (q.trim().length < 2) { setHits(pages); setSel(0); return; }
    const id = setTimeout(async () => {
      try {
        const j = await (await fetch(`/api/search?q=${encodeURIComponent(q)}`)).json();
        const t = (j.traders ?? []).map((x: { id: number; name: string; slug: string | null }) => ({ href: `/traders/${x.id}`, label: x.name, sub: x.slug ? `Trader · @${x.slug}` : "Trader" }));
        const a = (j.assets ?? []).map((x: { symbol: string; name: string }) => ({ href: `/markets/${encodeURIComponent(x.symbol)}`, label: `$${x.symbol}`, sub: `Asset · ${x.name}` }));
        setHits([...t, ...a, ...pages]); setSel(0);
      } catch { setHits(pages); }
    }, 180);
    return () => clearTimeout(id);
  }, [q]);
  const go = (h?: Hit) => { if (h) { router.push(h.href); onClose(); } };
  return (
    <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-modal aria-label="Search">
      <motion.div className="palette" initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search traders, assets, pages…" aria-label="Search"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, hits.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
            else if (e.key === "Enter") go(hits[sel]);
            else if (e.key === "Escape") onClose();
          }} />
        <div style={{ maxHeight: "50vh", overflowY: "auto" }}>
          {hits.length === 0 && <div className="state" style={{ border: 0 }}>No matches</div>}
          {hits.map((h, i) => (
            <button key={h.href + h.label} className={`pi${i === sel ? " on" : ""}`} onMouseEnter={() => setSel(i)} onClick={() => go(h)}>
              <b>{h.label}</b><span className="muted small">{h.sub}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { progress } = useGame();
  const [palette, setPalette] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { setMore(false); }, [path]);

  const lv = progress?.level;
  const mobileMain = NAV.filter((n) => ["/", "/feed", "/traders", "/markets"].includes(n.href));
  const mobileMore = NAV.filter((n) => !mobileMain.includes(n));

  return (
    <div className="shell">
      <aside className="side" aria-label="Primary">
        <Link href="/" className="brand"><img src="/icon.svg" alt="" width={28} height={28} /><span>BULL<span className="accent">PRINT</span></span></Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`navitem${isActive(path, n.href) ? " active" : ""}`} aria-current={isActive(path, n.href) ? "page" : undefined}>
            <Icon name={n.icon} />{n.label}
          </Link>
        ))}
        <div className="side-foot">Centaur trader data · Hyperliquid market data. Informational only, not financial advice.</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link href="/" className="mbrand"><img src="/icon.svg" alt="" width={26} height={26} /><span>BULL<span className="accent">PRINT</span></span></Link>
          <button className="searchbtn" onClick={() => setPalette(true)} aria-label="Search"><Icon name="search" /><span>Search traders, assets…</span><kbd>/</kbd></button>
          <div className="topbar-r">
            <LiveStatus />
            <Link href="/achievements" className="xpchip" aria-label="Your level and XP">
              <span className="lvl">{lv ? lv.index + 1 : "–"}</span>
              <span style={{ display: "grid", lineHeight: 1.2 }}>
                <b style={{ fontSize: 12.5 }}>{lv?.name ?? "Rookie"}</b>
                <span className="progress" style={{ marginTop: 3 }}><motion.span initial={false} animate={{ width: `${lv?.pct ?? 0}%` }} transition={{ duration: 0.8, ease: "easeOut" }} /></span>
              </span>
            </Link>
          </div>
        </header>
        <AnimatePresence mode="wait">
          <motion.main key={path} className="wrap" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: "easeOut" }}>
            {children}
          </motion.main>
        </AnimatePresence>
        <footer className="foot">
          Trader data by <a href="https://centaur.io" rel="noopener noreferrer" className="srclink">Centaur</a> · Market data by <a href="https://hyperliquid.xyz" rel="noopener noreferrer" className="srclink">Hyperliquid</a>. Centaur positions and Hyperliquid prices are separate datasets; neither verifies the other. Not financial advice.
        </footer>
      </div>

      <nav className="bottomnav" aria-label="Primary">
        {mobileMain.map((n) => (
          <Link key={n.href} href={n.href} className={`bnitem${isActive(path, n.href) ? " active" : ""}`}><Icon name={n.icon} />{n.label === "Dashboard" ? "Home" : n.label === "Live Feed" ? "Feed" : n.label}</Link>
        ))}
        <button className={`bnitem${more ? " active" : ""}`} onClick={() => setMore((m) => !m)} aria-expanded={more}><Icon name="more" />More</button>
      </nav>
      <AnimatePresence>
        {more && (
          <motion.div className="modal-back" style={{ alignItems: "end" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)}>
            <motion.div className="palette" style={{ marginTop: 0, marginBottom: 76 }} initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} onClick={(e) => e.stopPropagation()}>
              {mobileMore.map((n) => (<Link key={n.href} href={n.href} onClick={() => setMore(false)}><Icon name={n.icon} /> {n.label}</Link>))}
            </motion.div>
          </motion.div>
        )}
        {palette && <Palette onClose={() => setPalette(false)} />}
      </AnimatePresence>
    </div>
  );
}
