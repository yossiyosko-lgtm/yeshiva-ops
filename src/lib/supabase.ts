import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
function client() {
  if (!url || !key || !url.startsWith("https://")) return null;
  try {
    return createClient(url, key);
  } catch {
    return null;
  }
}
export const supabase = client();
