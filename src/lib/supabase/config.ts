/**
 * Supabase address and publishable key. Both are public (they ship in the browser code anyway).
 * Vercel sets them for the live site; the fallbacks let preview deployments work too,
 * where the variables aren't set and the app would otherwise fail with a server error.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://yzbvqkfoobzkypcxuulu.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_gNIydObP7pp8scZkRzuQcA_0h_I3Aup";
