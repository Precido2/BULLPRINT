import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "BULLPRINT · live trade calls from Centaur traders",
  description: "Follow Centaur traders. Get a Telegram alert the moment they open a position, and watch the live feed.",
};

export const viewport: Viewport = { themeColor: "#07090c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">
            <img className="brand-mark" src="/icon.svg" alt="" width={30} height={30} />
            <span>BULL<span className="accent">PRINT</span></span>
          </Link>
          <nav className="nav">
            <Link href="/">Feed</Link>
            <Link href="/traders">Traders</Link>
            <Link href="/following">Following</Link>
          </nav>
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot">
          Data by <a href="https://centaur.io" rel="noopener noreferrer">Centaur</a>. Not financial advice. Alerts are informational.
        </footer>
      </body>
    </html>
  );
}
