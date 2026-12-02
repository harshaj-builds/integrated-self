import { supabase } from '@/db/client';
import {
  addDays, currentAssignmentTries, FUNCTIONS, isType, localDateOf, pickExperiment, weekInfo, weekStartOf,
  type EngineConfig, type Experiment, type FunctionCode, type LocalDate, type Phase,
  type PersonalityType, type Snapshots, type Stage, type Try,
  firstWeek,
} from '@/engine';
import { refreshConfig } from '@/lib/config';
import { newKey } from '@/onboarding/store';
import { pending } from '@/lib/queue';
import { analyticsEnabled, STAGE_NAMES, track } from '@/telemetry/analytics';

export type ExperimentRow = {
  id: string;
  function: FunctionCode;
  stage: Stage;
  unlock_stage: Stage | null;
  sort_order: number;
  text: string;
  short_text: string | null;
  /** Sentence-case title for the Practice tab. Required for real content; samples may lack it. */
  short_title: string | null;
  why: string | null;
  framing: Record<string, string>;
  steps: string[];
  tags: string[];
};

export type AssignmentRow = {
  id: string;
  experiment_id: string;
  start_date: LocalDate;
  length_days: number;
  status: 'proposed' | 'active' | 'done' | 'swapped';
  created_at: string;
};

export type Focus = { function: FunctionCode; phase: Phase; startedAt: string };

export type WeekData = {
  uid: string;
  name: string;
  type: PersonalityType;
  tz: string;
  today: LocalDate;
  cfg: EngineConfig;
  followupEnabled: boolean;
  lengthDays: number;
  states: Snapshots;
  focus: Focus | null;
  /** The proposed or active assignment, with its experiment. */
  current: (AssignmentRow & { experiment: ExperimentRow }) | null;
  /** Not-measured focus in phase 2: "Measure Ni" card in place of an experiment. */
  measure: FunctionCode | null;
  tries: (Try & { note: string | null })[];
  noMomentToday: boolean;
  checkinDone: boolean;
  /** First experiment, before the first check-in (Day 1 empty state). */
  firstWeek: boolean;
  /** Before the last day of the first experiment: when the first check-in opens. */
  checkinOpensOn: LocalDate | null;
  history: AssignmentRow[];
  signupDate: LocalDate;
};

const EXPERIMENT_COLS = 'id, function, stage, unlock_stage, sort_order, text, short_text, short_title, why, framing, steps, tags';

export const toEngine = (e: ExperimentRow): Experiment => ({
  id: e.id, function: e.function, stage: e.stage, unlockStage: e.unlock_stage, sortOrder: e.sort_order,
});

export async function loadExperiments(filter?: { function?: FunctionCode }): Promise<ExperimentRow[]> {
  let q = supabase.from('experiments').select(EXPERIMENT_COLS).order('sort_order');
  if (filter?.function) q = q.eq('function', filter.function);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as ExperimentRow[];
}

async function uidOrThrow() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Not signed in');
  return data.user.id;
}

