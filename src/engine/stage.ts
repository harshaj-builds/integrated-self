import type { EngineConfig } from './config.ts';
import { daysBetween } from './dates.ts';
import type { FunctionCode, Reading, Stage, StageState } from './types.ts';

// docs/spec.md "Stage assignment", with the approved decisions:
//  - "clear" is inclusive: at least 0.1 past the edge (2.10 counts, 1.90 counts)
//  - a move is one band at a time: the pending target is the adjacent band
//    toward the reading's raw stage, and clear is measured from that edge
//  - "7 days" is calendar days in the user's timezone between reading dates

const EPS = 1e-9;

export const NOT_MEASURED: StageState = {
  measured: false,
  stage: null,
  pendingStage: null,
  pendingDate: null,
  pendingCount: 0,
};

/** Band the score falls in: [0,1) Unaware ... [4,5] Integrated. */
export function rawStage(S: number): Stage {
  if (S < 1) return 1;
  if (S < 2) return 2;
  if (S < 3) return 3;
  if (S < 4) return 4;
  return 5;
}

/** One band from `current` toward `raw`, or null if they are equal. */
export function targetStage(current: Stage, raw: Stage): Stage | null {
  if (raw === current) return null;
  return (raw > current ? current + 1 : current - 1) as Stage;
}

/**
 * Whether S is clearly past the edge between `current` and its neighbour toward `raw`.
 * Up from stage n: edge is n.0, clear when S >= n + margin.
 * Down from stage n: edge is (n - 1).0, clear when S <= n - 1 - margin.
 */
export function isClear(S: number, current: Stage, raw: Stage, cfg: EngineConfig): boolean {
  if (raw > current) return S - current >= cfg.clearMargin - EPS;
  if (raw < current) return current - 1 - S >= cfg.clearMargin - EPS;
  return false;
}

export type StageEvent =
  | { kind: 'initial'; stage: Stage }
  | { kind: 'none' }
  | { kind: 'cancelled'; was: Stage }
  | { kind: 'pending'; to: Stage }
  | { kind: 'waiting'; to: Stage; daysSoFar: number }
  | { kind: 'moved'; from: Stage; to: Stage; direction: 'up' | 'down' };

/** Applies one reading. Pure: returns the new state and what happened. */
export function applyReading(
  state: StageState,
  reading: Pick<Reading, 'score' | 'date'>,
  cfg: EngineConfig,
): { state: StageState; event: StageEvent } {
  const raw = rawStage(reading.score);

  // First reading sets the stage.
  if (!state.measured || state.stage === null) {
    return {
      state: { measured: true, stage: raw, pendingStage: null, pendingDate: null, pendingCount: 0 },
      event: { kind: 'initial', stage: raw },
    };
  }

  const current = state.stage;
  // Back inside, or on the edge: cancel any pending move.
  if (raw === current || !isClear(reading.score, current, raw, cfg)) {
    const was = state.pendingStage;
    return {
      state: { ...state, pendingStage: null, pendingDate: null, pendingCount: 0 },
      event: was ? { kind: 'cancelled', was } : { kind: 'none' },
    };
  }

  const target = targetStage(current, raw)!;
  if (state.pendingStage === target && state.pendingDate) {
    const days = daysBetween(state.pendingDate, reading.date);
    if (days >= cfg.daysBetweenAgreeingReadings) {
      // Second agreeing reading: move.
      return {
        state: { measured: true, stage: target, pendingStage: null, pendingDate: null, pendingCount: 0 },
        event: { kind: 'moved', from: current, to: target, direction: target > current ? 'up' : 'down' },
      };
    }
    // Agrees but too soon: keep waiting (pending_at unchanged).
    return {
      state: { ...state, pendingCount: state.pendingCount + 1 },
      event: { kind: 'waiting', to: target, daysSoFar: days },
    };
  }

  return {
    state: { ...state, pendingStage: target, pendingDate: reading.date, pendingCount: 1 },
    event: { kind: 'pending', to: target },
  };
}

export type StageChange = { function: FunctionCode; from: Stage; to: Stage; direction: 'up' | 'down'; date: string };

/** Sorts readings by date, then createdAt. */
export function sortReadings<T extends Pick<Reading, 'date' | 'createdAt'>>(readings: T[]): T[] {
  return [...readings].sort((a, b) =>
    a.date === b.date ? (a.createdAt ?? '').localeCompare(b.createdAt ?? '') : a.date.localeCompare(b.date),
  );
}

/** Replays a function's full reading history. Used for history views and audits. */
export function replay(fn: FunctionCode, readings: Reading[], cfg: EngineConfig) {
  let state = NOT_MEASURED;
  const changes: StageChange[] = [];
  for (const r of sortReadings(readings.filter((x) => x.function === fn))) {
    const res = applyReading(state, r, cfg);
    if (res.event.kind === 'moved') {
      changes.push({ function: fn, from: res.event.from, to: res.event.to, direction: res.event.direction, date: r.date });
    }
    state = res.state;
  }
  return { state, changes };
}
