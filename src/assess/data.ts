import Storage from 'expo-sqlite/kv-store';
import { supabase } from '@/db/client';
import {
  FUNCTIONS, localDateOf, pickCheckinItems, pickTestItems, seededShuffle, weekStartOf,
  type EngineConfig, type FunctionCode, type LocalDate, type Stage, type StageEvent,
} from '@/engine';
import { refreshConfig } from '@/lib/config';
import { enqueueAll } from '@/lib/queue';
import { newKey } from '@/onboarding/store';
import { loadWeek, type ExperimentRow } from '@/week/data';

// docs/spec.md "Weekly check-in nudges", "Test and baseline scoring", "Test result copy".

type Option = { label: string; function?: FunctionCode; level?: number };
type ItemRow = { id: string; function: FunctionCode; stem: string; options: Option[] };

async function uid(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in');
  return id;
}

async function activeItems(kind: 'test' | 'checkin', fn?: FunctionCode): Promise<ItemRow[]> {
  let q = supabase.from('items').select('id, function, stem, options').eq('kind', kind).eq('active', true);
  if (fn) q = q.eq('function', fn);
  const { data, error } = await q.order('created_at');
  if (error) throw error;
  return (data ?? []) as unknown as ItemRow[];
}

// ---- Weekly check-in ------------------------------------------------------------

export type CheckinQuestion = { id: string; stem: string; options: { label: string; index: number; function?: FunctionCode }[] };
export type CheckinData = { uid: string; today: LocalDate; sessionId: string; questions: CheckinQuestion[]; cfg: EngineConfig };

/** This week's questions: fixed for the week (seeded by week start), options shuffled per question. */
export async function loadCheckin(dev?: { at: number; stem: string }): Promise<CheckinData> {
  const week = await loadWeek();
  const weekStart = weekStartOf(
    week.today,
    week.history.filter((a) => a.status !== 'proposed').map((a) => ({ start: a.start_date, lengthDays: a.length_days })),
    week.signupDate, week.cfg,
  );
  const [bank, hist] = await Promise.all([
    activeItems('checkin'),
    supabase.from('checkins').select('item_ids, local_date').eq('user_id', week.uid),
  ]);
  if (hist.error) throw hist.error;
  const seed = `${week.uid}:${weekStart}`;
  const ids = pickCheckinItems(
    bank.map((i) => i.id),
    (hist.data ?? []).map((h) => ({ itemIds: h.item_ids as string[], date: h.local_date as LocalDate })),
    week.today, seed, week.cfg,
  );
  const byId = new Map(bank.map((i) => [i.id, i]));
  // Dev and screenshot builds only: put the question starting with `stem` at position `at`.
  const devItem = dev ? bank.find((i) => i.stem.startsWith(dev.stem)) : undefined;
  if (dev && devItem) ids.splice(dev.at, 1, devItem.id);
  const questions = ids.map((id) => {
    const item = byId.get(id)!;
    const options = item.options.map((o, index) => ({ label: o.label, index, function: o.function }));
    return { id, stem: item.stem, options: seededShuffle(options, `${seed}:${id}`) };
  });
  return { uid: week.uid, today: week.today, sessionId: newKey(), questions, cfg: week.cfg };
}

/**
 * Saves a finished check-in on the phone, then syncs: one response per pick, the check-in row
 * (so zero picks still counts), then scoring. Offline, it waits in the queue.
 */
export async function submitCheckin(d: CheckinData, picks: Record<string, number[]>) {
  const now = new Date().toISOString();
  const session = d.sessionId;
  await enqueueAll([
    ...d.questions.flatMap((q) => (picks[q.id] ?? []).map((value) => ({
      table: 'responses' as const,
      row: { user_id: d.uid, item_id: q.id, value, session_id: session, source: 'checkin', idempotency_key: newKey(), created_at: now },
    }))),
    { table: 'checkins', row: { user_id: d.uid, session_id: session, item_ids: d.questions.map((q) => q.id), local_date: d.today, idempotency_key: newKey(), created_at: now } },
    { table: 'score', row: { idempotency_key: newKey(), session_id: session, kind: 'checkin' } },
  ]);
}

// ---- Tests ------------------------------------------------------------------------

type Answer = { value: number; key: string; at: string };
export type TestSession = {
  uid: string;
  fn: FunctionCode;
  sessionId: string;
  startedAt: string;
  items: { id: string; stem: string; options: Option[] }[];
  answers: Record<string, Answer>;
  index: number;
};

const testKey = (u: string, fn: FunctionCode) => `test:${u}:${fn}`;

