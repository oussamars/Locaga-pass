import { createClient } from "@supabase/supabase-js";

/**
 * Supabase admin client (SECRET key). Bypasses all auth rules: used only by the
 * seed script and trusted server code to create demo users. Never import from
 * client components; the key must never reach a browser.
 */
export function createSupabaseAdminClient(url = process.env.NEXT_PUBLIC_SUPABASE_URL, secretKey = process.env.SUPABASE_SECRET_KEY) {
  if (!url || !secretKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  return createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
}
