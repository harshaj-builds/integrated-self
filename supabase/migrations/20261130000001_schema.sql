-- Integrated Self data model. Source: docs/spec.md "Inputs and data model".
-- Raw answers are stored once and never edited; scores and stages are derived.

-- Enums --------------------------------------------------------------------
create type public.function_code as enum ('Ti', 'Te', 'Fi', 'Fe', 'Ni', 'Ne', 'Si', 'Se');
create type public.item_kind as enum ('baseline', 'test', 'checkin', 'peer');
create type public.reading_source as enum ('baseline', 'test', 'checkin');
create type public.focus_set_by as enum ('system', 'user');
create type public.try_feel as enum ('awkward', 'okay', 'good');
create type public.reset_caught as enum ('early', 'partway', 'after');
create type public.reset_followup as enum ('yes', 'little', 'no');

-- Shared trigger to keep updated_at current
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- users --------------------------------------------------------------------
-- Defaults: reminder 9:00 AM and follow-up on (docs/mockups/Reminders.png),
-- experiment length 7 days (spec "Tunable parameters").
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  type text check (type ~ '^[IE][NS][TF][JP]$'),
  type_set_at timestamptz,
  timezone text not null default 'UTC',
  reminder_time time not null default '09:00',
  followup_enabled boolean not null default true,
  experiment_length_days integer not null default 7 check (experiment_length_days > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

-- items (content) ----------------------------------------------------------
-- options: [{ "label": text, "level": number }, ...]
create table public.items (
  id uuid primary key default gen_random_uuid(),
  function public.function_code not null,
  kind public.item_kind not null,
  stem text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  active boolean not null default true,
  bank_version integer not null default 1,
  created_at timestamptz not null default now()
);
create index items_function_kind_idx on public.items (function, kind) where active;

-- experiments (content) ----------------------------------------------------
create table public.experiments (
  id uuid primary key default gen_random_uuid(),
  function public.function_code not null,
  stage smallint not null check (stage between 1 and 5),
  unlock_stage smallint check (unlock_stage between 1 and 5),
  text text not null,
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array'),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index experiments_function_stage_idx on public.experiments (function, stage);

-- responses ----------------------------------------------------------------
create table public.responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  item_id uuid not null references public.items (id),
  value numeric not null,
  session_id uuid not null,
  source public.reading_source not null,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index responses_user_created_idx on public.responses (user_id, created_at);
create index responses_session_idx on public.responses (session_id);

-- readings -----------------------------------------------------------------
create table public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  function public.function_code not null,
  source public.reading_source not null,
  score numeric(5, 3) not null check (score between 0 and 5),
  standard_error numeric(5, 3),
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index readings_user_created_idx on public.readings (user_id, created_at);
create index readings_user_function_idx on public.readings (user_id, function, created_at);

-- function_state -----------------------------------------------------------
-- score is a cache of test_score + nudge_total (spec): generated, never written by hand.
-- pending_at is used by the stage rule pseudocode in the spec.
create table public.function_state (
  user_id uuid not null references public.users (id) on delete cascade,
  function public.function_code not null,
  test_score numeric(5, 3) check (test_score between 0 and 5),
  nudge_total numeric(5, 3) not null default 0 check (nudge_total >= 0),
  score numeric(5, 3) generated always as (test_score + nudge_total) stored,
  stage smallint check (stage between 1 and 5),
  pending_stage smallint check (pending_stage between 1 and 5),
  pending_count integer not null default 0,
  pending_at timestamptz,
  measured boolean not null default false,
  last_test_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, function)
);
create index function_state_user_created_idx on public.function_state (user_id, created_at);
create trigger function_state_updated_at before update on public.function_state
  for each row execute function public.set_updated_at();

-- focus --------------------------------------------------------------------
create table public.focus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  function public.function_code not null,
  phase smallint not null check (phase between 1 and 3),
  started_at timestamptz not null default now(),
  set_by public.focus_set_by not null default 'system',
  created_at timestamptz not null default now()
);
create index focus_user_created_idx on public.focus (user_id, created_at);

-- assignments --------------------------------------------------------------
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  experiment_id uuid not null references public.experiments (id),
  start_date date not null,
  length_days integer not null default 7 check (length_days > 0),
  status text not null default 'active',
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index assignments_user_created_idx on public.assignments (user_id, created_at);
create trigger assignments_updated_at before update on public.assignments
  for each row execute function public.set_updated_at();

-- tries --------------------------------------------------------------------
-- user_id is denormalised from the assignment so RLS can check ownership directly.
create table public.tries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  feel public.try_feel not null,
  note text,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index tries_user_created_idx on public.tries (user_id, created_at);
create index tries_assignment_idx on public.tries (assignment_id);

-- no_moment_events ---------------------------------------------------------
create table public.no_moment_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  date date not null,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index no_moment_events_user_created_idx on public.no_moment_events (user_id, created_at);
create index no_moment_events_assignment_idx on public.no_moment_events (assignment_id);

-- resets -------------------------------------------------------------------
create table public.resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_steps smallint not null default 0 check (completed_steps between 0 and 4),
  caught public.reset_caught,
  followup public.reset_followup,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index resets_user_created_idx on public.resets (user_id, created_at);

-- moments ------------------------------------------------------------------
create table public.moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  text text not null,
  kind text,
  ai_read text,
  fit_feedback text,
  idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index moments_user_created_idx on public.moments (user_id, created_at);

-- peer_invites / peer_responses -------------------------------------------
create table public.peer_invites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  relationship text,
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default now() + interval '14 days',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index peer_invites_user_created_idx on public.peer_invites (user_id, created_at);

-- respondent_id groups one person's answers so "2 or more people" can be counted.
create table public.peer_responses (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.peer_invites (id) on delete cascade,
  item_id uuid not null references public.items (id),
  value numeric not null,
  respondent_id uuid not null,
  created_at timestamptz not null default now(),
  unique (respondent_id, item_id)
);
create index peer_responses_invite_idx on public.peer_responses (invite_id, created_at);

-- apple_tokens (server only) ----------------------------------------------
create table public.apple_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger apple_tokens_updated_at before update on public.apple_tokens
  for each row execute function public.set_updated_at();

-- Outside view: mean peer answer per item, only when 2+ people answered it.
-- Runs as owner so it can aggregate peer_responses, which clients cannot read.
create view public.peer_outside_view with (security_invoker = false) as
select
  i.user_id,
  r.item_id,
  it.function,
  round(avg(r.value), 3) as mean_value,
  count(distinct r.respondent_id)::int as respondents
from public.peer_responses r
join public.peer_invites i on i.id = r.invite_id
join public.items it on it.id = r.item_id
where i.user_id = auth.uid()
group by i.user_id, r.item_id, it.function
having count(distinct r.respondent_id) >= 2;

-- Private storage bucket for data exports (service role only).
insert into storage.buckets (id, name, public) values ('exports', 'exports', false)
on conflict (id) do nothing;
