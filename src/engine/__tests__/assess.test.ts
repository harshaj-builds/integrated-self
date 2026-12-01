import { describe, expect, it } from 'vitest';
import { minutesLeft, pickCheckinItems, pickTestItems, resultLine, seededShuffle, withinBand } from '../assess.ts';
import { cfg } from './helpers.ts';

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);

describe('test and check-in rules', () => {
  it('shuffle is stable for a seed and keeps every item', () => {
    const a = seededShuffle(ids('x', 10), 's1');
    expect(seededShuffle(ids('x', 10), 's1')).toEqual(a);
    expect([...a].sort()).toEqual(ids('x', 10).sort());
  });

  it('a retest repeats at most 4 items from the last test when the bank allows', () => {
    const bank = ids('i', 24);
    const last = bank.slice(0, 12);
    const picked = pickTestItems(bank, last, 'seed', cfg);
    expect(picked).toHaveLength(12);
    expect(new Set(picked).size).toBe(12);
    expect(picked.filter((id) => last.includes(id)).length).toBeLessThanOrEqual(4);
  });

  it('a small bank still gives a full test, repeating what it must', () => {
    const bank = ids('i', 12);
    expect(pickTestItems(bank, bank, 'seed', cfg)).toHaveLength(12);
  });

  it('check-in questions skip ones shown in the last 8 weeks', () => {
    const bank = ids('q', 30);
    const history = [{ itemIds: ['q1', 'q2', 'q3'], date: '2026-11-23' }, { itemIds: ['q4', 'q5', 'q6'], date: '2026-09-01' }];
    const picked = pickCheckinItems(bank, history, '2026-11-30', 'seed', cfg);
    expect(picked).toHaveLength(3);
    expect(picked.some((id) => ['q1', 'q2', 'q3'].includes(id))).toBe(false);
  });

  it('with too few fresh questions, the least recently shown fill in', () => {
    const bank = ids('q', 4);
    const history = [{ itemIds: ['q1', 'q2'], date: '2026-11-23' }, { itemIds: ['q3'], date: '2026-11-02' }];
    const picked = pickCheckinItems(bank, history, '2026-11-30', 'seed', cfg);
    expect(picked).toEqual(['q4', 'q3', expect.stringMatching(/q[12]/)]);
  });

  it('minutes left scale with the questions remaining, at least 1', () => {
    expect(minutesLeft(12, cfg)).toBe(3);
    expect(minutesLeft(8, cfg)).toBe(2);
    expect(minutesLeft(1, cfg)).toBe(1);
  });

  it('result line: moved, then pending, then first, then step', () => {
    expect(resultLine({ kind: 'moved', from: 2, to: 3, direction: 'up' }, 1.9, 2.3, cfg)).toEqual({ kind: 'moved', direction: 'up', to: 3 });
    expect(resultLine({ kind: 'pending', to: 3 }, 1.9, 2.2, cfg)).toEqual({ kind: 'pending', to: 3 });
    expect(resultLine({ kind: 'waiting', to: 3, daysSoFar: 3 }, 2.2, 2.3, cfg)).toEqual({ kind: 'pending', to: 3 });
    expect(resultLine({ kind: 'initial', stage: 2 }, null, 1.5, cfg)).toEqual({ kind: 'first' });
    expect(resultLine({ kind: 'none' }, 1.2, 1.5, cfg)).toEqual({ kind: 'step', direction: 'up' });
    expect(resultLine({ kind: 'none' }, 1.5, 1.2, cfg)).toEqual({ kind: 'step', direction: 'down' });
    expect(resultLine({ kind: 'none' }, 1.5, 1.54, cfg)).toEqual({ kind: 'step', direction: 'same' });
  });

  it('position within a band (mockup: Oct 29 low, Nov 20 middle of Noticing)', () => {
    expect(withinBand(1.2, 2)).toBeCloseTo(0.2);
    expect(withinBand(1.5, 2)).toBeCloseTo(0.5);
    expect(withinBand(2.3, 2)).toBe(1);
  });
});
