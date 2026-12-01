import type { FunctionCode } from './types.ts';

// docs/spec.md "Core model".

export const FUNCTION_NAMES: Record<FunctionCode, string> = {
  Ti: 'Analysis',
  Te: 'Organizing',
  Fi: 'Values',
  Fe: 'Connection',
  Ni: 'Insight',
  Ne: 'Possibilities',
  Si: 'Experience',
  Se: 'Presence',
};

export type Position = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const ROLES: Record<Position, { name: string; group: 'main' | 'outside' }> = {
  1: { name: 'Home base', group: 'main' },
  2: { name: 'Helper', group: 'main' },
  3: { name: 'Backup', group: 'main' },
  4: { name: 'Growth edge', group: 'main' },
  5: { name: 'Counterweight', group: 'outside' },
  6: { name: 'Inner critic', group: 'outside' },
  7: { name: 'Blind spot', group: 'outside' },
  8: { name: 'Deep reserve', group: 'outside' },
};

type Stack = readonly [FunctionCode, FunctionCode, FunctionCode, FunctionCode, FunctionCode, FunctionCode, FunctionCode, FunctionCode];

export const STACKS = {
  INTJ: ['Ni', 'Te', 'Fi', 'Se', 'Ne', 'Ti', 'Fe', 'Si'],
  INTP: ['Ti', 'Ne', 'Si', 'Fe', 'Te', 'Ni', 'Se', 'Fi'],
  ENTJ: ['Te', 'Ni', 'Se', 'Fi', 'Ti', 'Ne', 'Si', 'Fe'],
  ENTP: ['Ne', 'Ti', 'Fe', 'Si', 'Ni', 'Te', 'Fi', 'Se'],
  INFJ: ['Ni', 'Fe', 'Ti', 'Se', 'Ne', 'Fi', 'Te', 'Si'],
  INFP: ['Fi', 'Ne', 'Si', 'Te', 'Fe', 'Ni', 'Se', 'Ti'],
  ENFJ: ['Fe', 'Ni', 'Se', 'Ti', 'Fi', 'Ne', 'Si', 'Te'],
  ENFP: ['Ne', 'Fi', 'Te', 'Si', 'Ni', 'Fe', 'Ti', 'Se'],
  ISTJ: ['Si', 'Te', 'Fi', 'Ne', 'Se', 'Ti', 'Fe', 'Ni'],
  ISFJ: ['Si', 'Fe', 'Ti', 'Ne', 'Se', 'Fi', 'Te', 'Ni'],
  ESTJ: ['Te', 'Si', 'Ne', 'Fi', 'Ti', 'Se', 'Ni', 'Fe'],
  ESFJ: ['Fe', 'Si', 'Ne', 'Ti', 'Fi', 'Se', 'Ni', 'Te'],
  ISTP: ['Ti', 'Se', 'Ni', 'Fe', 'Te', 'Si', 'Ne', 'Fi'],
  ISFP: ['Fi', 'Se', 'Ni', 'Te', 'Fe', 'Si', 'Ne', 'Ti'],
  ESTP: ['Se', 'Ti', 'Fe', 'Ni', 'Si', 'Te', 'Fi', 'Ne'],
  ESFP: ['Se', 'Fi', 'Te', 'Ni', 'Si', 'Fe', 'Ti', 'Ne'],
} as const satisfies Record<string, Stack>;

export type PersonalityType = keyof typeof STACKS;
export const TYPES = Object.keys(STACKS) as PersonalityType[];

export function isType(t: unknown): t is PersonalityType {
  return typeof t === 'string' && t in STACKS;
}

export function stackOf(type: PersonalityType): readonly FunctionCode[] {
  return STACKS[type];
}

export function positionOf(type: PersonalityType, fn: FunctionCode): Position {
  return (STACKS[type].indexOf(fn as never) + 1) as Position;
}

export function roleOf(type: PersonalityType, fn: FunctionCode) {
  return ROLES[positionOf(type, fn)];
}

export const mainFour = (type: PersonalityType): FunctionCode[] => STACKS[type].slice(0, 4);
export const outsideFour = (type: PersonalityType): FunctionCode[] => STACKS[type].slice(4);

/** The type with `fn` at position 1 and the same main four, if any. */
export function typeWithTop(type: PersonalityType, fn: FunctionCode): PersonalityType | null {
  const set = new Set(mainFour(type));
  if (!set.has(fn)) return null;
  for (const t of TYPES) {
    const m = mainFour(t);
    if (m[0] === fn && m.every((f) => set.has(f))) return t;
  }
  return null;
}

/**
 * Quick-finder types only. After N tests in a row (default 2) where the same
 * main-four function other than position 1 has the highest S among the main four,
 * suggest the type with that function first and the same main four. Once only.
 *
 * `topAfterEachTest`: the main-four function with the highest S right after each
 * test, oldest first.
 */
export function typeSuggestion(args: {
  type: PersonalityType;
  source: 'picked' | 'finder' | 'changed';
  alreadySuggested: boolean;
  topAfterEachTest: FunctionCode[];
  consecutive: number;
}): PersonalityType | null {
  const { type, source, alreadySuggested, topAfterEachTest, consecutive } = args;
  if (source !== 'finder' || alreadySuggested) return null;
  const last = topAfterEachTest.slice(-consecutive);
  if (last.length < consecutive) return null;
  const fn = last[0]!;
  if (fn === STACKS[type][0] || !last.every((f) => f === fn)) return null;
  return typeWithTop(type, fn);
}

/** The main-four function with the highest S (ties to the lower position number). */
export function topOfMainFour(type: PersonalityType, scores: Partial<Record<FunctionCode, number | null>>): FunctionCode | null {
  let best: FunctionCode | null = null;
  for (const fn of mainFour(type)) {
    const s = scores[fn];
    if (s === null || s === undefined) continue;
    if (best === null || s > (scores[best] as number)) best = fn;
  }
  return best;
}
