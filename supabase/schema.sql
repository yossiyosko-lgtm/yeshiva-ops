create extension if not exists "pgcrypto";

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('product_supplier', 'contractor', 'internal_worker')),
  category text,
  phone text,
  email text,
  notes text,
  active boolean default true,
  created_at timestamptz default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  unit text not null default 'יחידה',
  current_qty numeric not null default 0,
  min_qty numeric not null default 0,
  preferred_supplier_id uuid references suppliers(id) on delete set null,
  backup_supplier_id uuid references suppliers(id) on delete set null,
  last_unit_price numeric,
  notes text,
  active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  movement_type text not null check (movement_type in ('received', 'used', 'write_off', 'correction')),
  qty_delta numeric not null,
  reason text,
  related_order_id uuid,
  actor text not null default 'user',
  reverted_by_id uuid references inventory_movements(id),
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'ordered', 'partially_received', 'received', 'cancelled')),
  expected_date date,
  received_date timestamptz,
  invoice_image_url text,
  total_amount numeric,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  free_text_name text,
  qty_ordered numeric not null,
  qty_received numeric default 0,
  unit_price numeric
);

create table if not exists receiving_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete cascade,
  quality_rating int not null check (quality_rating between 1 and 5),
  on_time_status text not null check (on_time_status in ('on_time', 'slightly_late', 'very_late')),
  is_complete boolean not null default true,
  defect_notes text,
  defect_image_url text,
  created_at timestamptz default now()
);

create table if not exists shopping_list (
  id uuid primary key default gen_random_uuid(),
  item_name text not null,
  qty text default '1',
  status text not null default 'to_buy' check (status in ('to_buy', 'in_cart', 'bought')),
  linked_product_id uuid references products(id) on delete set null,
  notes text,
  created_at timestamptz default now()
);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  location text not null,
  description text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'urgent')),
  status text not null default 'open' check (status in ('open', 'waiting_contractor', 'in_progress', 'done')),
  assigned_supplier_id uuid references suppliers(id) on delete set null,
  image_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists checklist_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  phase text not null check (phase in ('departure', 'arrival', 'weekly', 'custom')),
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists checklist_runs (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references checklist_templates(id) on delete set null,
  title text not null,
  completed_items jsonb not null default '[]'::jsonb,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  started_at timestamptz default now(),
  completed_at timestamptz
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  reason text,
  actor text not null default 'user',
  created_at timestamptz default now()
);

create or replace view supplier_scorecard as
select
  s.id as supplier_id,
  s.name as supplier_name,
  count(r.id) as total_reviews,
  round(avg(r.quality_rating)::numeric, 2) as avg_quality_rating,
  round(100.0 * avg(case when r.is_complete then 1 else 0 end), 1) as completeness_pct,
  round(100.0 * avg(case when r.on_time_status = 'on_time' then 1 else 0 end), 1) as on_time_pct
from suppliers s
left join receiving_reviews r on r.supplier_id = s.id
group by s.id, s.name;
