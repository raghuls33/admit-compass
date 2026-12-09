-- Admit Compass shared database, for Supabase or any Postgres.
-- Run this once in the Supabase SQL editor. Anonymous visitors may insert and read,
-- but never update or delete, so one person cannot rewrite another's report.

create table if not exists outcomes (
  id   bigint generated always as identity primary key,
  pid  integer not null,                 -- programme id in data/english.json or data/extra.json
  r    text    not null check (r in ('admitted','rejected','waitlist')),
  x    jsonb   not null,                 -- the 11 model features at the time of the report
  p    real,                             -- the chance the model gave before the result was known
  ts   bigint  not null,
  created_at timestamptz default now()
);

create table if not exists missing (
  id   bigint generated always as identity primary key,
  u    text not null,                    -- university
  p    text not null,                    -- programme
  ts   bigint not null,
  created_at timestamptz default now()
);

alter table outcomes enable row level security;
alter table missing  enable row level security;

create policy "anyone can read outcomes"   on outcomes for select using (true);
create policy "anyone can report an outcome" on outcomes for insert with check (true);
create policy "anyone can read missing"    on missing  for select using (true);
create policy "anyone can report missing"  on missing  for insert with check (true);
