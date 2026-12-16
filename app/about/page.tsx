import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About · BULLPRINT" };

export default function AboutPage() {
  return (
    <div className="prose">
      <h1>About BULLPRINT</h1>
      <p className="sub">A dashboard and Telegram bot for following public traders.</p>
      <section className="card" id="how">
        <h2>How it works</h2>
        <p>BULLPRINT collects the trade calls Centaur reads from public trader channels. You follow the traders you care about, link Telegram, and receive an alert when one of them opens a position. Your follows are the same on the web and in the bot.</p>
      </section>
      <section className="card" id="data">
        <h2>Data sources</h2>
        <p>Trader calls, statistics and open positions come from Centaur. Market prices, funding and volume come from Hyperliquid. They are separate datasets: Hyperliquid prices never verify a trader&apos;s position or profit.</p>
      </section>
      <section className="card" id="privacy">
        <h2>What we store</h2>
        <p>There are no passwords or sign-ups. A cookie holds a random follower key for up to a year. Against that key we keep the traders you follow, your watchlist and your XP activity. If you link Telegram, we also store your chat ID so alerts can reach you.</p>
      </section>
      <section className="card" id="source">
        <h2>Source code</h2>
        <p>BULLPRINT is open source. Read the code, report an issue or run your own copy at <a href="https://github.com/Precido2/BULLPRINT" target="_blank" rel="noopener noreferrer">github.com/Precido2/BULLPRINT</a>. For a tour of the app, see the <Link href="/docs">docs</Link>, or build on the data with the <Link href="/developers">public API</Link>.</p>
      </section>
      <section className="card" id="risk">
        <h2>Risk notice</h2>
        <p>Nothing on BULLPRINT is financial advice or a recommendation to buy or sell. Trading digital assets, especially with leverage, can lose you all of your money. Past results do not predict future results, and public calls can be late, incomplete or wrong. Do your own research.</p>
      </section>
    </div>
  );
}
