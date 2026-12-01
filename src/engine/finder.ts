import type { EngineConfig } from './config.ts';
import { mainFour, TYPES, type PersonalityType } from './stack.ts';
import type { FunctionCode } from './types.ts';

// docs/spec.md "Type finder".

const WEIGHTS = [4, 3, 2, 1] as const;

export type FinderScore = { type: PersonalityType; total: number };

/** Scores all 16 types from the picked functions (one per answered question). */
export function scoreFinder(picks: FunctionCode[]): FinderScore[] {
  const count = new Map<FunctionCode, number>();
  for (const f of picks) count.set(f, (count.get(f) ?? 0) + 1);
  return TYPES.map((type) => ({
    type,
    total: mainFour(type).reduce((sum, f, i) => sum + (count.get(f) ?? 0) * WEIGHTS[i]!, 0),
  })).sort((a, b) => b.total - a.total || TYPES.indexOf(a.type) - TYPES.indexOf(b.type));
}

export type FinderResult =
  | { kind: 'close'; options: [FinderScore, FinderScore]; ranked: FinderScore[] }
  | { kind: 'clear'; winner: FinderScore; ranked: FinderScore[] };

/**
 * Runner-up within 10% of the winner: show both and let the person choose.
 * Otherwise show the winner, with other close matches one tap away.
 */
export function finderResult(picks: FunctionCode[], cfg: EngineConfig): FinderResult {
  const ranked = scoreFinder(picks);
  const [winner, runnerUp] = [ranked[0]!, ranked[1]!];
  const close = winner.total > 0 && runnerUp.total >= winner.total * (1 - cfg.finderCloseMatchRatio) - 1e-9;
  return close ? { kind: 'close', options: [winner, runnerUp], ranked } : { kind: 'clear', winner, ranked };
}

/** Checks a question set against the spec's balance rule: every function in exactly 4 options. */
export function isBalancedFinderSet(questions: { options: { function: FunctionCode }[] }[], cfg: EngineConfig): boolean {
  if (questions.length !== cfg.finderQuestions) return false;
  const count = new Map<FunctionCode, number>();
  for (const q of questions) {
    if (q.options.length !== 2) return false;
    for (const o of q.options) count.set(o.function, (count.get(o.function) ?? 0) + 1);
  }
  return count.size === 8 && [...count.values()].every((n) => n === (cfg.finderQuestions * 2) / 8);
}

/** Cuts text at the last full word with "..." if it is over `max` characters. */
export function truncateAtWord(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 3);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, '')}...`;
}
