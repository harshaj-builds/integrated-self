-- Onboarding, type finder and sample-content support.

-- Type finder questions are items too: options [{label, function}, {label, function}].
alter type public.item_kind add value if not exists 'finder';

-- bank_version becomes text so sample content can be tagged 'sample'.
alter table public.items alter column bank_version drop default;
alter table public.items alter column bank_version type text using bank_version::text;
alter table public.items alter column bank_version set default '1';

alter table public.experiments add column is_sample boolean not null default false;

-- How the type was set: picked, finder, or changed later (docs/spec.md "Type finder").
alter table public.users drop constraint if exists users_type_source_check;
update public.users set type_source = 'finder' where type_source = 'quick_finder';
alter table public.users add constraint users_type_source_check
  check (type_source in ('picked', 'finder', 'changed'));

-- Set when onboarding (through Reminders) is finished.
alter table public.users add column onboarding_completed_at timestamptz;

-- Before sign-in the app reads baseline and finder questions (all of them, unfiltered,
-- so the request reveals nothing about the person). Nothing is written.
grant select on public.items to anon;
create policy items_select_anon on public.items for select to anon
  using (active and kind::text in ('baseline', 'finder'));

-- New tunable numbers.
update public.app_config set values = values || '{"finderCloseMatchRatio":0.1,"localOnboardingRetentionDays":30,"maxNotificationsPerDay":2,"reminderBodyMaxChars":110,"finderQuestions":16}'::jsonb
where id = 1;