/** Everything Today, the experiment screens and Week summary need. */
export async function loadWeek(): Promise<WeekData> {
  const cfg = await refreshConfig();
  const uid = await uidOrThrow();
  const [userRes, fsRes, focusRes, asgRes] = await Promise.all([
    supabase.from('users').select('name, type, timezone, followup_enabled, experiment_length_days, created_at').eq('id', uid).single(),
    supabase.from('function_state').select('function, measured, stage, score').eq('user_id', uid),
    supabase.from('focus').select('function, phase, started_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('assignments').select('id, experiment_id, start_date, length_days, status, created_at').eq('user_id', uid).order('created_at'),
  ]);
  for (const r of [userRes, fsRes, focusRes, asgRes]) if (r.error) throw r.error;
  const user = userRes.data!;
  if (!isType(user.type)) throw new Error('No type set');
  const tz = user.timezone || 'UTC';
  const today = localDateOf(new Date(), tz);

  const states = Object.fromEntries(FUNCTIONS.map((f) => [f, { measured: false, stage: null, score: null }])) as unknown as Snapshots;
  for (const r of fsRes.data ?? []) {
    states[r.function] = { measured: r.measured, stage: r.stage as Stage | null, score: r.score === null ? null : Number(r.score) };
  }
  const focus: Focus | null = focusRes.data
    ? { function: focusRes.data.function, phase: focusRes.data.phase as Phase, startedAt: focusRes.data.started_at }
    : null;
  const history = (asgRes.data ?? []) as AssignmentRow[];
  const signupDate = localDateOf(user.created_at, tz);

  const base = {
    uid, name: user.name ?? '', type: user.type, tz, today, cfg, followupEnabled: user.followup_enabled,
    lengthDays: user.experiment_length_days, states, focus, history, signupDate,
  };

  let currentRow = [...history].reverse().find((a) => a.status === 'proposed' || a.status === 'active') ?? null;

  // First open three or more days after the last day: start the suggested experiment.
  if (currentRow?.status === 'active') {
    const w = weekInfo(currentRow.start_date, currentRow.length_days, today, cfg);
    if (w.over && w.autoStartDue) {
      await startNextWeek({ ...base, current: null, measure: null, tries: [], noMomentToday: false, checkinDone: false, firstWeek: false, checkinOpensOn: null }, currentRow, 'next');
      return loadWeek();
    }
  }

  // No experiment offered yet: pick one for the focus at its current stage.
  let measure: FunctionCode | null = null;
  if (!currentRow && focus) {
    const pick = await pickFor(focus.function, states, history, today, cfg);
    if (pick.kind === 'measure') measure = pick.function;
    if (pick.kind === 'experiment') {
      const { data, error } = await supabase
        .from('assignments')
        .insert({ user_id: uid, experiment_id: pick.experimentId, start_date: today, length_days: user.experiment_length_days, status: 'proposed', idempotency_key: newKey() })
        .select('id, experiment_id, start_date, length_days, status, created_at')
        .single();
      if (error) throw error;
      currentRow = data as AssignmentRow;
      history.push(currentRow);
    }
  }

  let current: WeekData['current'] = null;
  let tries: WeekData['tries'] = [];
  let noMomentToday = false;
  if (currentRow) {
    const { data: exp, error } = await supabase.from('experiments').select(EXPERIMENT_COLS).eq('id', currentRow.experiment_id).single();
    if (error) throw error;
    current = { ...currentRow, experiment: exp as unknown as ExperimentRow };

    // Tries and "No moment yet" both belong to the current assignment, so a swap starts fresh.
    if (currentRow.status === 'active') {
      const [tRes, nRes] = await Promise.all([
        supabase.from('tries').select('id, assignment_id, local_date, created_at, feel, note, idempotency_key').eq('assignment_id', currentRow.id),
        supabase.from('no_moment_events').select('id').eq('assignment_id', currentRow.id).eq('date', today).limit(1),
      ]);
      if (tRes.error) throw tRes.error;
      if (nRes.error) throw nRes.error;
      const seen = new Set((tRes.data ?? []).map((t) => t.idempotency_key));
      const queued = pending<{ assignment_id: string; local_date: string; created_at: string; feel: Try['feel']; note: string | null; idempotency_key: string }>('tries')
        .filter((t) => !seen.has(t.idempotency_key));
      // Only tries on the current assignment count on this week's screens (docs/spec.md "Week flow").
      tries = currentAssignmentTries(
        [...(tRes.data ?? []), ...queued].map((t) => ({
          id: t.idempotency_key, assignmentId: t.assignment_id, localDate: t.local_date, createdAt: t.created_at, feel: t.feel, note: t.note,
        })),
        currentRow.id,
      ).map(({ assignmentId: _a, ...t }) => t);
      noMomentToday =
        (nRes.data ?? []).length > 0 ||
        pending<{ assignment_id: string; date: string }>('no_moment_events').some((n) => n.assignment_id === currentRow!.id && n.date === today);
    }
  }

  // This week's check-in (weeks as in the scoring engine).
  const weekStart = weekStartOf(today, history.filter((a) => a.status !== 'proposed').map((a) => ({ start: a.start_date, lengthDays: a.length_days })), signupDate, cfg);
  // One checkins row per finished check-in, even with zero picks; queued ones count too.
  const { count, error: cErr } = await supabase
    .from('checkins')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', uid)
    .gte('local_date', weekStart);
  if (cErr) throw cErr;
  const queuedCheckin = pending<{ local_date: string }>('checkins').some((c) => c.local_date >= weekStart);

  // Day 1 empty state (docs/spec.md "Empty states: Day 1"): any check-in ever, queued ones too.
  const { count: everCount, error: eErr } = await supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('user_id', uid);
  if (eErr) throw eErr;
  const first = firstWeek({
    started: history.filter((a) => a.status !== 'proposed').map((a) => ({ startDate: a.start_date, lengthDays: a.length_days })),
    anyCheckin: (everCount ?? 0) > 0 || pending('checkins').length > 0,
    today,
  });
  return { ...base, current, measure, tries, noMomentToday, checkinDone: (count ?? 0) > 0 || queuedCheckin, ...first };
}

async function pickFor(fn: FunctionCode, states: Snapshots, history: AssignmentRow[], startDate: LocalDate, cfg: EngineConfig) {
  const library = (await loadExperiments({ function: fn })).map(toEngine);
  return pickExperiment({
    library,
    history: history.filter((a) => a.status !== 'proposed').map((a) => ({ experimentId: a.experiment_id, startDate: a.start_date })),
    focus: fn,
    focusStage: states[fn].measured ? (states[fn].stage as Stage | null) : null,
    startDate,
    cfg,
  });
}

/** The experiment "Try the next … experiment" would start: the pick with the current one counted as done. */
export async function suggestedNext(d: WeekData): Promise<ExperimentRow | null> {
  if (!d.focus || !d.current) return null;
  const history = d.history.map((a) => (a.id === d.current!.id ? { ...a, status: 'done' as const } : a));
  const pick = await pickFor(d.focus.function, d.states, history, nextStart(d.current, d.today), d.cfg);
  if (pick.kind !== 'experiment') return null;
  const { data } = await supabase.from('experiments').select(EXPERIMENT_COLS).eq('id', pick.experimentId).single();
  return (data as unknown as ExperimentRow) ?? null;
}

/** Usage data (only when switched on): the started experiment's function and stage, never its text. */
async function trackStarted(experimentId: string | null) {
  if (!experimentId || !analyticsEnabled()) return;
  const { data } = await supabase.from('experiments').select('function, stage').eq('id', experimentId).single();
  const stage = data ? STAGE_NAMES[data.stage - 1] : undefined;
  if (data && stage) track('experiment_started', { function: data.function, stage });
}

/** A new week starts the day after the last day, or today if that has passed. */
export function nextStart(a: Pick<AssignmentRow, 'start_date' | 'length_days'>, today: LocalDate): LocalDate {
  const dayAfter = addDays(a.start_date, a.length_days);
  return dayAfter > today ? dayAfter : today;
}

export type NextChoice = 'keep' | 'next' | { experimentId: string };

/** Week summary choice: close this week and start the next one. */
export async function startNextWeek(d: WeekData, old: AssignmentRow, choice: NextChoice) {
  let experimentId: string | null = null;
  if (choice === 'keep') experimentId = old.experiment_id;
  else if (choice === 'next') experimentId = (await suggestedNext({ ...d, current: d.current ?? ({ ...old } as WeekData['current']) }))?.id ?? old.experiment_id;
  else experimentId = choice.experimentId;

  const { error: e1 } = await supabase.from('assignments').update({ status: 'done' }).eq('id', old.id);
  if (e1) throw e1;
  const { error: e2 } = await supabase.from('assignments').insert({
    user_id: d.uid, experiment_id: experimentId, start_date: nextStart(old, d.today),
    length_days: d.lengthDays, status: 'active', idempotency_key: newKey(),
  });
  if (e2) throw e2;
  await trackStarted(experimentId).catch(() => {});
}

/** "Start this experiment": the proposed assignment becomes this week's, from today. */
export async function startProposed(a: AssignmentRow, today: LocalDate) {
  const { error } = await supabase.from('assignments').update({ status: 'active', start_date: today }).eq('id', a.id);
  if (error) throw error;
  await trackStarted(a.experiment_id).catch(() => {});
}

/**
 * Library "Choose": a new assignment with the week's start date and length, so the day count
 * stays and the tries start at 0. Choosing an experiment dropped earlier this week is also new.
 */
export async function swapTo(d: WeekData, experimentId: string) {
  const cur = d.current;
  if (!cur) throw new Error('No experiment this week');
  if (cur.status === 'proposed') {
    const { error } = await supabase.from('assignments').update({ experiment_id: experimentId }).eq('id', cur.id);
    if (error) throw error;
    return;
  }
  const { error: e1 } = await supabase.from('assignments').update({ status: 'swapped' }).eq('id', cur.id);
  if (e1) throw e1;
  const { error: e2 } = await supabase.from('assignments').insert({
    user_id: d.uid, experiment_id: experimentId, start_date: cur.start_date, length_days: cur.length_days,
    status: 'active', idempotency_key: newKey(),
  });
  if (e2) throw e2;
  await trackStarted(experimentId).catch(() => {});
}