export function readTest(u: string, fn: FunctionCode, cfg: EngineConfig): TestSession | null {
  try {
    const raw = Storage.getItemSync(testKey(u, fn));
    if (!raw) return null;
    const s = JSON.parse(raw) as TestSession;
    const ageDays = (Date.now() - Date.parse(s.startedAt)) / 86_400_000;
    if (ageDays > cfg.partialTestExpiryDays) {
      Storage.removeItemSync(testKey(u, fn));
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveTest(s: TestSession) {
  Storage.setItemSync(testKey(s.uid, s.fn), JSON.stringify(s));
}

const clearTest = (s: TestSession) => Storage.removeItemSync(testKey(s.uid, s.fn));

/** A saved test for this function, or a new one: 12 items, at most 4 from the last test. */
export async function startTest(fn: FunctionCode): Promise<{ session: TestSession; cfg: EngineConfig }> {
  if (!FUNCTIONS.includes(fn)) throw new Error('Unknown function');
  const [u, cfg] = await Promise.all([uid(), refreshConfig()]);
  const saved = readTest(u, fn, cfg);
  if (saved) return { session: saved, cfg };

  const [bank, last] = await Promise.all([
    activeItems('test', fn),
    supabase.from('responses').select('item_id, session_id, created_at, items!inner(function)')
      .eq('user_id', u).eq('source', 'test').eq('items.function', fn).order('created_at', { ascending: false }).limit(50),
  ]);
  if (last.error) throw last.error;
  const lastSession = last.data?.[0]?.session_id;
  const lastIds = (last.data ?? []).filter((r) => r.session_id === lastSession).map((r) => r.item_id);
  const sessionId = newKey();
  const ids = pickTestItems(bank.map((i) => i.id), lastIds, sessionId, cfg);
  if (ids.length < cfg.minAnsweredPerTest) throw new Error('Not enough test questions');
  const byId = new Map(bank.map((i) => [i.id, i]));
  const session: TestSession = {
    uid: u, fn, sessionId, startedAt: new Date().toISOString(), index: 0, answers: {},
    items: ids.map((id) => ({ id, stem: byId.get(id)!.stem, options: byId.get(id)!.options })),
  };
  saveTest(session);
  return { session, cfg };
}

/** Sends the answers and scores the test. The answers stay on the phone until this succeeds. */
export async function submitTest(s: TestSession): Promise<{ event: StageEvent | null }> {
  const rows = Object.entries(s.answers).map(([item_id, a]) => ({
    user_id: s.uid, item_id, value: a.value, session_id: s.sessionId, source: 'test' as const, idempotency_key: a.key, created_at: a.at,
  }));
  const { error } = await supabase.from('responses').upsert(rows, { onConflict: 'user_id,idempotency_key', ignoreDuplicates: true });
  if (error) throw error;
  const { data, error: fErr } = await supabase.functions.invoke<{ status: string; stages?: { function: FunctionCode; event: StageEvent }[] }>(
    'score-session', { body: { session_id: s.sessionId, kind: 'test' } },
  );
  if (fErr) throw fErr;
  if (data?.status !== 'scored' && data?.status !== 'already_scored') throw new Error('Scoring failed');
  clearTest(s);
  return { event: data.stages?.find((x) => x.function === s.fn)?.event ?? null };
}

// ---- Test result ------------------------------------------------------------------

export type TestResult = {
  fn: FunctionCode;
  cfg: EngineConfig;
  date: LocalDate;
  score: number;
  previous: { score: number; date: LocalDate } | null;
  stage: Stage;
  event: StageEvent;
  stageLine: string | null;
  /** This week's experiment, only when it is on the tested function. */
  experiment: Pick<ExperimentRow, 'short_title' | 'short_text' | 'text'> | null;
};

/**
 * Loads a scored test by session. `event` comes from score-session when the test was just taken;
 * without it (reopened later) it is read back from the saved state.
 */
export async function loadTestResult(fn: FunctionCode, sessionId: string, event: StageEvent | null): Promise<TestResult> {
  const [u, cfg] = await Promise.all([uid(), refreshConfig()]);
  const [userRes, rRes, fsRes, cRes, assignRes] = await Promise.all([
    supabase.from('users').select('timezone').eq('id', u).single(),
    supabase.from('readings').select('source, score, created_at, session_id').eq('user_id', u).eq('function', fn).order('created_at'),
    supabase.from('function_state').select('stage, pending_stage').eq('user_id', u).eq('function', fn).maybeSingle(),
    supabase.from('function_content').select('stage_lines').eq('function', fn).maybeSingle(),
    supabase.from('assignments').select('status, experiments!inner(function, short_title, short_text, text)')
      .eq('user_id', u).in('status', ['proposed', 'active']).order('created_at', { ascending: false }).limit(1),
  ]);
  for (const r of [userRes, rRes, fsRes, cRes, assignRes]) if (r.error) throw r.error;
  const tz = userRes.data!.timezone || 'UTC';
  const readings = rRes.data ?? [];
  const at = readings.findIndex((r) => r.session_id === sessionId);
  if (at < 0) throw new Error('Test not found');
  const prev = readings.slice(0, at).filter((r) => r.source === 'test' || r.source === 'baseline').at(-1);
  const fs = fsRes.data;
  if (!fs?.stage) throw new Error('Function not measured');
  const stage = fs.stage as Stage;
  const ev: StageEvent = event ?? (fs.pending_stage ? { kind: 'pending', to: fs.pending_stage as Stage } : prev ? { kind: 'none' } : { kind: 'initial', stage });
  const exp = (assignRes.data?.[0]?.experiments ?? null) as unknown as (Pick<ExperimentRow, 'short_title' | 'short_text' | 'text'> & { function: FunctionCode }) | null;
  return {
    fn, cfg, stage, event: ev,
    date: localDateOf(readings[at]!.created_at, tz),
    score: Number(readings[at]!.score),
    previous: prev ? { score: Number(prev.score), date: localDateOf(prev.created_at, tz) } : null,
    stageLine: (cRes.data?.stage_lines as string[] | undefined)?.[stage - 1] ?? null,
    experiment: exp && exp.function === fn ? exp : null,
  };
}
