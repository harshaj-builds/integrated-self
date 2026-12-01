import { FUNCTION_NAMES, STAGE_NAMES, type FunctionCode, type Headline, type LocalDate, type ReadingRow, type Stage } from '@/engine';

// Strings from docs/mockups and docs/spec.md "Wheel and function detail: copy rules".

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Oct 25" */
export const shortDate = (d: LocalDate) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

export const RINGS = 'Rings mark the five stages.';

export function headlineSub(h: Headline, since: LocalDate): string {
  const date = shortDate(since);
  switch (h.kind) {
    case 'rising': return `Up within ${STAGE_NAMES[h.sub.stage]} since ${date}. ${RINGS}`;
    case 'reached': return `Reached ${STAGE_NAMES[h.stage]} since ${date}. ${RINGS}`;
    case 'dipped': return `Down to ${STAGE_NAMES[h.stage]} since ${date}. ${RINGS}`;
    default: return `No stage changes since ${date}. ${RINGS}`;
  }
}

/** Overview stage list (docs/mockups/Fe · Overview.png). */
export const STAGE_LINES: Record<Stage, string> = {
  1: 'You rarely notice it at all',
  2: 'You catch it afterward, not yet during',
  3: 'You catch it in the moment, some of the time',
  4: 'You use it on purpose when it fits',
  5: 'You reach for it without effort',
};

export const STALE_LINE = 'It has been a while. A retest keeps this accurate.';

export function readingLine(r: ReadingRow): { label: string; detail: string } {
  if (r.source === 'checkin') {
    return { label: 'Check-in', detail: r.nudge === 'up' ? 'small nudge up' : r.nudge === 'down' ? 'small nudge down' : 'no change' };
  }
  // docs/mockups/Fe · Progress.png: "low in Noticing", "middle of Noticing".
  return { label: r.source === 'test' ? 'Test' : 'Baseline', detail: `${r.third} ${r.third === 'middle' ? 'of' : 'in'} ${STAGE_NAMES[r.stage]}` };
}

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const withoutPeriod = (s: string) => s.replace(/\.\s*$/, '');

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
export const ordinal = (n: number) => ORDINAL[n - 1]!;

export const stageLabel = (measured: boolean, stage: Stage | null, notMeasured: string) =>
  measured && stage ? STAGE_NAMES[stage] : notMeasured;

export const fnName = (fn: FunctionCode) => FUNCTION_NAMES[fn];

/** Practice tab title: short_title, or for sample rows without one the short text in sentence case. */
export const practiceTitle = (e: { short_title: string | null; short_text: string | null; text: string }) =>
  e.short_title ?? capitalise(withoutPeriod(e.short_text ?? e.text));
