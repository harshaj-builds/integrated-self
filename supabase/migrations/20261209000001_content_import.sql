-- Step 5 setup: shape the content tables for the real content import (content/schema.md).

-- 1. Baseline questions are test items flagged baseline_eligible. The onboarding baseline uses
--    3 of them for each of the person's main four, so every function needs 3.
alter table public.items add column baseline_eligible boolean not null default false;
update public.items set kind = 'test', baseline_eligible = true where kind = 'baseline';
alter table public.items add constraint items_baseline_eligible_test check (not baseline_eligible or kind = 'test');
-- The 'baseline' enum value stays (Postgres cannot drop it); no item may use it any more.
alter table public.items add constraint items_no_baseline_kind check (kind <> 'baseline');
create index items_baseline_idx on public.items (function) where active and baseline_eligible;

-- Before sign-in the app reads finder questions and baseline-eligible test items (all of them,
-- unfiltered, so the request reveals nothing about the person).
drop policy items_select_anon on public.items;
create policy items_select_anon on public.items for select to anon
  using (active and (kind = 'finder' or (kind = 'test' and baseline_eligible)));

-- 2. Answer option 3 is now "Before the moment was over" (docs/spec.md "Answer scale").
update public.items
set options = replace(options::text, '"By the end of the conversation"', '"Before the moment was over"')::jsonb
where options::text like '%"By the end of the conversation"%';

-- 3. Reset copy: one row per growth-edge function (position 4), not per type. Each growth edge
--    belongs to two types. banner shows as "Built for <TYPE>: <banner>"; "{type}" in strain is
--    replaced with the person's type. Only sample rows exist so far; refuse if real ones do.
do $$
begin
  if exists (select 1 from public.reset_content where not is_sample) then
    raise exception 'reset_content has real rows; move them by hand before this migration';
  end if;
end $$;
drop table public.reset_content;
create table public.reset_content (
  function public.function_code primary key,
  banner text not null check (char_length(btrim(banner)) > 0),
  strain text not null check (char_length(btrim(strain)) > 0),
  is_sample boolean not null default false
);
alter table public.reset_content enable row level security;
revoke all on public.reset_content from anon, authenticated;
grant select on public.reset_content to authenticated;
create policy reset_content_select on public.reset_content for select to authenticated using (true);
