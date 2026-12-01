-- Group 4: weekly check-in sessions, test result content, tunables.

-- One row per finished check-in, even with zero picks (docs/spec.md "Weekly check-in nudges").
-- item_ids: the questions shown, for the 8-week no-repeat rule.
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  session_id uuid not null,
  item_ids uuid[] not null,
  local_date date not null,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  unique (user_id, session_id)
);
create index checkins_user_created_idx on public.checkins (user_id, created_at);
alter table public.checkins enable row level security;
revoke all on public.checkins from anon, authenticated;
grant select, insert on public.checkins to authenticated;
create policy checkins_select on public.checkins for select to authenticated using (user_id = (select auth.uid()));
create policy checkins_insert on public.checkins for insert to authenticated with check (user_id = (select auth.uid()));

-- Test result "Your stage" line, one per stage (Unaware..Integrated), per function.
alter table public.function_content add column stage_lines text[] not null default '{}'
  check (cardinality(stage_lines) in (0, 5));

-- New tunables: "about the same" on the test result; test and check-in question draws.
update public.app_config set values = values || '{"resultSameThreshold":0.05,"testMaxRepeats":4,"checkinRepeatWeeks":8}'::jsonb where id = 1;
