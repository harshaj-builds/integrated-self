// POST { type } with the user's access token. Settings > Your type (docs/spec.md "Edge cases: User changes type").
// Readings and scores stay with each function; focus is recomputed now (decideFocus with force) and a
// "type changed" marker is written to type_changes. A focus change applies from the next week's experiment.
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';
import { decideFocus, FUNCTIONS, isType, localDateOf, parseConfig, scoreS, type FunctionCode, type Phase, type Snapshots, type Stage } from '../../../src/engine/index.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const type = body.type;
  if (!isType(type)) return json({ error: 'bad_request' }, 400);

  try {
    const uid = user.id;
    const [userRes, cfgRes, fsRes, focusRes] = await Promise.all([
      admin.from('users').select('type, timezone').eq('id', uid).single(),
      admin.from('app_config').select('values').eq('id', 1).maybeSingle(),
      admin.from('function_state').select('function, test_score, nudge_total, stage, measured').eq('user_id', uid),
      admin.from('focus').select('function, phase, started_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(1),
    ]);
    for (const r of [userRes, fsRes, focusRes]) if (r.error) throw r.error;
    if (userRes.data.type === type) return json({ status: 'unchanged' });
    const cfg = parseConfig(cfgRes.data?.values);
    const tz = userRes.data.timezone || 'UTC';
    const nowIso = new Date().toISOString();

    // Functions with no row yet count as not measured.
    const states = Object.fromEntries([
      ...FUNCTIONS.map((f) => [f, { measured: false, stage: null, score: null }]),
      ...(fsRes.data ?? []).map((r) => [r.function, {
        measured: r.measured,
        stage: r.stage as Stage | null,
        score: scoreS(r.test_score === null ? null : Number(r.test_score), Number(r.nudge_total), cfg),
      }]),
    ]) as Snapshots;
    const last = focusRes.data?.[0];
    const current = last ? { function: last.function as FunctionCode, phase: last.phase as Phase, startedOn: localDateOf(last.started_at, tz) } : null;
    const d = decideFocus({ type, states, current, today: localDateOf(nowIso, tz), isWeekBoundary: false, force: true, cfg });

    const { error: tErr } = await admin.from('type_changes').insert({ user_id: uid, from_type: userRes.data.type, to_type: type });
    if (tErr) throw tErr;
    const { error: uErr } = await admin.from('users').update({ type, type_source: 'changed', type_set_at: nowIso }).eq('id', uid);
    if (uErr) throw uErr;
    if (d.changed) {
      const sameFn = current?.function === d.function;
      const { error: fErr } = await admin.from('focus').insert({
        user_id: uid, function: d.function, phase: d.phase, started_at: sameFn && last ? last.started_at : nowIso, set_by: 'system',
      });
      if (fErr) throw fErr;
    }
    return json({ status: 'changed', focus: { function: d.function, phase: d.phase, changed: d.changed } });
  } catch (e) {
    console.error('change-type', (e as Error).message);
    return json({ error: 'change_failed' }, 500);
  }
});
