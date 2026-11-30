-- Row-level security. Clients (role "authenticated") only ever touch their own rows.
-- anon gets nothing. service_role (Edge Functions) bypasses RLS.

do $$
declare t text;
begin
  foreach t in array array[
    'users','items','experiments','responses','readings','function_state','focus',
    'assignments','tries','no_moment_events','resets','moments',
    'peer_invites','peer_responses','apple_tokens'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- users: select / insert / update own row --------------------------------
grant select, insert, update on public.users to authenticated;
create policy users_select on public.users for select to authenticated
  using (id = (select auth.uid()));
create policy users_insert on public.users for insert to authenticated
  with check (id = (select auth.uid()));
create policy users_update on public.users for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Read/insert/update own: function_state, focus, assignments, peer_invites --
do $$
declare t text;
begin
  foreach t in array array['function_state','focus','assignments','peer_invites'] loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format($p$create policy %1$s_select on public.%1$I for select to authenticated
      using (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy %1$s_update on public.%1$I for update to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
  end loop;
end $$;


-- Insert-only (plus read own): raw events --------------------------------
do $$
declare t text;
begin
  foreach t in array array['responses','readings','resets','moments'] loop
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format($p$create policy %1$s_select on public.%1$I for select to authenticated
      using (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (user_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

-- tries and no_moment_events: insert-only, and the assignment must be yours too.
do $$
declare t text;
begin
  foreach t in array array['tries','no_moment_events'] loop
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format($p$create policy %1$s_select on public.%1$I for select to authenticated
      using (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (
        user_id = (select auth.uid())
        and exists (select 1 from public.assignments a
                    where a.id = assignment_id and a.user_id = (select auth.uid()))
      )$p$, t);
  end loop;
end $$;

-- resets: the 1-hour follow-up may fill in `followup` once, nothing else.
grant update (followup) on public.resets to authenticated;
create policy resets_followup_update on public.resets for update to authenticated
  using (user_id = (select auth.uid()) and followup is null)
  with check (user_id = (select auth.uid()));

-- Content: read-only to signed-in clients --------------------------------
grant select on public.items, public.experiments to authenticated;
create policy items_select on public.items for select to authenticated using (active);
create policy experiments_select on public.experiments for select to authenticated using (true);

-- peer_responses and apple_tokens: no grants, no policies. Server only.

-- Outside view: signed-in users read their own aggregates only.
revoke all on public.peer_outside_view from anon, authenticated;
grant select on public.peer_outside_view to authenticated;
