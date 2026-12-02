-- Group 5: Reflect (AI reads, consent, daily limit, delete) and the outside view (invites).

-- AI consent: null = not asked yet, true = Allow AI reads, false = Not now / turned off.
alter table public.users add column ai_consent boolean, add column ai_consent_at timestamptz;

-- Moments: the read is structured JSON; read_status says why a moment has no read.
--   ok: read shown; declined: saved without AI (no consent); limit: over the daily limit;
--   safety: the safety message instead of a read (never a read for this moment).
alter table public.moments
  add column title text,
  add column read jsonb,
  add column read_status text not null default 'declined'
    check (read_status in ('ok', 'declined', 'limit', 'safety')),
  add constraint moments_kind_check check (kind in ('decision', 'conversation', 'surprise')),
  add constraint moments_text_length check (char_length(text) between 1 and 1000),
  add constraint moments_fit_check check (fit_feedback is null or fit_feedback in ('yes', 'not_quite')),
  add constraint moments_read_matches check ((read_status = 'ok') = (read is not null));
alter table public.moments drop column ai_read;

-- Owners can change their fit answer and delete a moment (with its read and fit answer).
grant update (fit_feedback) on public.moments to authenticated;
create policy moments_update on public.moments for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant delete on public.moments to authenticated;
create policy moments_delete on public.moments for delete to authenticated
  using (user_id = (select auth.uid()));

-- One row per AI read made (saved or not), for the daily limit. Server only.
create table public.ai_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now()
);
create index ai_reads_user_date_idx on public.ai_reads (user_id, local_date);
alter table public.ai_reads enable row level security;
revoke all on public.ai_reads from anon, authenticated;

-- Invites: the invitee's first name and the function the questions are about (focus at the time).
alter table public.peer_invites
  add column invitee_name text check (invitee_name is null or char_length(btrim(invitee_name)) between 1 and 40),
  add column function public.function_code,
  add constraint peer_invites_relationship_check check (relationship is null or relationship in ('coworker', 'friend', 'partner', 'family'));

-- Tunables.
update public.app_config set values = values || '{"aiReadsPerDay":5,"peerItemsPerInvite":6,"peerSecondsPerQuestion":15,"inviteLinkBase":"https://integratedself.app/invite/#"}'::jsonb where id = 1;
