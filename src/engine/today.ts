import type { EngineConfig } from './config.ts';
import { currentPhase, phaseMembers, type Phase } from './focus.ts';
import type { PersonalityType } from './stack.ts';
import { addDays } from './dates.ts';
import type { LocalDate, Snapshots } from './types.ts';

// docs/spec.md "Today and the week: copy rules" and "Stress reset". Rules only; copy lives in the app.

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Greeting by local hour: morning before 12, afternoon from 12, evening from 18. */
export function dayPart(hour: number, cfg: EngineConfig): DayPart {
  if (hour >= cfg.greetingEveningHour) return 'evening';
  if (hour >= cfg.greetingAfternoonHour) return 'afternoon';
  return 'morning';
}

/** Path card: how many functions in the current phase have reached its target. */
export function pathProgress(type: PersonalityType, states: Snapshots, cfg: EngineConfig): {
  phase: Phase;
  done: number;
  total: number;
  targetStage: number;
} {
  const phase = currentPhase(type, states, cfg);
  const members = phaseMembers(type, phase, cfg);
  const targetStage = phase === 1 ? cfg.phase1TargetStage : phase === 2 ? cfg.phase2TargetStage : cfg.integratedTargetStage;
  const done = members.filter((f) => states[f].measured && states[f].stage !== null && states[f].stage! >= targetStage).length;
  return { phase, done, total: members.length, targetStage };
}

/** The 2-a-day cap: a follow-up may be scheduled only if fewer than the cap are set for that day. */
export const canAddNotification = (alreadyThatDay: number, cfg: EngineConfig) => alreadyThatDay < cfg.maxNotificationsPerDay;

/** Reset step 1 length in seconds (rounds x (in + out)). */
export const breathStepSeconds = (cfg: EngineConfig) => cfg.resetBreathRounds * (cfg.resetBreathInSeconds + cfg.resetBreathOutSeconds);

/** Where `elapsed` seconds falls in the breathing step. */
export function breathAt(elapsed: number, cfg: EngineConfig): {
  round: number; // 1-based
  phase: 'in' | 'out';
  count: number; // seconds left in this breath, counting down (4..1 or 6..1)
  stepSecondsLeft: number;
  done: boolean;
} {
  const total = breathStepSeconds(cfg);
  const t = Math.max(0, Math.floor(elapsed));
  if (t >= total) return { round: cfg.resetBreathRounds, phase: 'out', count: 0, stepSecondsLeft: 0, done: true };
  const per = cfg.resetBreathInSeconds + cfg.resetBreathOutSeconds;
  const inRound = t % per;
  const round = Math.floor(t / per) + 1;
  const phase = inRound < cfg.resetBreathInSeconds ? 'in' : 'out';
  const count = phase === 'in' ? cfg.resetBreathInSeconds - inRound : per - inRound;
  return { round, phase, count, stepSecondsLeft: total - t, done: false };
}

/**
 * docs/spec.md "Empty states: Day 1". The first week runs from the first experiment until the
 * first check-in is done. The first check-in opens on the last day of the first experiment.
 */
export function firstWeek(args: {
  /** Started experiments (active, done or swapped), any order. */
  started: { startDate: LocalDate; lengthDays: number }[];
  anyCheckin: boolean;
  today: LocalDate;
}): { firstWeek: boolean; checkinOpensOn: LocalDate | null } {
  const { started, anyCheckin, today } = args;
  if (anyCheckin || started.length !== 1) return { firstWeek: false, checkinOpensOn: null };
  const first = started[0]!;
  const opens = addDays(first.startDate, first.lengthDays - 1);
  return { firstWeek: true, checkinOpensOn: today < opens ? opens : null };
}
