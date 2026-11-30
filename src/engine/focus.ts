import type { EngineConfig } from './config.ts';
import { addDays, daysBetween } from './dates.ts';
import { mainFour, outsideFour, positionOf, stackOf, type PersonalityType } from './stack.ts';
import type { FunctionCode, LocalDate, Snapshots } from './types.ts';

// docs/spec.md "Phases and focus", with phases from docs/mockups/Your path.png:
//   1: main four at Practicing   2: outside four at Noticing   3: all eight at Comfortable
// Phase 4 = Integrated (all goals met); focus is then the lowest S across all eight.

export type Phase = 1 | 2 | 3 | 4;

function goals(type: PersonalityType, cfg: EngineConfig): { members: FunctionCode[]; target: number }[] {
  return [
    { members: mainFour(type), target: cfg.phase1TargetStage },
    { members: outsideFour(type), target: cfg.phase2TargetStage },
    { members: [...stackOf(type)], target: cfg.integratedTargetStage },
  ];
}

/** A function meets a goal by stage. Not measured never meets it. */
const meets = (s: Snapshots[FunctionCode], target: number) => s.measured && s.stage !== null && s.stage >= target;

/** The first phase whose goal is not met; 4 when all are met. */
export function currentPhase(type: PersonalityType, states: Snapshots, cfg: EngineConfig): Phase {
  const g = goals(type, cfg);
  for (let i = 0; i < g.length; i++) {
    if (!g[i]!.members.every((f) => meets(states[f], g[i]!.target))) return (i + 1) as Phase;
  }
  return 4;
}

export function phaseMembers(type: PersonalityType, phase: Phase, cfg: EngineConfig): FunctionCode[] {
  return phase === 4 ? [...stackOf(type)] : goals(type, cfg)[phase - 1]!.members;
}

/**
 * Lowest S in the phase. Not measured ranks below any measured function.
 * Ties go to the higher position number.
 */
export function lowestInPhase(type: PersonalityType, phase: Phase, states: Snapshots, cfg: EngineConfig): FunctionCode {
  const members = phaseMembers(type, phase, cfg);
  const key = (f: FunctionCode) => (states[f].measured && states[f].score !== null ? states[f].score! : -Infinity);
  return [...members].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka !== kb) return ka < kb ? -1 : 1; // (-Infinity - -Infinity is NaN, so no subtraction)
    return positionOf(type, b) - positionOf(type, a);
  })[0]!;
}

export type CurrentFocus = { function: FunctionCode; phase: Phase; startedOn: LocalDate } | null;

export type FocusDecision = {
  phase: Phase;
  function: FunctionCode;
  changed: boolean;
  reason: 'first' | 'not_week_boundary' | 'same' | 'min_days' | 'changed' | 'forced';
};

/**
 * Decides the focus.
 * - No current focus: pick now (no 14-day minimum for the first focus).
 * - Otherwise only re-checked at a week boundary; a change needs 14+ days on the
 *   current focus, including when a dip pulls the user back to phase 1.
 * - `force` (type change) recomputes immediately and ignores the minimum.
 * A change applies from the next week's experiment; the caller schedules that.
 */
export function decideFocus(args: {
  type: PersonalityType;
  states: Snapshots;
  current: CurrentFocus;
  today: LocalDate;
  isWeekBoundary: boolean;
  force?: boolean;
  cfg: EngineConfig;
}): FocusDecision {
  const { type, states, current, today, isWeekBoundary, force, cfg } = args;
  const phase = currentPhase(type, states, cfg);
  const desired = lowestInPhase(type, phase, states, cfg);

  if (!current) return { phase, function: desired, changed: true, reason: 'first' };
  if (force) return { phase, function: desired, changed: desired !== current.function || phase !== current.phase, reason: 'forced' };
  if (!isWeekBoundary) return { phase: current.phase, function: current.function, changed: false, reason: 'not_week_boundary' };
  if (desired === current.function) return { phase, function: desired, changed: phase !== current.phase, reason: 'same' };
  if (daysBetween(current.startedOn, today) < cfg.minDaysOnFocus) {
    return { phase, function: current.function, changed: phase !== current.phase, reason: 'min_days' };
  }
  return { phase, function: desired, changed: true, reason: 'changed' };
}

export type WeekSpan = { start: LocalDate; lengthDays: number };

/**
 * Start date of the week containing `date`: the experiment week if one covers it,
 * otherwise 7-day blocks anchored at the end of the latest earlier week, or at sign-up.
 */
export function weekStartOf(date: LocalDate, weeks: WeekSpan[], signupDate: LocalDate, cfg: EngineConfig): LocalDate {
  const sorted = [...weeks].sort((a, b) => a.start.localeCompare(b.start));
  let anchor = signupDate;
  for (const w of sorted) {
    const into = daysBetween(w.start, date);
    if (into < 0) break;
    if (into < w.lengthDays) return w.start;
    anchor = addDays(w.start, w.lengthDays);
  }
  if (daysBetween(anchor, date) < 0) return date;
  const blocks = Math.floor(daysBetween(anchor, date) / cfg.experimentLengthDays);
  return addDays(anchor, blocks * cfg.experimentLengthDays);
}

/** Whether `today` is in a later week than `lastChecked`. */
export function crossedWeekBoundary(
  lastChecked: LocalDate,
  today: LocalDate,
  weeks: WeekSpan[],
  signupDate: LocalDate,
  cfg: EngineConfig,
): boolean {
  return weekStartOf(lastChecked, weeks, signupDate, cfg) !== weekStartOf(today, weeks, signupDate, cfg);
}
