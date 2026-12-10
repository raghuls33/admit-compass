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
-- `users`, `profiles`, `progress` and `attempts`, plus a `leaderboard` VIEW,
-- all belonging to that other app. Do not drop or alter any of them from here.
--
-- `leaderboard` is a view, not a table, so neither DROP TABLE nor ALTER TABLE
-- ... ENABLE ROW LEVEL SECURITY applies to it. It is owned by postgres with
-- security_invoker unset, so it runs with owner rights and bypasses the RLS on
-- `progress` and `profiles`: the publishable key can read every player's
-- username, xp and rank. That is what a leaderboard is for, and the owner chose
-- on 10 December 2026 to leave it that way and document the intent instead; the
-- reasoning is recorded in a COMMENT on the view itself. Checked the same day:
-- every table above has RLS enabled, and `users`, which holds password hashes,
-- has RLS on with no policies at all, so it is unreachable with the public key.
