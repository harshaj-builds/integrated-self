import type { EngineConfig } from './config.ts';
import { round3 } from './types.ts';

// docs/spec.md "Weekly check-in nudges".
// N_f = min(0.5, sum_w min(0.06, 0.03 * k_{f,w}))    S_f = min(5, T_f + N_f)

export type CheckinPick = {
  /** Week key (start date of the experiment week the pick falls in). */
  week: string;
  /** Local date of the pick. */
  date: string;
  createdAt: string;
};

/**
 * Nudge total for one function. Only picks after the function's last test or
 * baseline count (nudges reset on a new test). Unmeasured functions get 0:
 * the pick is stored but adds no score.
 */
export function nudgeTotal(
  picks: CheckinPick[],
  opts: { measured: boolean; lastTestAt: string | null },
  cfg: EngineConfig,
): number {
  if (!opts.measured || !opts.lastTestAt) return 0;
  const since = new Date(opts.lastTestAt).getTime();
  const perWeek = new Map<string, number>();
  for (const p of picks) {
    if (new Date(p.createdAt).getTime() <= since) continue;
    perWeek.set(p.week, (perWeek.get(p.week) ?? 0) + 1);
  }
  // Integer thousandths avoid float drift (0.03 * 2 !== 0.06 in floating point).
  const per = Math.round(cfg.nudgePerPick * 1000);
  const weekCap = Math.round(cfg.weeklyNudgeCap * 1000);
  let sum = 0;
  for (const k of perWeek.values()) sum += Math.min(weekCap, per * k);
  return Math.min(Math.round(cfg.totalNudgeCap * 1000), sum) / 1000;
}

/** S = min(5, T + N). Null when not measured. */
export function scoreS(T: number | null, N: number, cfg: EngineConfig): number | null {
  if (T === null) return null;
  return round3(Math.min(cfg.maxScore, T + N));
}

/** Offline queues replay with idempotency keys: keep the first row per key. */
export function dedupeByKey<T extends { idempotencyKey: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.idempotencyKey) ? false : (seen.add(r.idempotencyKey), true)));
}
