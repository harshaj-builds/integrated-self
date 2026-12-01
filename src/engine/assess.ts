import type { EngineConfig } from './config.ts';
import { addDays } from './dates.ts';
import type { StageEvent } from './stage.ts';
import type { LocalDate, Stage } from './types.ts';

// docs/spec.md "Item bank", "Weekly check-in nudges" (Format) and "Test result copy".

/** Deterministic shuffle (mulberry32 seeded from a string), so a resumed session keeps its order. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  let a = h >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * A test's 12 items: as many as possible not in the last test, then at most testMaxRepeats from it.
 * If the bank is too small for that, more repeats fill the gap (a test needs its items).
 */
export function pickTestItems(bank: readonly string[], lastTest: readonly string[], seed: string, cfg: EngineConfig): string[] {
  const last = new Set(lastTest);
  const fresh = seededShuffle(bank.filter((id) => !last.has(id)), `${seed}:fresh`);
  const repeats = seededShuffle(bank.filter((id) => last.has(id)), `${seed}:repeat`);
  const n = cfg.itemsPerTest;
  const fromFresh = fresh.slice(0, n);
  const allowed = Math.max(cfg.testMaxRepeats, n - fromFresh.length);
  const picked = [...fromFresh, ...repeats.slice(0, Math.min(allowed, n - fromFresh.length))];
  return seededShuffle(picked, `${seed}:order`);
}

/** This week's check-in questions: none shown in the last 8 weeks; if too few, least recently shown first. */
export function pickCheckinItems(
  bank: readonly string[],
  history: readonly { itemIds: readonly string[]; date: LocalDate }[],
  today: LocalDate,
  seed: string,
  cfg: EngineConfig,
): string[] {
  const lastShown = new Map<string, LocalDate>();
  for (const h of history) for (const id of h.itemIds) if (!lastShown.has(id) || h.date > lastShown.get(id)!) lastShown.set(id, h.date);
  const cutoff = addDays(today, -cfg.checkinRepeatWeeks * 7);
  const n = cfg.checkinQuestionsPerWeek;
  const fresh = seededShuffle(bank.filter((id) => !lastShown.has(id) || lastShown.get(id)! <= cutoff), seed);
  if (fresh.length >= n) return fresh.slice(0, n);
  const old = bank
    .filter((id) => !fresh.includes(id))
    .sort((a, b) => lastShown.get(a)!.localeCompare(lastShown.get(b)!) || a.localeCompare(b));
  return [...fresh, ...old].slice(0, n);
}

/** "About N min left": the remaining share of testMinutes, at least 1. */
export const minutesLeft = (remaining: number, cfg: EngineConfig) =>
  Math.max(1, Math.ceil((cfg.testMinutes * remaining) / cfg.itemsPerTest));

export type ResultLine =
  | { kind: 'moved'; direction: 'up' | 'down'; to: Stage }
  | { kind: 'pending'; to: Stage }
  | { kind: 'first' }
  | { kind: 'step'; direction: 'up' | 'down' | 'same' };

/** Exactly one line, in order: moved, then pending, then first reading, then step up / down / same. */
export function resultLine(event: StageEvent, previous: number | null, score: number, cfg: EngineConfig): ResultLine {
  if (event.kind === 'moved') return { kind: 'moved', direction: event.direction, to: event.to };
  if (event.kind === 'pending' || event.kind === 'waiting') return { kind: 'pending', to: event.to };
  if (event.kind === 'initial' || previous === null) return { kind: 'first' };
  const d = score - previous;
  if (Math.abs(d) < cfg.resultSameThreshold - 1e-9) return { kind: 'step', direction: 'same' };
  return { kind: 'step', direction: d > 0 ? 'up' : 'down' };
}

/** Where a score sits inside a stage band, 0 (start) to 1 (next stage), clamped to the band. */
export const withinBand = (score: number, stage: Stage) => Math.min(1, Math.max(0, score - (stage - 1)));
