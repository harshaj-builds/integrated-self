// DEV ONLY (app/dev/stages.tsx): replays readings through the engine's stage rule and explains
// every step, so the rule can be checked against beta data. Uses applyReading from src/engine;
// never re-implements the rule. The wording here is developer-facing, not app copy.
import {
  applyReading, FUNCTIONS, localDateOf, NOT_MEASURED, rawStage, sortReadings, STAGE_NAMES,
  type EngineConfig, type FunctionCode, type Reading, type Stage, type StageEvent, type StageState,
} from '@/engine';

export type ReadingRow = { function: string; source: string; score: number | string; created_at: string };

export type ReplayStep = {
  date: string;
  source: string;
  score: number;
  raw: Stage;
  event: StageEvent;
  stageAfter: Stage | null;
  why: string;
};

export type FunctionReplay = {
  function: FunctionCode;
  steps: ReplayStep[];
  final: StageState;
  /** Stage the database holds now (function_state.stage), when known. */
  stored?: Stage | null;
};

const name = (s: Stage | null) => (s ? STAGE_NAMES[s] : 'not measured');

export function toReadings(rows: ReadingRow[], timeZone: string): Reading[] {
  return rows
    .filter((r) => (FUNCTIONS as readonly string[]).includes(r.function))
    .map((r) => ({
      function: r.function as FunctionCode,
      source: r.source as Reading['source'],
      score: Number(r.score),
      date: localDateOf(r.created_at, timeZone),
      createdAt: r.created_at,
    }));
}

function explain(before: StageState, r: Reading, raw: Stage, e: StageEvent, cfg: EngineConfig): string {
  const s = r.score.toFixed(2);
  const cur = before.stage;
  switch (e.kind) {
    case 'initial':
      return `First reading: S ${s} is in the ${name(e.stage)} band, so the stage starts there.`;
    case 'none':
      return raw === cur
        ? `S ${s} is inside ${name(cur)}. Nothing pending, no change.`
        : `S ${s} points to ${name(raw)} but is within ${cfg.clearMargin} of the edge (not clear). No change.`;
    case 'cancelled':
      return raw === cur
        ? `S ${s} is back inside ${name(cur)}: the pending move to ${name(e.was)} is cancelled.`
        : `S ${s} is not clear of the edge (margin ${cfg.clearMargin}): the pending move to ${name(e.was)} is cancelled.`;
    case 'pending':
      return before.pendingStage && before.pendingStage !== e.to
        ? `S ${s} is clear toward ${name(e.to)}: replaces the pending ${name(before.pendingStage)}; needs a second agreeing reading ${cfg.daysBetweenAgreeingReadings}+ days later.`
        : `S ${s} is clear toward ${name(e.to)} (one band at a time): pending; needs a second agreeing reading ${cfg.daysBetweenAgreeingReadings}+ days later.`;
    case 'waiting':
      return `S ${s} agrees with the pending ${name(e.to)}, but only ${e.daysSoFar} day(s) after ${before.pendingDate} (needs ${cfg.daysBetweenAgreeingReadings}). Still pending.`;
    case 'moved':
      return `S ${s} agrees with the pending ${name(e.to)} from ${before.pendingDate}, ${cfg.daysBetweenAgreeingReadings}+ days later: moved ${e.direction} from ${name(e.from)} to ${name(e.to)}.`;
  }
}

/** Every function that has readings, in FUNCTIONS order, with each step explained. */
export function explainReplay(
  readings: Reading[], cfg: EngineConfig, stored: Partial<Record<FunctionCode, Stage | null>> = {},
): FunctionReplay[] {
  const out: FunctionReplay[] = [];
  for (const fn of FUNCTIONS) {
    const mine = sortReadings(readings.filter((r) => r.function === fn));
    if (!mine.length) continue;
    let state = NOT_MEASURED;
    const steps: ReplayStep[] = [];
    for (const r of mine) {
      const raw = rawStage(r.score);
      const res = applyReading(state, r, cfg);
      steps.push({ date: r.date, source: r.source, score: r.score, raw, event: res.event, stageAfter: res.state.stage, why: explain(state, r, raw, res.event, cfg) });
      state = res.state;
    }
    out.push({ function: fn, steps, final: state, ...(fn in stored ? { stored: stored[fn] ?? null } : {}) });
  }
  return out;
}
