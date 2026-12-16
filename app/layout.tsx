import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { GameProvider } from "@/components/GameProvider";
import { LivePricesProvider } from "@/components/LivePrices";

export const metadata: Metadata = {
  title: "BULLPRINT · social trading intelligence",
  description: "Follow Centaur traders, see live market context from Hyperliquid, and get Telegram alerts the moment a trader opens a position.",
};
export const viewport: Viewport = { themeColor: "#08090b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <GameProvider>
          <LivePricesProvider>
            <AppShell>{children}</AppShell>
          </LivePricesProvider>
        </GameProvider>
      </body>
    </html>
  );
}
