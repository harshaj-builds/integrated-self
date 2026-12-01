import { FUNCTION_NAMES, STAGE_NAMES, type FunctionCode, type ResultLine, type Stage } from '@/engine';

// docs/spec.md "Test result copy".

const named = (fn: FunctionCode) => `${FUNCTION_NAMES[fn]} (${fn})`;
const AGREE = 'Your stage moves only when two readings in a row agree.';

/** The one line under "Within <stage>". */
export function resultText(line: ResultLine, fn: FunctionCode): string {
  switch (line.kind) {
    case 'moved':
      return line.direction === 'up'
        ? `Your stage moved up to ${STAGE_NAMES[line.to]}. Two readings in a row agreed.`
        : `${named(fn)} has dipped back to ${STAGE_NAMES[line.to]}. That's common under stress.`;
    case 'pending':
      return `This reading lands in ${STAGE_NAMES[line.to]}. Your stage moves when the next reading agrees.`;
    case 'first':
      return `This is your first ${named(fn)} reading. ${AGREE}`;
    case 'step':
      if (line.direction === 'same') return `About the same as last time. ${AGREE}`;
      return `A small step ${line.direction}. Small moves can be normal variation. ${AGREE}`;
  }
}

/** "Your experiment stays the same" box, shown only when this week's experiment is on the tested function. */
export function experimentBox(title: string, stage: Stage, moved: { from: Stage; to: Stage } | null) {
  return moved
    ? { heading: 'Your experiment stays the same for now', body: `"${title}" suits ${STAGE_NAMES[moved.from]}; next week's experiment will suit ${STAGE_NAMES[moved.to]}.` }
    : { heading: 'Your experiment stays the same', body: `"${title}" suits ${STAGE_NAMES[stage]}.` };
}

export const withinTitle = (stage: Stage) => `Within ${STAGE_NAMES[stage]}`;
export const withinStart = (stage: Stage) => `Start of ${STAGE_NAMES[stage]}`;
export const withinNext = (stage: Stage) => (stage < 5 ? `Next: ${STAGE_NAMES[(stage + 1) as Stage]}` : null);
