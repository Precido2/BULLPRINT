"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./icons";
import { AssetLogo } from "./ui";
import { LiveStatus } from "./LivePrices";
import { useGame } from "./GameProvider";
import SiteFooter from "./SiteFooter";
import ThemeToggle from "./ThemeToggle";
import Globe from "./Globe";

const NAV = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/feed", label: "Live Feed", icon: "feed" },
  { href: "/traders", label: "Traders", icon: "traders" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
  { href: "/markets", label: "Markets", icon: "markets" },
  { href: "/signals", label: "Signals", icon: "markets" },
  { href: "/following", label: "Following", icon: "following" },
  { href: "/achievements", label: "Achievements", icon: "achievements" },
  { href: "/settings", label: "Settings", icon: "settings" },
];
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

// Phone bottom bar: three main pages, everything else behind Menu.
const PRIMARY = ["/", "/feed", "/markets"];
const EXTRA = [
  { href: "/docs", label: "Docs", icon: "info" },
  { href: "/developers", label: "Developers", icon: "external" },
  { href: "/about", label: "About", icon: "star" },
];

type Hit = { href: string; label: string; sub?: string; coin?: string };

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
        const a = (j.assets ?? []).map((x: { symbol: string; name: string }) => ({ href: `/markets/${encodeURIComponent(x.symbol)}`, label: `$${x.symbol}`, sub: `Asset · ${x.name}`, coin: x.symbol }));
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
              {h.coin && <AssetLogo symbol={h.coin} />}<b>{h.label}</b><span className="muted small">{h.sub}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AppShell({ children, bot }: { children: ReactNode; bot?: string }) {
  const path = usePathname();
  const { progress } = useGame();
  const [palette, setPalette] = useState(false);
  const tabs = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [menu, setMenu] = useState(false);
  const more = [...NAV.filter((n) => !PRIMARY.includes(n.href)), ...EXTRA];

  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [menu]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Keep the current page visible when the tab strip scrolls on small screens.
  useEffect(() => {
    const strip = tabs.current, on = strip?.querySelector<HTMLElement>(".active");
    if (strip && on) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
  }, [path]);

  const lv = progress?.level;
  const short = (label: string) => (label === "Live Feed" ? "Feed" : label);

  return (
    <div className="shell">
      <Globe />
      <div className="announce">
        <span><span className="hide-phone">Trader calls from Centaur, market prices from Hyperliquid. </span>Not financial advice.</span>
        <Link href="/about#risk">Read the risk notice</Link>
      </div>
      <header className="dockwrap">
        <div className="dock glass">
          <div className="dock-top">
            <Link href="/" className="brand"><img src="/icon.svg" alt="" width={34} height={34} /><span>BULL<span className="accent">PRINT</span></span></Link>
            <button className="searchbtn" onClick={() => setPalette(true)} aria-label="Search"><Icon name="search" /><span>Search traders, assets…</span><kbd>/</kbd></button>
            <div className="topbar-r">
              <LiveStatus />
              <Link href="/achievements" className="xpchip" aria-label="Your level and XP">
                <span className="lvl">{lv ? lv.index + 1 : "–"}</span>
                <span className="xpmeta">
                  <b style={{ fontSize: 12.5 }}>{lv?.name ?? "Rookie"}</b>
                  <span className="progress" style={{ marginTop: 3 }}><motion.span initial={false} animate={{ width: `${lv?.pct ?? 0}%` }} transition={{ duration: 0.8, ease: "easeOut" }} /></span>
                </span>
              </Link>
              <ThemeToggle />
            </div>
          </div>
          <nav className="tabs" ref={tabs} aria-label="Primary">
            {NAV.map((n) => {
              const on = isActive(path, n.href);
              return (
                <Link key={n.href} href={n.href} className={`tab${on ? " active" : ""}`} aria-current={on ? "page" : undefined}>
                  {on && <motion.i layoutId="lens" className="lens" style={{ borderRadius: 999 }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 28 }} />}
                  <Icon name={n.icon} /><span>{short(n.label)}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="main">
        <AnimatePresence mode="wait">
          <motion.main key={path} className="wrap" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: "easeOut" }}>
            {children}
          </motion.main>
        </AnimatePresence>
      </div>

      <SiteFooter bot={bot} />

      {menu && (
        <div className="sheet-back" onClick={() => setMenu(false)}>
          <nav id="more-menu" className="sheet" aria-label="More pages" onClick={(e) => e.stopPropagation()}>
            {more.map((n) => (
              <Link key={n.href} href={n.href} className={isActive(path, n.href) ? "on" : undefined} onClick={() => setMenu(false)}>
                <Icon name={n.icon} /><span>{n.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      )}
      <nav className="bottombar" aria-label="Primary mobile">
        {NAV.filter((n) => PRIMARY.includes(n.href)).map((n) => (
          <Link key={n.href} href={n.href} className={!menu && isActive(path, n.href) ? "on" : undefined} aria-current={isActive(path, n.href) ? "page" : undefined} onClick={() => setMenu(false)}>
            <Icon name={n.icon} /><span>{short(n.label)}</span>
          </Link>
        ))}
        <button type="button" className={menu || more.some((n) => isActive(path, n.href)) ? "on" : undefined} aria-expanded={menu} aria-controls="more-menu" onClick={() => setMenu((v) => !v)}>
          <Icon name={menu ? "close" : "menu"} /><span>Menu</span>
        </button>
      </nav>
      <AnimatePresence>
        {palette && <Palette onClose={() => setPalette(false)} />}
      </AnimatePresence>
    </div>
  );
}
