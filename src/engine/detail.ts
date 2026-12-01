import type { EngineConfig } from './config.ts';
import { addDays } from './dates.ts';
import { isLocked, pickExperiment, type Experiment, type PastAssignment } from './experiments.ts';
import { currentPhase, phaseMembers, type Phase } from './focus.ts';
import { sortReadings } from './stage.ts';
import { positionOf, stackOf, type PersonalityType } from './stack.ts';
import type { FunctionCode, LocalDate, Reading, Snapshots, Stage } from './types.ts';
import { testStaleness } from './testScore.ts';

// docs/spec.md "Wheel and function detail: copy rules". Rules only; the app writes the words.

/** Which third of its stage band a score falls in. Score 5.0 counts as high in Integrated. */
export function bandThird(score: number): { stage: Stage; third: 'low' | 'middle' | 'high' } {
  const stage = Math.min(5, Math.floor(score) + 1) as Stage;
  const within = score >= 5 ? 1 : score - (stage - 1);
  return { stage, third: within < 1 / 3 ? 'low' : within < 2 / 3 ? 'middle' : 'high' };
}

export type ReadingRow =
  | { date: LocalDate; source: 'test' | 'baseline'; stage: Stage; third: 'low' | 'middle' | 'high' }
  | { date: LocalDate; source: 'checkin'; nudge: 'up' | 'down' | 'none' };

/** Progress tab "Readings": newest first. Check-ins compare with the reading before them. */
export function readingRows(fn: FunctionCode, readings: Reading[]): ReadingRow[] {
  const mine = sortReadings(readings.filter((r) => r.function === fn));
  const rows: ReadingRow[] = mine.map((r, i) => {
    if (r.source !== 'checkin') return { date: r.date, source: r.source, ...bandThird(r.score) };
    const prev = mine[i - 1]?.score;
    const d = prev === undefined ? 0 : Math.round((r.score - prev) * 1000);
    return { date: r.date, source: 'checkin', nudge: d > 0 ? 'up' : d < 0 ? 'down' : 'none' };
  });
  return rows.reverse();
}

/** Progress chart: three stage bands, the current one with one below and one above (clamped to 1..5). */
export function chartBands(stage: Stage): [Stage, Stage, Stage] {
  const mid = Math.min(4, Math.max(2, stage));
  return [mid - 1, mid, mid + 1] as [Stage, Stage, Stage];
}

/** Overview retest line: last test date, the suggested retest date, and the 60-day warning. */
export function retestInfo(lastTestOn: LocalDate | null, today: LocalDate, cfg: EngineConfig) {
  if (!lastTestOn) return null;
  return { lastTestOn, suggestedFrom: addDays(lastTestOn, cfg.suggestedRetestGapDays), stale: testStaleness(lastTestOn, today, cfg).stale };
}

/**
 * Practice tab lists for one function at its current stage.
 * upNext: the next experiments the picker would choose after the current one (never reuses).
 * unlocks: locked experiments for this stage, up to the configured count.
 */
export function practiceLists(args: {
  library: Experiment[];
  history: PastAssignment[];
  fn: FunctionCode;
  stage: Stage;
  currentExperimentId: string | null;
  today: LocalDate;
  cfg: EngineConfig;
}) {
  const { library, fn, stage, today, cfg } = args;
  const history = [...args.history];
  if (args.currentExperimentId) history.push({ experimentId: args.currentExperimentId, startDate: today });
  const upNext: string[] = [];
  while (upNext.length < cfg.practiceUpNextCount) {
    const p = pickExperiment({ library, history, focus: fn, focusStage: stage, startDate: today, cfg });
    if (p.kind !== 'experiment' || p.reused) break;
    upNext.push(p.experimentId);
    history.push({ experimentId: p.experimentId, startDate: today });
  }
  const unlocks = library
    .filter((e) => e.function === fn && e.stage === stage && isLocked(e, stage))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
    .slice(0, cfg.practiceUnlocksCount)
    .map((e) => ({ id: e.id, unlockStage: e.unlockStage! }));
  return { upNext, unlocks };
}

export type PathRow = { function: FunctionCode; met: boolean; measured: boolean; focus: boolean };
export type PathCard = {
  phase: 1 | 2 | 3;
  status: 'done' | 'current' | 'later';
  target: Stage;
  done: number;
  total: number;
  rows: PathRow[];
};

/** Your path: the three phase cards. `current` is 4 when every goal is met. */
export function pathCards(type: PersonalityType, states: Snapshots, focus: FunctionCode | null, cfg: EngineConfig): { current: Phase; cards: PathCard[] } {
  const current = currentPhase(type, states, cfg);
  const targets = [cfg.phase1TargetStage, cfg.phase2TargetStage, cfg.integratedTargetStage] as Stage[];
  const cards = ([1, 2, 3] as const).map((phase): PathCard => {
    const target = targets[phase - 1]!;
    const rows = phaseMembers(type, phase, cfg).map((f) => {
      const s = states[f];
      return { function: f, measured: s.measured, met: s.measured && s.stage !== null && s.stage >= target, focus: f === focus && phase === current };
    });
    return {
      phase, target, rows, total: rows.length, done: rows.filter((r) => r.met).length,
      status: phase < current ? 'done' : phase === current ? 'current' : 'later',
    };
  });
  return { current, cards };
}

/** Wheel sentence order: the user's stack, position 1 to 8. */
export const stackOrder = (type: PersonalityType) => [...stackOf(type)].sort((a, b) => positionOf(type, a) - positionOf(type, b));
