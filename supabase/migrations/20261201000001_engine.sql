-- Scoring engine support (approved decisions, see src/engine).

-- S = min(5, T + N) per docs/spec.md "Nudge math".
alter table public.function_state drop column score;
alter table public.function_state
  add column score numeric(5, 3) generated always as (least(5, test_score + nudge_total)) stored;

-- Phase 4 = Integrated (all three phase goals met).
alter table public.focus drop constraint focus_phase_check;
alter table public.focus add constraint focus_phase_check check (phase between 1 and 4);

-- Content team's order for experiment picking ties.
alter table public.experiments add column sort_order integer not null default 0;

-- Device-local date of each try, for "3 counted tries per day".
alter table public.tries
  add column local_date date not null default ((now() at time zone 'utc')::date);

-- Quick-finder type suggestion (suggest once, never switch silently).
alter table public.users
  add column type_source text not null default 'picked' check (type_source in ('picked', 'quick_finder')),
  add column type_suggested_at timestamptz;

-- Scoring is idempotent per session: one reading per function per session.
alter table public.readings add column session_id uuid;
create unique index readings_user_session_function_uniq
  on public.readings (user_id, session_id, function) where session_id is not null;

-- Server config: every tunable number. Read-only to clients.
create table public.app_config (
  id smallint primary key default 1 check (id = 1),
  values jsonb not null,
  updated_at timestamptz not null default now()
);
create trigger app_config_updated_at before update on public.app_config
  for each row execute function public.set_updated_at();
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
grant select on public.app_config to authenticated;
create policy app_config_select on public.app_config for select to authenticated using (true);

-- Seed: identical to FALLBACK_CONFIG in src/engine/config.ts (enforced by a test).
insert into public.app_config (id, values) values (1, '{"maxScore":5,"itemValues":[0.5,1.5,2.5,3.5,4.5],"itemsPerTest":12,"minAnsweredPerTest":10,"itemBankSizePerFunction":24,"baselineItems":12,"baselineItemsPerFunction":3,"partialTestExpiryDays":7,"nudgePerPick":0.03,"weeklyNudgeCap":0.06,"totalNudgeCap":0.5,"clearMargin":0.1,"daysBetweenAgreeingReadings":7,"phase1TargetStage":3,"phase2TargetStage":2,"integratedTargetStage":4,"minDaysOnFocus":14,"experimentLengthDays":7,"countedTriesPerDay":3,"experimentRepeatWeeks":8,"autoStartAfterDays":3,"suggestedRetestGapDays":21,"staleTestWarningDays":60,"wheelBaseRadius":10,"wheelUnitsPerPoint":24,"wheelNotMeasuredRadius":30,"wheelCompareDays":30,"headlineStageWindowDays":14,"headlineRiseThreshold":0.2,"catchStressLastN":5,"catchStressMinAnswered":3,"scoreChartWeeks":8,"scoreChartMinReadings":2,"resetsHelpWindowDays":30,"resetsHelpMinAnswered":3,"onPurposeWindowDays":30,"onPurposeMinTries":2,"outsideViewMinPeople":2,"typeSuggestionConsecutiveTests":2}'::jsonb);
