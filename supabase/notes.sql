alter table products add column if not exists carton_sizes jsonb not null default '[]'::jsonb;
create table if not exists notes (
 id uuid primary key default gen_random_uuid(),
 body text not null,
 sketch text,
 pinned boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table notes enable row level security;
revoke all on notes from anon,authenticated;
