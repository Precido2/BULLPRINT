import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { GameProvider } from "@/components/GameProvider";
import { LivePricesProvider } from "@/components/LivePrices";

export const metadata: Metadata = {
  title: "BULLPRINT · social trading intelligence",
  description: "Follow Centaur traders, see live market context from Hyperliquid, and get Telegram alerts the moment a trader opens a position.",
};
export const viewport: Viewport = { themeColor: "#0b0b0d", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Runs before first paint so the saved theme never flashes the wrong colours.
const THEME_INIT = `(function(){try{var t=localStorage.getItem("bp-theme");if(t!=="light"&&t!=="dark")t="dark";document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?"#f2f2f4":"#0b0b0d")}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <GameProvider>
          <LivePricesProvider>
            <AppShell bot={process.env.TELEGRAM_BOT_USERNAME}>{children}</AppShell>
          </LivePricesProvider>
        </GameProvider>
      </body>
    </html>
  );
}
