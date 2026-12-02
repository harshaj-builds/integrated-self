import { supabase } from '@/db/client';
import {
  catchStressSooner, localDateOf, resetsHelp, scoreChart, useOnPurpose,
  type FunctionCode, type ResetRow, type TryWithFunction,
} from '@/engine';
import { loadWheel } from '@/wheel/data';

// docs/spec.md "Progress metrics". Every card is null below its threshold (hidden, never zero).
export async function loadProgress() {
  const w = await loadWheel();
  const [rRes, tRes] = await Promise.all([
    supabase.from('resets').select('started_at, caught, followup').eq('user_id', w.uid),
    supabase.from('tries').select('local_date, feel, assignments!inner(experiments!inner(function))').eq('user_id', w.uid),
  ]);
  if (rRes.error) throw rRes.error;
  if (tRes.error) throw tRes.error;
  const resets: ResetRow[] = (rRes.data ?? []).map((r) => ({
    startedOn: localDateOf(r.started_at, w.tz), startedAt: r.started_at, caught: r.caught, followup: r.followup,
  }));
  const tries: TryWithFunction[] = (tRes.data ?? []).map((t) => ({
    localDate: t.local_date,
    feel: t.feel,
    experimentFunction: (t.assignments as unknown as { experiments: { function: FunctionCode } }).experiments.function,
  }));
  const focus = w.focus?.function ?? null;
  return {
    ...w,
    catchStress: catchStressSooner(resets, w.today, w.cfg),
    chart: focus ? scoreChart(focus, w.readings, w.today, w.cfg) : null,
    resetsHelp: resetsHelp(resets, w.today, w.cfg),
    onPurpose: focus ? useOnPurpose(tries, focus, w.today, w.cfg) : null,
  };
}
