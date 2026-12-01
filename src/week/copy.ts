import { FUNCTION_NAMES, positionOf, ROLES, STAGE_NAMES, type DayPart, type FunctionCode, type PersonalityType, type Phase, type Stage } from '@/engine';
import type { ExperimentRow } from './data';

// Strings from docs/mockups and docs/spec.md "Today and the week: copy rules".

export const greeting = (part: DayPart, name: string) =>
  `${part === 'morning' ? 'Good morning,' : part === 'afternoon' ? 'Good afternoon,' : 'Good evening,'} ${name}.`;

export const fnLabel = (fn: FunctionCode) => `${fn} · ${FUNCTION_NAMES[fn]}`;

export function pathCard(p: { phase: Phase; done: number }): { title: string; line: string } {
  switch (p.phase) {
    case 1: return { title: 'Your path · Phase 1', line: `${p.done} of your main 4 are at Practicing or above` };
    case 2: return { title: 'Your path · Phase 2', line: `${p.done} of your outside 4 are at Noticing or above` };
    case 3: return { title: 'Your path · Phase 3', line: `${p.done} of 8 are at Comfortable or above` };
    default: return { title: 'Your path · Integrated', line: 'All eight are at Comfortable or above' };
  }
}

export const triesLogged = (n: number) => `${n} ${n === 1 ? 'try' : 'tries'} logged`;

/** "Why this one:" first sentence from the focus decision, then the experiment's framing or why line. */
export function whyThisOne(fn: FunctionCode, stage: Stage | null, phase: Phase, type: PersonalityType, e: ExperimentRow): string {
  const st = stage ? STAGE_NAMES[stage] : '';
  const first =
    phase === 1 ? `${fn} is the lowest of your main four, and you are at ${st}.`
    : phase === 2 ? `${fn} is the lowest of your outside four, and you are at ${st}.`
    : `${fn} is your lowest function, and you are at ${st}.`;
  const second = e.framing?.[String(positionOf(type, fn))] ?? e.why;
  return second ? `${first} ${second}` : first;
}

/** Badge on This week's experiment: "Fe · Connection · your growth edge". */
export const roleBadge = (fn: FunctionCode, type: PersonalityType) =>
  `${fnLabel(fn)} · your ${ROLES[positionOf(type, fn)].name.toLowerCase()}`;

export const FEELS = [
  { key: 'awkward', label: 'Awkward', line: 'It felt forced, and that is fine.' },
  { key: 'okay', label: 'Okay', line: 'It worked, or at least nothing went wrong.' },
  { key: 'good', label: 'Good', line: 'It went better than I expected.' },
] as const;

export const measureLine = (fn: FunctionCode, items: number, minutes: number) =>
  `Measure ${fn}: ${items} questions, about ${minutes} minutes`;
