import { supabase } from '@/db/client';
import { localDateOf, positionOf, type FunctionCode, type LocalDate, type Reading } from '@/engine';
import { loadExperiments, loadWeek, toEngine, type ExperimentRow, type WeekData } from '@/week/data';

export type FunctionContent = { function: FunctionCode; tagline: string; healthy: string[] };
export type RoleContent = { function: FunctionCode; position: number; summary: string; watch_for: string[]; why: string | null };

export type WheelData = WeekData & {
  readings: Reading[];
  lastTest: Partial<Record<FunctionCode, LocalDate>>;
  fnContent: Partial<Record<FunctionCode, FunctionContent>>;
  /** Keyed by function, for the user's own stack position. */
  roleContent: Partial<Record<FunctionCode, RoleContent>>;
};

/** Wheel tab, All eight, Your path: the week (states, focus, current experiment) plus readings and content. */
export async function loadWheel(): Promise<WheelData> {
  const week = await loadWeek();
  const [rRes, fsRes, fcRes, rcRes] = await Promise.all([
    supabase.from('readings').select('function, source, score, created_at').eq('user_id', week.uid).order('created_at'),
    supabase.from('function_state').select('function, last_test_at').eq('user_id', week.uid),
    supabase.from('function_content').select('function, tagline, healthy'),
    supabase.from('role_content').select('function, position, summary, watch_for, why'),
  ]);
  for (const r of [rRes, fsRes, fcRes, rcRes]) if (r.error) throw r.error;
  const readings: Reading[] = (rRes.data ?? []).map((r) => ({
    function: r.function, source: r.source, score: Number(r.score), date: localDateOf(r.created_at, week.tz), createdAt: r.created_at,
  }));
  const lastTest: WheelData['lastTest'] = {};
  for (const r of fsRes.data ?? []) if (r.last_test_at) lastTest[r.function] = localDateOf(r.last_test_at, week.tz);
  const fnContent: WheelData['fnContent'] = {};
  for (const r of (fcRes.data ?? []) as FunctionContent[]) fnContent[r.function] = r;
  const roleContent: WheelData['roleContent'] = {};
  for (const r of (rcRes.data ?? []) as RoleContent[]) if (positionOf(week.type, r.function) === r.position) roleContent[r.function] = r;
  return { ...week, readings, lastTest, fnContent, roleContent };
}

export type DoneBefore = { assignmentId: string; experiment: ExperimentRow; startDate: LocalDate; tries: number };

/** Function detail: the wheel data plus this function's library and its past assignments with tries. */
export async function loadFunction(fn: FunctionCode) {
  const [w, library] = await Promise.all([loadWheel(), loadExperiments({ function: fn })]);
  const byId = new Map(library.map((e) => [e.id, e]));
  const past = w.history.filter((a) => (a.status === 'done' || a.status === 'swapped') && byId.has(a.experiment_id));
  let doneBefore: DoneBefore[] = [];
  if (past.length) {
    const { data, error } = await supabase.from('tries').select('assignment_id').in('assignment_id', past.map((a) => a.id));
    if (error) throw error;
    const counts = new Map<string, number>();
    for (const t of data ?? []) counts.set(t.assignment_id, (counts.get(t.assignment_id) ?? 0) + 1);
    doneBefore = past
      .map((a) => ({ assignmentId: a.id, experiment: byId.get(a.experiment_id)!, startDate: a.start_date, tries: counts.get(a.id) ?? 0 }))
      .filter((d) => d.tries > 0)
      .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.assignmentId.localeCompare(a.assignmentId));
  }
  return { ...w, library, engineLibrary: library.map(toEngine), byId, doneBefore };
}
export type FunctionData = Awaited<ReturnType<typeof loadFunction>>;
