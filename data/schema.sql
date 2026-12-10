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

-- ---------------------------------------------------------------------------
-- Hardening, added 10 December 2026.
--
-- The publishable key is public by design, so the insert policy above lets
-- anyone write an outcome. Nothing stopped the same report being inserted twice:
-- a double-click produced two identical rows on 9 December, and a loop could
-- have produced thousands. Since each outcome is weighted as fifteen simulated
-- applicants during training, that is enough to steer the model.
--
-- `dev` is a random per-browser id the page stores locally. It identifies a
-- browser, not a person, and the unique index below means one browser can
-- report each programme once. The page also caps how much any one programme
-- and all real reports together can influence training, so bypassing this
-- index by rotating ids still cannot swamp the prior.
--
-- Run these three statements once in the Supabase SQL editor.

alter table outcomes add column if not exists dev text;

-- Existing rows have no dev; give each a distinct placeholder so the unique
-- index can be created without discarding them.
update outcomes set dev = 'legacy-' || id::text where dev is null;

create unique index if not exists outcomes_one_per_device
  on outcomes (pid, dev);

-- Applied to the live project on 10 December 2026, along with the removal of
-- three test rows left over from development.
--
-- NOTE for whoever maintains this: the Supabase project is shared with another
-- application. Besides `outcomes` and `missing`, the public schema holds
-- `users`, `progress`, `attempts` and `leaderboard` (username, xp, rank),
-- which belong to that other app. `leaderboard` is empty and is reachable with
-- the publishable key, which looked at first like leftover template junk worth
-- dropping. It is not. Do not drop or alter those four tables from here, and do
-- not enable row-level security on them without checking whether the other
-- application relies on anonymous reads.
