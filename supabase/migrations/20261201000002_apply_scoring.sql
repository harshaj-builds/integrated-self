-- Writes one scoring session atomically: readings, function_state and (optionally) a
-- new focus row. Either everything is written or nothing is, so a failed run can be
-- retried and a session is never half-scored. Server only (service_role).
create function public.apply_scoring(
  p_user uuid,
  p_session uuid,
  p_readings jsonb,
  p_states jsonb,
  p_focus jsonb
) returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.readings where user_id = p_user and session_id = p_session) then
    return 'already_scored';
  end if;

  insert into public.readings (user_id, session_id, function, source, score, standard_error, created_at)
  select p_user, p_session, r.function, r.source, r.score, r.standard_error, r.created_at
  from jsonb_to_recordset(p_readings) as r(
    function public.function_code, source public.reading_source, score numeric,
    standard_error numeric, created_at timestamptz);

  insert into public.function_state as fs (
    user_id, function, test_score, nudge_total, stage, pending_stage, pending_count,
    pending_at, measured, last_test_at)
  select p_user, s.function, s.test_score, s.nudge_total, s.stage, s.pending_stage,
         s.pending_count, s.pending_at, s.measured, s.last_test_at
  from jsonb_to_recordset(p_states) as s(
    function public.function_code, test_score numeric, nudge_total numeric, stage smallint,
    pending_stage smallint, pending_count integer, pending_at timestamptz, measured boolean,
    last_test_at timestamptz)
  on conflict (user_id, function) do update set
    test_score = excluded.test_score,
    nudge_total = excluded.nudge_total,
    stage = excluded.stage,
    pending_stage = excluded.pending_stage,
    pending_count = excluded.pending_count,
    pending_at = excluded.pending_at,
    measured = excluded.measured,
    last_test_at = excluded.last_test_at;

  if p_focus is not null then
    insert into public.focus (user_id, function, phase, set_by, started_at)
    values (p_user, (p_focus->>'function')::public.function_code, (p_focus->>'phase')::smallint,
            'system', (p_focus->>'started_at')::timestamptz);
  end if;

  return 'scored';
exception when unique_violation then
  return 'already_scored';
end $$;

revoke all on function public.apply_scoring(uuid, uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.apply_scoring(uuid, uuid, jsonb, jsonb, jsonb) to service_role;
