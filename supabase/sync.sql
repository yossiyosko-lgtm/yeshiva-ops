-- Run in the same transaction as schema.sql, in a dedicated project.
do $$
declare t text;
begin
 foreach t in array array['suppliers','products','inventory_movements','orders','order_items','receiving_reviews','shopping_list','tickets','checklist_templates','checklist_runs','audit_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 end loop;
end $$;
revoke all on public.supplier_scorecard from anon, authenticated;
create table if not exists public.ops_snapshots (
 owner_id uuid primary key default auth.uid(),
 revision uuid not null,
 payload jsonb not null check(jsonb_typeof(payload)='object')
);
alter table public.ops_snapshots enable row level security;
revoke all on public.ops_snapshots from anon,authenticated;
grant select,insert,update on public.ops_snapshots to authenticated;
drop policy if exists own_snapshot on public.ops_snapshots;
create policy own_snapshot on public.ops_snapshots for all to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
