import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { GameProvider } from "@/components/GameProvider";
import { LivePricesProvider } from "@/components/LivePrices";

export const metadata: Metadata = {
  title: "BULLPRINT · social trading intelligence",
  description: "Follow Centaur traders, see live market context from Hyperliquid, and get Telegram alerts the moment a trader opens a position.",
};
export const viewport: Viewport = { themeColor: "#102650", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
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
