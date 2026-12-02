-- Group 6: pending AI reads, reminders on/off, type changes.

-- A moment whose read failed (offline or a server error) waits as 'pending'.
-- reflect-read retries it by id; read_attempts counts those tries (server only).
alter table public.moments drop constraint if exists moments_read_status_check;
alter table public.moments
  add constraint moments_read_status_check check (read_status in ('ok', 'declined', 'limit', 'safety', 'pending'));
alter table public.moments add column read_attempts integer not null default 0 check (read_attempts >= 0);

-- Reminders can be turned off in Settings ("Not now" in onboarding also turns them off).
alter table public.users add column reminders_enabled boolean not null default true;

-- "type changed" marker for the wheel history (docs/spec.md "Edge cases"). Written by change-type only.
create table public.type_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  from_type text,
  to_type text not null,
  created_at timestamptz not null default now()
);
create index type_changes_user on public.type_changes (user_id, created_at);
alter table public.type_changes enable row level security;
grant select on public.type_changes to authenticated;
create policy type_changes_select on public.type_changes for select to authenticated using (user_id = (select auth.uid()));

update public.app_config set values = values || '{"maxAutoReadRetries":3}'::jsonb;
