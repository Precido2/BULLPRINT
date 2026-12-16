import Link from "next/link";
import { LiveStatus } from "./LivePrices";
import { TelegramLogo, XLogo } from "./SocialIcons";

const EXT = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function SiteFooter({ bot }: { bot?: string }) {
  return (
    <footer className="foot">
      <div className="foot-in glass">
        <div className="foot-cols">
          <div className="foot-about">
            <Link href="/" className="brand" style={{ padding: 0 }}><img src="/icon.svg" alt="" width={34} height={34} /><span>BULL<span className="accent">PRINT</span></span></Link>
            <p>Follow public traders, read their calls against live market prices, and get a Telegram alert when someone you follow opens a position.</p>
            <LiveStatus />
            <div className="foot-social">
              {bot && <a className="social" href={`https://t.me/${bot}`} {...EXT} aria-label="Open the BULLPRINT Telegram bot"><TelegramLogo />Telegram bot</a>}
              <a className="social" href="https://x.com/Precidoboss" {...EXT} aria-label="BULLPRINT on X, @Precidoboss"><XLogo />@Precidoboss</a>
            </div>
          </div>
          <div>
            <h4>Product</h4>
            <div className="foot-links">
              <Link href="/">Dashboard</Link><Link href="/feed">Live feed</Link><Link href="/traders">Traders</Link><Link href="/leaderboard">Leaderboard</Link><Link href="/markets">Markets</Link>
            </div>
          </div>
          <div>
            <h4>Your account</h4>
            <div className="foot-links">
              <Link href="/following">Following</Link><Link href="/achievements">Achievements</Link><Link href="/settings">Settings</Link>
            </div>
          </div>
          <div>
            <h4>About</h4>
            <div className="foot-links">
              <Link href="/about#how">How it works</Link><Link href="/about#data">Data sources</Link><Link href="/about#privacy">What we store</Link><Link href="/about#risk">Risk notice</Link>
              <Link href="/docs">Docs</Link>
              <Link href="/developers">API for developers</Link>
              <a href="https://github.com/Precido2/BULLPRINT" {...EXT}>GitHub</a>
              <a href="https://docs.centaur.io" {...EXT}>Centaur API docs</a>
            </div>
          </div>
        </div>
        <div className="foot-base">
          <span>© {new Date().getFullYear()} BULLPRINT. Informational only, not financial advice.</span>
          <a href="#" className="btn btn-sm" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top</a>
        </div>
      </div>
    </footer>
  );
}
