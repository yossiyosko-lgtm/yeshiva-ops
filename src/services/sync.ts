import { supabase } from "../lib/supabase";
import { check, read, demo } from "../db/localDb";
import type { State } from "../types/database";
// Explicit opt-in after authentication. Never silently replace the local journal.
export async function syncSnapshot() {
  if (!supabase || demo) return "local";
  const {
    data: { user },
  } = await supabase.auth.getUser();
  check(user, "נדרשת כניסה לחשבון");
  const local = await read(),
    revision = local.audit_logs[0].id;
  const client = supabase;
  const table = () => client.from("ops_snapshots");
  const { data, error } = await table()
    .select("revision")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (data?.revision === revision) return "current";
  if (data)
    check(
      local.audit_logs.some((l) => l.id === data.revision),
      "גרסה שונה בענן. הסנכרון נעצר למניעת דריסה",
    );
  const row = { owner_id: user.id, revision, payload: local };
  const result = await (
    data
      ? table()
          .update(row)
          .eq("owner_id", user.id)
          .eq("revision", data.revision)
      : table().insert(row)
  )
    .select("revision")
    .single();
  if (result.error) throw result.error;
  return "uploaded";
}
export async function fetchSnapshot(): Promise<State | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("ops_snapshots")
    .select("payload")
    .maybeSingle();
  if (error) throw error;
  return data?.payload ?? null;
}
