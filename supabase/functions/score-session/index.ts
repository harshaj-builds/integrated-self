// POST { session_id, kind: 'baseline' | 'test' | 'checkin' } with the user's access token.
// Runs after every completed baseline, test or check-in:
//   reads the user's history, runs the engine (src/engine), writes readings and
//   function_state, and recomputes focus at week boundaries.
// Idempotent per session: a second call for the same session writes nothing.
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';
import {
  applyReading,
  crossedWeekBoundary,
  decideFocus,
  FUNCTIONS,
  isType,
  localDateOf,
  nudgeTotal,
  parseConfig,
  scoreBaseline,
  scoreS,
  scoreTest,
  sortReadings,
  topOfMainFour,
  typeSuggestion,
  weekStartOf,
  type CheckinPick,
  type FunctionCode,
  type Phase,
  type Snapshots,
  type Stage,
  type StageEvent,
  type StageState,
} from '../../../src/engine/index.ts';

type Kind = 'baseline' | 'test' | 'checkin';
type FsRow = {
  function: FunctionCode;
  test_score: number | null;
  nudge_total: number;
  stage: Stage | null;
  pending_stage: Stage | null;
  pending_count: number;
  pending_at: string | null;
  measured: boolean;
  last_test_at: string | null;
};
type ItemRow = { id: string; function: FunctionCode; kind: string; baseline_eligible: boolean; options: { function?: FunctionCode; level?: number }[] };
type ResponseRow = { item_id: string; value: number; session_id: string; source: Kind; created_at: string; items: ItemRow };

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const uid = user.id;

  const body = await req.json().catch(() => ({}));
  const sessionId: unknown = body.session_id;
  const kind: unknown = body.kind;
  if (typeof sessionId !== 'string' || !['baseline', 'test', 'checkin'].includes(kind as string)) {
    return json({ error: 'bad_request' }, 400);
  }

  try {
    // ---- Load ---------------------------------------------------------------
    const [cfgRes, userRes, fsRes, readingsRes, assignRes, focusRes, doneRes] = await Promise.all([
      admin.from('app_config').select('values').eq('id', 1).maybeSingle(),
      admin.from('users').select('type, timezone, created_at, type_source, type_suggested_at').eq('id', uid).single(),
      admin.from('function_state').select('function, test_score, nudge_total, stage, pending_stage, pending_count, pending_at, measured, last_test_at').eq('user_id', uid),
      admin.from('readings').select('function, source, score, created_at').eq('user_id', uid).order('created_at'),
      admin.from('assignments').select('start_date, length_days').eq('user_id', uid),
      admin.from('focus').select('function, phase, started_at, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(1),
      admin.from('readings').select('id').eq('user_id', uid).eq('session_id', sessionId).limit(1),
    ]);
    for (const r of [userRes, fsRes, readingsRes, assignRes, focusRes, doneRes]) if (r.error) throw r.error;
    if ((doneRes.data ?? []).length) return json({ status: 'already_scored' });

    const cfg = parseConfig(cfgRes.data?.values);
    const tz: string = userRes.data.timezone || 'UTC';
    const nowIso = new Date().toISOString();
    const today = localDateOf(nowIso, tz);
    const signupDate = localDateOf(userRes.data.created_at, tz);
    const weeks = (assignRes.data ?? []).map((a) => ({ start: a.start_date as string, lengthDays: a.length_days as number }));

    const fs = new Map<FunctionCode, FsRow>();
    for (const f of FUNCTIONS) {
      fs.set(f, { function: f, test_score: null, nudge_total: 0, stage: null, pending_stage: null, pending_count: 0, pending_at: null, measured: false, last_test_at: null });
    }
    for (const row of fsRes.data ?? []) {
      fs.set(row.function, {
        function: row.function,
        test_score: num(row.test_score),
        nudge_total: Number(row.nudge_total),
        stage: row.stage,
        pending_stage: row.pending_stage,
        pending_count: row.pending_count,
        pending_at: row.pending_at,
        measured: row.measured,
        last_test_at: row.last_test_at,
      });
    }

    const { data: sessionRows, error: sErr } = await admin
      .from('responses')
      .select('item_id, value, session_id, source, created_at, items!inner(id, function, kind, baseline_eligible, options)')
      .eq('user_id', uid)
      .eq('session_id', sessionId);
    if (sErr) throw sErr;
    const session = (sessionRows ?? []) as unknown as ResponseRow[];
    if (session.length === 0 && kind !== 'checkin') return json({ error: 'empty_session' }, 400);

    // ---- Score --------------------------------------------------------------
    const newReadings: { function: FunctionCode; source: Kind; score: number; standard_error: number | null }[] = [];
    const touched = new Set<FunctionCode>();

    const setTest = (fn: FunctionCode, T: number, se: number | null, source: 'baseline' | 'test') => {
      const row = fs.get(fn)!;
      row.test_score = T;
      row.nudge_total = 0; // a new test resets nudges
      row.last_test_at = nowIso;
      newReadings.push({ function: fn, source, score: scoreS(T, 0, cfg)!, standard_error: se });
      touched.add(fn);
    };

    if (kind === 'test') {
      const fns = new Set(session.map((r) => r.items.function));
      if (fns.size !== 1 || session.some((r) => r.items.kind !== 'test')) return json({ error: 'bad_test_session' }, 400);
      const res = scoreTest(session.map((r) => Number(r.value)), cfg);
      if (res.status === 'partial') return json({ status: 'partial', answered: res.answered });
      setTest([...fns][0]!, res.T, res.standardError, 'test');
    } else if (kind === 'baseline') {
      const byFn: Partial<Record<FunctionCode, number[]>> = {};
      for (const r of session) {
        if (r.items.kind !== 'test' || !r.items.baseline_eligible) return json({ error: 'bad_baseline_session' }, 400);
        (byFn[r.items.function] ??= []).push(Number(r.value));
      }
      for (const [fn, res] of Object.entries(scoreBaseline(byFn, cfg)) as [FunctionCode, ReturnType<typeof scoreTest>][]) {
        if (res.status === 'complete') setTest(fn, res.T, res.standardError, 'baseline');
      }
    } else {
      // Check-in: recompute N for every measured function from all check-in picks.
      const { data: all, error } = await admin
        .from('responses')
        .select('value, created_at, items!inner(kind, options)')
        .eq('user_id', uid)
        .eq('source', 'checkin');
      if (error) throw error;
      const picks = new Map<FunctionCode, CheckinPick[]>();
      for (const r of (all ?? []) as unknown as { value: number; created_at: string; items: ItemRow }[]) {
        const fn = r.items.options?.[Number(r.value)]?.function;
        if (!fn) continue;
        const date = localDateOf(r.created_at, tz);
        const list = picks.get(fn) ?? [];
        list.push({ week: weekStartOf(date, weeks, signupDate, cfg), date, createdAt: r.created_at });
        picks.set(fn, list);
      }
      for (const row of fs.values()) {
        if (!row.measured || row.test_score === null) continue; // picks stored, no score
        const N = nudgeTotal(picks.get(row.function) ?? [], { measured: true, lastTestAt: row.last_test_at }, cfg);
        const before = scoreS(row.test_score, row.nudge_total, cfg);
        const after = scoreS(row.test_score, N, cfg);
        row.nudge_total = N;
        touched.add(row.function);
        if (after !== before) newReadings.push({ function: row.function, source: 'checkin', score: after!, standard_error: null });
      }
    }

    // ---- Stage rule ---------------------------------------------------------
    const events: { function: FunctionCode; event: StageEvent }[] = [];
    for (const r of newReadings) {
      const row = fs.get(r.function)!;
      const state: StageState = {
        measured: row.measured,
        stage: row.stage,
        pendingStage: row.pending_stage,
        pendingDate: row.pending_at ? localDateOf(row.pending_at, tz) : null,
        pendingCount: row.pending_count,
      };
      const { state: next, event } = applyReading(state, { score: r.score, date: today }, cfg);
      row.measured = next.measured;
      row.stage = next.stage;
      row.pending_stage = next.pendingStage;
      row.pending_count = next.pendingCount;
      row.pending_at = next.pendingStage === null ? null : next.pendingDate === state.pendingDate ? row.pending_at : nowIso;
      events.push({ function: r.function, event });
    }

    // ---- Focus (week boundaries) and type suggestion -------------------------
    let focus: { function: FunctionCode; phase: Phase; changed: boolean; reason: string } | null = null;
    let suggestedType: string | null = null;
    let focusRow: { function: FunctionCode; phase: Phase; started_at: string } | null = null;
    const type = userRes.data.type;
    if (isType(type)) {
      const states = Object.fromEntries(
        [...fs.values()].map((r) => [r.function, { measured: r.measured, stage: r.stage, score: scoreS(r.test_score, r.nudge_total, cfg) }]),
      ) as Snapshots;
      const last = focusRes.data?.[0];
      const current = last ? { function: last.function as FunctionCode, phase: last.phase as Phase, startedOn: localDateOf(last.started_at, tz) } : null;
      const isWeekBoundary = !!last && crossedWeekBoundary(localDateOf(last.created_at, tz), today, weeks, signupDate, cfg);
      const d = decideFocus({ type, states, current, today, isWeekBoundary, cfg });
      focus = d;
      if (d.changed) {
        const sameFn = current?.function === d.function;
        focusRow = { function: d.function, phase: d.phase, started_at: sameFn && last ? last.started_at : nowIso };
      }

      if (kind === 'test' && userRes.data.type_source === 'finder' && !userRes.data.type_suggested_at) {
        // Top of the main four right after each test, oldest first.
        const all = [
          ...(readingsRes.data ?? []).map((r) => ({ function: r.function as FunctionCode, source: r.source, score: Number(r.score), date: localDateOf(r.created_at, tz), createdAt: r.created_at })),
          ...newReadings.map((r) => ({ function: r.function, source: r.source, score: r.score, date: today, createdAt: nowIso })),
        ];
        const latest: Partial<Record<FunctionCode, number>> = {};
        const tops: FunctionCode[] = [];
        for (const r of sortReadings(all)) {
          latest[r.function] = r.score;
          if (r.source === 'test') {
            const top = topOfMainFour(type, latest);
            if (top) tops.push(top);
          }
        }
        suggestedType = typeSuggestion({
          type, source: 'finder', alreadySuggested: false, topAfterEachTest: tops,
          consecutive: cfg.typeSuggestionConsecutiveTests,
        });
      }
    }

    // ---- Write (one transaction) ---------------------------------------------
    const { data: outcome, error: wErr } = await admin.rpc('apply_scoring', {
      p_user: uid,
      p_session: sessionId,
      p_readings: newReadings.map((r) => ({ ...r, created_at: nowIso })),
      p_states: [...touched].map((f) => fs.get(f)!),
      p_focus: focusRow,
    });
    if (wErr) throw wErr;
    if (outcome === 'already_scored') return json({ status: 'already_scored' });
    if (suggestedType) await admin.from('users').update({ type_suggested_at: nowIso }).eq('id', uid);

    return json({
      status: 'scored',
      readings: newReadings,
      stages: events,
      focus,
      suggestedType,
    });
  } catch (e) {
    console.error('score-session', (e as Error).message);
    return json({ error: 'scoring_failed' }, 500);
  }
});
