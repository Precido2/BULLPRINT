import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import FollowButton from "@/components/FollowButton";
import LinkForm from "@/components/LinkForm";
import Link from "next/link";
import { Reveal, AssetLogo } from "@/components/ui";
import WatchButton from "@/components/WatchButton";

export const dynamic = "force-dynamic";

export default async function FollowingPage() {
  const key = readFollowerKey();
  const bot = process.env.TELEGRAM_BOT_USERNAME ?? "";
  let follows: { trader_id: number; trader_name: string; trader_handle: string | null }[] = [];
  let error: string | null = null;
  try {
    if (key) {
      const { data } = await db().from("follows").select("trader_id, trader_name, trader_handle").eq("follower_key", key).order("created_at");
      follows = (data ?? []).map((r) => ({ trader_id: Number(r.trader_id), trader_name: r.trader_name, trader_handle: r.trader_handle }));
    }
  } catch {
    error = "Couldn't load your follows right now.";
  }

  let watch: { asset_id: number; symbol: string; logo: string | null }[] = [];
  try {
    if (key) {
      const { data } = await db().from("watchlist").select("asset_id, symbol").eq("follower_key", key).order("created_at");
      const ids = (data ?? []).map((w) => Number(w.asset_id));
      const { data: a } = ids.length ? await db().from("assets").select("id, logo_url").in("id", ids) : { data: [] as { id: number; logo_url: string | null }[] };
      const logos = new Map((a ?? []).map((x) => [Number(x.id), x.logo_url]));
      watch = (data ?? []).map((w) => ({ asset_id: Number(w.asset_id), symbol: w.symbol, logo: logos.get(Number(w.asset_id)) ?? null }));
    }
  } catch { /* watchlist is optional here */ }

  const isWeb = !key || key.startsWith("web:");
  const deepLink = isWeb && bot ? `https://t.me/${bot}?start=w_${(key ?? "").slice(4) || "new"}` : null;
  const linked = key?.startsWith("tg:");

  return (
    <>
      <Reveal><h1>Following</h1></Reveal>
      <p className="sub">Your follows are shared between this dashboard and the Telegram bot.</p>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>Telegram alerts</h2>
        {linked ? (
          <p className="ok" style={{ margin: 0 }}>Connected. Alerts go to your Telegram chat.</p>
        ) : (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              Open the bot and send <code>/link</code> to get a 6-character code, then enter it here. Or{" "}
              {deepLink ? <a href={deepLink} rel="noopener noreferrer">open the bot directly</a> : "message the bot"} to move your follows over.
            </p>
            <LinkForm />
          </>
        )}
      </section>

      {error && <div className="state error">{error}</div>}
      {!error && follows.length === 0 && (
        <div className="state">You aren't following anyone yet. <a href="/traders">Browse traders</a>.</div>
      )}
      <h2>Traders</h2>
      <div className="grid">
        {follows.map((f) => (
          <div className="card card-head" key={f.trader_id}>
            <div>
              <a className="name" href={`/traders/${f.trader_id}`} style={{ textDecoration: "none" }}>{f.trader_name}</a>
              {f.trader_handle && <div className="muted small">@{f.trader_handle}</div>}
            </div>
            <FollowButton traderId={f.trader_id} initiallyFollowing />
          </div>
        ))}
      </div>
      <h2 style={{ marginTop: 22 }}>Watchlist</h2>
      {watch.length === 0 ? <div className="state">No watched assets yet. Star an asset on the <Link href="/markets" className="srclink">Markets</Link> page.</div> : (
        <div className="grid g3">{watch.map((w) => (<div key={w.asset_id} className="card card-head"><Link href={`/markets/${encodeURIComponent(w.symbol)}`} className="row" style={{ gap: 10 }}><AssetLogo symbol={w.symbol} url={w.logo} /><b className="asset">${w.symbol}</b></Link><WatchButton assetId={w.asset_id} initially small /></div>))}</div>
      )}
    </>
  );
}
