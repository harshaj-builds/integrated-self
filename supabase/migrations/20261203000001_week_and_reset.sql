-- Group 2: Today, experiments, tries, stress reset (docs/spec.md "Today and the week: copy
-- rules" and "Stress reset").

-- Experiments: short text, why line, framing per stack position.
alter table public.experiments
  add column short_text text,
  add column why text,
  add column framing jsonb not null default '{}'::jsonb check (jsonb_typeof(framing) = 'object');

-- Assignment lifecycle: proposed (offered, not started) -> active -> done | swapped.
alter table public.assignments
  add constraint assignments_status_check check (status in ('proposed', 'active', 'done', 'swapped'));

-- "Skip" on Log a try logs the try with no feel.
alter table public.tries alter column feel drop not null;

-- Per-type reset copy (steps 1-3). Read-only for signed-in users.
create table public.reset_content (
  type text primary key check (type in (
    'INTJ','INTP','ENTJ','ENTP','INFJ','INFP','ENFJ','ENFP',
    'ISTJ','ISFJ','ESTJ','ESFJ','ISTP','ISFP','ESTP','ESFP')),
  tagline text not null,
  strain text not null,
  is_sample boolean not null default false
);
alter table public.reset_content enable row level security;
revoke all on public.reset_content from anon, authenticated;
grant select on public.reset_content to authenticated;
create policy reset_content_select on public.reset_content for select to authenticated using (true);

-- New tunables.
update public.app_config set values = values || '{"resetBreathRounds":3,"resetBreathInSeconds":4,"resetBreathOutSeconds":6,"resetGroundSeconds":30,"resetFollowupMinutes":60,"greetingAfternoonHour":12,"greetingEveningHour":18,"checkinQuestionsPerWeek":3,"checkinMinutes":2,"testMinutes":3}'::jsonb where id = 1;
