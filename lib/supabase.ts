// Server-only Supabase client. Uses the service role key, so it must never reach the browser.
// Row Level Security is enabled on every table, so anon/public keys can read nothing.
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
