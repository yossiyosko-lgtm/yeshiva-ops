create table if not exists inventory_folders (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 parent_id uuid references inventory_folders(id),
 created_at timestamptz not null default now()
);
alter table products add column if not exists folder_id uuid references inventory_folders(id);
create unique index if not exists sibling_names on inventory_folders (parent_id, lower(trim(name))) nulls not distinct;
create table if not exists stock_counts (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 created_at timestamptz not null default now(),
 status text not null check (status in ('open', 'recorded', 'applied', 'cancelled')),
 completed_at timestamptz
);
create table if not exists stock_lines (
 id uuid primary key default gen_random_uuid(),
 count_id uuid not null references stock_counts(id),
 item_id uuid not null,
 name text not null,
 path text not null,
 unit text not null,
 expected numeric not null,
 actual numeric
);
create unique index if not exists counted_once on stock_lines(count_id,item_id);
alter table inventory_folders enable row level security;
alter table stock_counts enable row level security;
alter table stock_lines enable row level security;
revoke all on inventory_folders,stock_counts,stock_lines from anon,authenticated;
