import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import SettingsClient from "@/components/SettingsClient";
import { Reveal } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const key = readFollowerKey();
  let muted = false;
  const linked = !!key?.startsWith("tg:");
  if (linked) {
    try { const { data } = await db().from("telegram_links").select("muted").eq("chat_id", Number(key!.slice(3))).maybeSingle(); muted = !!data?.muted; } catch { /* default */ }
  }
  return (<Reveal><h1>Settings</h1><p className="sub">Alerts, data sources and accessibility.</p><SettingsClient linked={linked} muted={muted} /></Reveal>);
}
