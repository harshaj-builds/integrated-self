import { describe, expect, it } from 'vitest';
import { countedTries, currentAssignmentTries, triesByFeel, type Try } from '../experiments.ts';
import { useOnPurpose, type TryWithFunction } from '../progress.ts';
import { cfg } from './helpers.ts';

// docs/spec.md "Week flow": swapping keeps the day count; the week's screens count only
// tries on the current assignment; older tries still count on Progress.

type WeekTry = Try & { assignmentId: string };
const tryOn = (assignmentId: string, localDate: string, feel: Try['feel'] = 'okay'): WeekTry =>
  ({ id: `${assignmentId}-${localDate}-${feel}`, assignmentId, localDate, createdAt: `${localDate}T12:00:00Z`, feel });

// Week started 2026-11-24 on assignment a1 (experiment X).
const a1Tries = [tryOn('a1', '2026-11-24', 'awkward'), tryOn('a1', '2026-11-25', 'good')];

describe('swapping experiments mid-week', () => {
  it('the new assignment starts at 0 tries logged, so the next log is "Try 1"', () => {
    const week = currentAssignmentTries(a1Tries, 'a2'); // swapped to experiment Y
    expect(countedTries(week, cfg).counted).toHaveLength(0);
    expect(countedTries(week, cfg).counted.length + 1).toBe(1);
    expect(triesByFeel(week, cfg)).toEqual({ awkward: 0, okay: 0, good: 0 });
  });

  it('counts only tries logged after the swap', () => {
    const all = [...a1Tries, tryOn('a2', '2026-11-26', 'good')];
    const week = currentAssignmentTries(all, 'a2');
    expect(week.map((t) => t.id)).toEqual(['a2-2026-11-26-good']);
    expect(triesByFeel(week, cfg)).toEqual({ awkward: 0, okay: 0, good: 1 });
  });

  it('swapping back to a dropped experiment is a new assignment and starts at 0', () => {
    // a1 = X, a2 = Y, a3 = X again. a1's tries stay saved but do not count on a3.
    const all = [...a1Tries, tryOn('a2', '2026-11-26')];
    expect(currentAssignmentTries(all, 'a3')).toEqual([]);
    expect(all.filter((t) => t.assignmentId === 'a1')).toHaveLength(2);
  });
});

describe('Progress after a swap', () => {
  it('"You use <Function> on purpose" still counts every try on the focus function', () => {
    // Experiments X (a1, a3) and Y (a2) are all Fe experiments.
    const fe = (localDate: string, feel: TryWithFunction['feel']): TryWithFunction => ({ localDate, feel, experimentFunction: 'Fe' });
    const tries = [fe('2026-11-24', 'awkward'), fe('2026-11-25', 'good'), fe('2026-11-26', 'okay'), fe('2026-11-27', 'good')];
    expect(useOnPurpose(tries, 'Fe', '2026-11-30', cfg)).toEqual({ function: 'Fe', tries: 4, okayOrGood: 3 });
  });
});
