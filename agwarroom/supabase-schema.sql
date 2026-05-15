-- Run this entire block in your Supabase project → SQL Editor

-- Sales table
create table if not exists sales (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  date text not null,
  amount integer not null,
  type text not null check (type in ('retainer', 'realestate', 'drone', 'custom')),
  note text default ''
);

-- Settings table (always one row, id = 1)
create table if not exists settings (
  id integer primary key default 1,
  monthly_target integer not null default 15000,
  annual_goal integer not null default 100000,
  retainer_goal integer not null default 10000,
  daily_goal integer not null default 1000,
  constraint single_row check (id = 1)
);

-- Insert default settings row
insert into settings (id, monthly_target, annual_goal, retainer_goal, daily_goal)
values (1, 15000, 100000, 10000, 1000)
on conflict (id) do nothing;

-- Enable Row Level Security
alter table sales enable row level security;
alter table settings enable row level security;

-- Allow all operations for now (tighten later with auth)
create policy "allow all on sales" on sales for all using (true) with check (true);
create policy "allow all on settings" on settings for all using (true) with check (true);
