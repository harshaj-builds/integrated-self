import type { EngineConfig } from './config.ts';
import { addDays, daysBetween } from './dates.ts';
import type { FunctionCode, LocalDate, Stage } from './types.ts';

// docs/spec.md "Experiment assignment and the week".

export type Experiment = {
  id: string;
  function: FunctionCode;
  stage: Stage;
  unlockStage: Stage | null;
  sortOrder: number;
};

export type PastAssignment = { experimentId: string; startDate: LocalDate };

/** Locked in the library and on the Practice tab when unlock_stage is above the current stage. */
export const isLocked = (e: Experiment, currentStage: Stage) => e.unlockStage !== null && e.unlockStage > currentStage;

export type ExperimentPick =
  | { kind: 'experiment'; experimentId: string; reused: boolean }
  | { kind: 'measure'; function: FunctionCode } // not-measured focus: "Measure Ni" card
  | { kind: 'none' }; // library has nothing for this function and stage

/**
 * 1. Filter to the focus function and its current stage (locked ones are never picked)
 * 2. Drop any assigned in the last 8 weeks
 * 3. Prefer never assigned; ties by the content team's order (sort_order)
 * 4. If nothing is left, reuse the least recently assigned one
 */
export function pickExperiment(args: {
  library: Experiment[];
  history: PastAssignment[];
  focus: FunctionCode;
  focusStage: Stage | null;
  startDate: LocalDate;
  cfg: EngineConfig;
}): ExperimentPick {
  const { library, history, focus, focusStage, startDate, cfg } = args;
  if (focusStage === null) return { kind: 'measure', function: focus };

  const candidates = library
    .filter((e) => e.function === focus && e.stage === focusStage && !isLocked(e, focusStage))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  if (candidates.length === 0) return { kind: 'none' };

  const lastAssigned = new Map<string, LocalDate>();
  for (const h of history) {
    const prev = lastAssigned.get(h.experimentId);
    if (!prev || h.startDate > prev) lastAssigned.set(h.experimentId, h.startDate);
  }
  const windowDays = cfg.experimentRepeatWeeks * 7;
  const recent = (e: Experiment) => {
    const d = lastAssigned.get(e.id);
    return d !== undefined && daysBetween(d, startDate) < windowDays;
  };

  const available = candidates.filter((e) => !recent(e));
  if (available.length > 0) {
    const never = available.filter((e) => !lastAssigned.has(e.id));
    return { kind: 'experiment', experimentId: (never[0] ?? available[0])!.id, reused: false };
  }
  const leastRecent = [...candidates].sort(
    (a, b) => lastAssigned.get(a.id)!.localeCompare(lastAssigned.get(b.id)!) || a.sortOrder - b.sortOrder,
  )[0]!;
  return { kind: 'experiment', experimentId: leastRecent.id, reused: true };
}

/**
 * Where `today` falls in a week of `lengthDays` from `startDate` (user's timezone).
 * Dates are local, so travel never ends a week early.
 */
export function weekInfo(startDate: LocalDate, lengthDays: number, today: LocalDate, cfg: EngineConfig) {
  const lastDay = addDays(startDate, lengthDays - 1);
  const dayNumber = daysBetween(startDate, today) + 1;
  const daysPastLastDay = Math.max(0, daysBetween(lastDay, today));
  return {
    dayNumber,
    lastDay,
    /** Show the Week summary: on the last day or the first open after it. */
    showSummary: today >= lastDay,
    /** No choice within 3 days after the last day: start the suggested experiment. */
    autoStartDue: daysPastLastDay >= cfg.autoStartAfterDays,
    over: today > lastDay,
  };
}

/** feel is null when the try was logged with Skip: it counts toward the week but no feel. */
export type Try = { id: string; localDate: LocalDate; createdAt: string; feel: 'awkward' | 'okay' | 'good' | null };

/** Up to 3 tries a day count toward the week; extras are saved but not counted. */
export function countedTries<T extends Try>(tries: T[], cfg: EngineConfig): { counted: T[]; extra: T[] } {
  const perDay = new Map<string, number>();
  const counted: T[] = [];
  const extra: T[] = [];
  for (const t of [...tries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const n = perDay.get(t.localDate) ?? 0;
    if (n < cfg.countedTriesPerDay) {
      counted.push(t);
      perDay.set(t.localDate, n + 1);
    } else extra.push(t);
  }
  return { counted, extra };
}

/**
 * The current week's screens (Today, Log a try, Week summary) count only tries on the
 * current assignment. A swap, or a swap back to an earlier experiment, is a new
 * assignment and starts at 0; older tries stay saved on their own assignment.
 */
export function currentAssignmentTries<T extends { assignmentId: string }>(tries: T[], currentAssignmentId: string): T[] {
  return tries.filter((t) => t.assignmentId === currentAssignmentId);
}

/** Week summary: tries by feel (counted tries only). */
export function triesByFeel(tries: Try[], cfg: EngineConfig) {
  const out = { awkward: 0, okay: 0, good: 0 };
  for (const t of countedTries(tries, cfg).counted) if (t.feel) out[t.feel]++;
  return out;
}
