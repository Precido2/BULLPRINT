"use client";
import Link from "next/link";
import { fmtLivePrice, useLivePrice } from "./LivePrices";
import { fmtPct } from "@/lib/text";
import { AssetLogo } from "./ui";

export type TickerSeed = { coin: string; mark: number | null; change24hPct: number | null };

function Tick({ t }: { t: TickerSeed }) {
  const live = useLivePrice(t.coin);
  const price = live ?? t.mark;
  return (
    <Link href={`/markets/${t.coin}`} className="tick">
      <div className="row-between"><span className="row" style={{ gap: 8 }}><AssetLogo symbol={t.coin} /><b className="asset">{t.coin}</b></span>{t.change24hPct !== null && <span className={`small mono ${t.change24hPct >= 0 ? "pos" : "neg"}`}>{fmtPct(t.change24hPct, 2)}</span>}</div>
      <div className="mono" style={{ fontSize: 17, fontWeight: 650 }}>{price !== null ? fmtLivePrice(price) : "n/a"}</div>
    </Link>
  );
}
export default function Tickers({ seeds }: { seeds: TickerSeed[] }) {
  if (!seeds.length) return <div className="state">Market data is unavailable right now.</div>;
  return <div className="tickers">{seeds.map((s) => <Tick key={s.coin} t={s} />)}</div>;
}
