import type { EngineConfig } from './config.ts';
import { addDays, daysBetween } from './dates.ts';
import { replay, sortReadings, type StageChange } from './stage.ts';
import { FUNCTION_NAMES } from './stack.ts';
import { STAGE_NAMES, type FunctionCode, type LocalDate, type Reading, type Snapshots, type Stage } from './types.ts';

// docs/spec.md "Wheel display".

/** Clockwise from the top. Partners sit opposite each other. */
export const AXIS_ORDER: FunctionCode[] = ['Ne', 'Ni', 'Te', 'Ti', 'Si', 'Se', 'Fi', 'Fe'];

export const radius = (S: number, cfg: EngineConfig) => cfg.wheelBaseRadius + cfg.wheelUnitsPerPoint * S;

/** Stage edges at S = 1..5: r = 34, 58, 82, 106, 130. */
export const ringRadii = (cfg: EngineConfig) => [1, 2, 3, 4, 5].map((s) => radius(s, cfg));

export type WheelPoint = {
  function: FunctionCode;
  angleDeg: number; // clockwise from top
  r: number;
  x: number; // relative to centre, y down (SVG)
  y: number;
  measured: boolean;
  focus: boolean;
};

function point(fn: FunctionCode, r: number, measured: boolean, focus: boolean): WheelPoint {
  const angleDeg = AXIS_ORDER.indexOf(fn) * 45;
  const rad = (angleDeg * Math.PI) / 180;
  return { function: fn, angleDeg, r, x: r * Math.sin(rad), y: -r * Math.cos(rad), measured, focus };
}

/** Points for every function and the outline (measured functions only, in axis order). */
export function buildWheel(states: Snapshots, focus: FunctionCode | null, cfg: EngineConfig) {
  const points = AXIS_ORDER.map((fn) => {
    const s = states[fn];
    return s.measured && s.score !== null
      ? point(fn, radius(s.score, cfg), true, fn === focus)
      : point(fn, cfg.wheelNotMeasuredRadius, false, fn === focus);
  });
  return { points, outline: points.filter((p) => p.measured) };
}

/** S as it stood on `date`: the latest reading on or before it, or null if not measured then. */
export function scoreAsOf(fn: FunctionCode, readings: Reading[], date: LocalDate): number | null {
  let s: number | null = null;
  for (const r of sortReadings(readings.filter((x) => x.function === fn))) {
    if (r.date > date) break;
    s = r.score;
  }
  return s;
}

/** Compare toggle: outline from S 30 days ago; functions not measured then are left out. */
export function compareOutline(readings: Reading[], today: LocalDate, cfg: EngineConfig): WheelPoint[] {
  const then = addDays(today, -cfg.wheelCompareDays);
  return AXIS_ORDER.flatMap((fn) => {
    const s = scoreAsOf(fn, readings, then);
    return s === null ? [] : [point(fn, radius(s, cfg), true, false)];
  });
}

export type Headline =
  | { kind: 'reached'; function: FunctionCode; stage: Stage; text: string; sub: HeadlineSub }
  | { kind: 'rising'; function: FunctionCode; rise: number; text: string; sub: HeadlineSub }
  | { kind: 'dipped'; function: FunctionCode; stage: Stage; text: string; sub: HeadlineSub }
  | { kind: 'steady'; text: string; sub: null };

/** Data for the line under the headline; the screen writes the words. */
export type HeadlineSub = { function: FunctionCode; stage: Stage; direction: 'up' | 'down'; since: LocalDate };

const label = (fn: FunctionCode) => `${FUNCTION_NAMES[fn]} (${fn})`;

/**
 * Headline rules, in order:
 *  1. stage moved up in the last 14 days (most recent)
 *  2. largest 30-day rise in S is 0.2 or more (functions measured 30 days ago only)
 *  3. stage moved down in the last 14 days (most recent)
 *  4. holding steady
 */
export function headline(
  readings: Reading[],
  current: Snapshots,
  today: LocalDate,
  cfg: EngineConfig,
): Headline {
  const since = addDays(today, -cfg.wheelCompareDays);
  const changes: StageChange[] = AXIS_ORDER.flatMap((fn) => replay(fn, readings, cfg).changes);
  const recent = (dir: 'up' | 'down') =>
    changes
      .filter((c) => c.direction === dir && daysBetween(c.date, today) <= cfg.headlineStageWindowDays && daysBetween(c.date, today) >= 0)
      .sort((a, b) => b.date.localeCompare(a.date))[0];

  const up = recent('up');
  if (up) {
    return {
      kind: 'reached', function: up.function, stage: up.to,
      text: `${label(up.function)} reached ${STAGE_NAMES[up.to]}`,
      sub: { function: up.function, stage: up.to, direction: 'up', since },
    };
  }

  let best: { fn: FunctionCode; rise: number } | null = null;
  for (const fn of AXIS_ORDER) {
    const now = current[fn].score;
    const then = scoreAsOf(fn, readings, since);
    if (now === null || then === null) continue;
    const rise = Math.round((now - then) * 1000) / 1000;
    if (!best || rise > best.rise) best = { fn, rise };
  }
  if (best && best.rise >= cfg.headlineRiseThreshold - 1e-9) {
    const stage = current[best.fn].stage!;
    return {
      kind: 'rising', function: best.fn, rise: best.rise,
      text: `${label(best.fn)} is rising`,
      sub: { function: best.fn, stage, direction: 'up', since },
    };
  }

  const down = recent('down');
  if (down) {
    return {
      kind: 'dipped', function: down.function, stage: down.to,
      text: `${label(down.function)} dipped this month`,
      sub: { function: down.function, stage: down.to, direction: 'down', since },
    };
  }
  return { kind: 'steady', text: 'Holding steady', sub: null };
}
