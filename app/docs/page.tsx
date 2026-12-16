import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Docs · BULLPRINT", description: "How to use BULLPRINT: the live feed, traders, markets, signals, Telegram alerts and XP." };

const REPO = "https://github.com/Precido2/BULLPRINT";
const SECTIONS = [
  ["start", "Getting started"], ["feed", "Live feed"], ["traders", "Traders and leaderboard"], ["markets", "Markets"], ["signals", "Signals"],
  ["telegram", "Telegram alerts"], ["rules", "Alert rules"], ["xp", "XP and achievements"], ["reading", "Reading the numbers"], ["data", "Data and privacy"], ["api", "API"], ["build", "Run it yourself"],
] as const;

export default function DocsPage() {
  return (
    <div className="docs">
      <nav className="docs-nav glass" aria-label="Docs sections">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
      <div className="docs-body">
        <h1>BULLPRINT docs</h1>
        <p className="sub">BULLPRINT follows public traders. It collects the calls they post, sets them against live market prices, and sends you a Telegram alert when someone you follow opens a position.</p>

        <section className="card" id="start">
          <h2>Getting started</h2>
          <ol>
            <li>Open <Link href="/traders">Traders</Link> or the <Link href="/leaderboard">Leaderboard</Link> and press Follow on anyone you want to track.</li>
            <li>Open <Link href="/settings">Settings</Link> and link Telegram so alerts can reach you.</li>
            <li>Watch the <Link href="/feed">Live feed</Link> for new calls as they arrive.</li>
          </ol>
          <p>There is no sign-up. Your follows are tied to a random key stored in a cookie, and linking Telegram makes them the same on the web and in the bot.</p>
        </section>

        <section className="card" id="feed">
          <h2>Live feed</h2>
          <p>The feed is a timeline of trader calls. Use the <b>For you / Following</b> tabs to switch between everything and only the traders you follow, and the search box to find a trader or a $SYMBOL.</p>
          <div className="table-wrap"><table className="table"><thead><tr><th>Filter</th><th>Shows</th></tr></thead><tbody>
            <tr><td>All</td><td>Every call in the feed.</td></tr>
            <tr><td>Long</td><td>Calls betting the price rises.</td></tr>
            <tr><td>Short</td><td>Calls betting the price falls.</td></tr>
            <tr><td>New opens</td><td>Positions that were just opened.</td></tr>
            <tr><td>Closures</td><td>Positions that were closed.</td></tr>
          </tbody></table></div>
          <p>New posts wait behind a <b>Show posts</b> button so the list does not jump while you read. Each call can be explained step by step with the Bull explainer.</p>
        </section>

        <section className="card" id="traders">
          <h2>Traders and leaderboard</h2>
          <p>Each trader has a profile with their calls, win rate, average return and open positions. The leaderboard ranks traders by data, and every row shows how many positions were scored so you can judge how much weight a statistic deserves.</p>
        </section>

        <section className="card" id="markets">
          <h2>Markets</h2>
          <p>Every asset traders are calling, with live price, funding and volume from Hyperliquid where a matching perpetual exists. Assets without one show trader data only. Open an asset for its chart, order book and the calls made on it.</p>
        </section>

        <section className="card" id="signals">
          <h2>Signals</h2>
          <p>Signals are calculated views of what tracked traders hold right now: smart money against the crowd, early opportunities over seven days, crowd fade and top theses. They describe positioning. They do not predict price.</p>
        </section>

        <section className="card" id="telegram">
          <h2>Telegram alerts</h2>
          <p>When a trader you follow opens a position, the bot sends you a message within about a minute. Retrospective opens never trigger an alert, and you get each alert once.</p>
          <div className="table-wrap"><table className="table"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
            <tr><td><code>/start</code></td><td>Begin, or link a code from the website.</td></tr>
            <tr><td><code>/help</code></td><td>List every command.</td></tr>
            <tr><td><code>/traders</code></td><td>Show traders you can follow.</td></tr>
            <tr><td><code>/follow</code> <code>/unfollow</code></td><td>Follow or stop following a trader.</td></tr>
            <tr><td><code>/following</code></td><td>List who you follow.</td></tr>
            <tr><td><code>/positions</code></td><td>Show open positions of the traders you follow.</td></tr>
            <tr><td><code>/link</code></td><td>Get a code to link this chat to the website.</td></tr>
            <tr><td><code>/mute</code> <code>/unmute</code></td><td>Pause or resume alerts.</td></tr>
          </tbody></table></div>
        </section>

        <section className="card" id="rules">
          <h2>Smart alert rules</h2>
          <p>Get a message only when a trade matches your conditions: trader, asset, direction and minimum 30-day win rate. <Link href="/developers#rules">Build a rule</Link>, no code needed.</p>
        </section>

        <section className="card" id="xp">
          <h2>XP and achievements</h2>
          <p>XP rewards curiosity: following traders, exploring assets and finishing the short intelligence challenges on <Link href="/achievements">Achievements</Link>. It never rewards trades or returns.</p>
        </section>

        <section className="card" id="reading">
          <h2>Reading the numbers</h2>
          <ul>
            <li><b>Win rate</b> only means something next to the number of scored positions. A perfect record over three trades proves little.</li>
            <li><b>Coverage</b> is scored over sampled positions. Low coverage means the statistic describes only part of the activity.</li>
            <li><b>Market move since entry</b> compares the current price with the price recorded for the call. It is not the trader&apos;s profit or loss.</li>
            <li><b>Long</b> bets the price rises, <b>short</b> bets it falls.</li>
          </ul>
        </section>

        <section className="card" id="data">
          <h2>Data and privacy</h2>
          <p>Trader calls, statistics and open positions come from Centaur. Prices, funding and volume come from Hyperliquid. They are separate datasets, so market prices never verify a trader&apos;s position or profit. Read <Link href="/about#privacy">what we store</Link> and the <Link href="/about#risk">risk notice</Link>. Nothing here is financial advice.</p>
        </section>

        <section className="card" id="api">
          <h2>API</h2>
          <p>BULLPRINT has a free, read-only JSON API for trader calls, trader stats, the leaderboard, markets and positioning. No key is needed. See the <Link href="/developers">developer docs</Link> for endpoints and a live request tester.</p>
        </section>

        <section className="card" id="build">
          <h2>Run it yourself</h2>
          <p>BULLPRINT is an open source Next.js app. The <a href={REPO} target="_blank" rel="noopener noreferrer">README</a> shows how to run it locally, and the data flow is in <a href={`${REPO}/blob/main/docs/ARCHITECTURE.md`} target="_blank" rel="noopener noreferrer">ARCHITECTURE.md</a>.</p>
        </section>
      </div>
    </div>
  );
}
