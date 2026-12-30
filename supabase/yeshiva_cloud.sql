-- Provision the owner fingerprint separately. No credentials or user data in migrations.
create table public.yeshiva_ops_v1 (
 workspace text primary key check(workspace in ('live','qa')),
 owner_hash text not null check(owner_hash ~ '^[a-f0-9]{64}$'),
 version integer not null default 0,
 payload text not null default '{"state":null,"links":[]}',
 updated_at timestamptz not null default now()
);
alter table public.yeshiva_ops_v1 enable row level security;
revoke all on public.yeshiva_ops_v1 from public, anon, authenticated, service_role;
grant select, update(version,payload,updated_at) on public.yeshiva_ops_v1 to service_role;
