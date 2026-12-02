import { describe, expect, it } from 'vitest';
import { catchStressSooner, outsideView, resetsHelp, scoreChart, useOnPurpose, type ResetRow } from '../progress.ts';
import { cfg } from './helpers.ts';

const reset = (startedOn: string, caught: ResetRow['caught'], followup: ResetRow['followup'] = null): ResetRow =>
  ({ startedOn, startedAt: `${startedOn}T12:00:00Z`, caught, followup });

describe('progress cards', () => {
  it('catch stress sooner: hidden under 3 answered, then early of last 5, with October comparison', () => {
    expect(catchStressSooner([reset('2026-11-01', 'early'), reset('2026-11-02', null), reset('2026-11-03', 'after')], '2026-11-30', cfg)).toBeNull();
    const rows = [
      reset('2026-10-02', 'early'), reset('2026-10-05', 'after'), reset('2026-10-09', 'partway'), reset('2026-10-12', 'after'), reset('2026-10-20', 'after'),
      reset('2026-11-03', 'early'), reset('2026-11-08', 'partway'), reset('2026-11-14', 'early'), reset('2026-11-20', 'after'), reset('2026-11-25', 'early'),
    ];
    expect(catchStressSooner(rows, '2026-11-30', cfg)).toEqual({ early: 3, total: 5, comparison: { month: '2026-10', early: 1, total: 5 } });
  });
  it('comparison only when the previous month also meets the threshold', () => {
    const rows = [reset('2026-10-02', 'early'), reset('2026-11-03', 'early'), reset('2026-11-08', 'early'), reset('2026-11-14', 'after')];
    expect(catchStressSooner(rows, '2026-11-30', cfg)!.comparison).toBeNull();
  });
  it('score chart: hidden under 2 readings, daily S, test diamonds', () => {
    expect(scoreChart('Fe', [{ function: 'Fe', source: 'test', score: 1.2, date: '2026-11-01' }], '2026-11-30', cfg)).toBeNull();
    const c = scoreChart('Fe', [
      { function: 'Fe', source: 'test', score: 1.2, date: '2026-11-01' },
      { function: 'Fe', source: 'checkin', score: 1.25, date: '2026-11-08' },
    ], '2026-11-30', cfg)!;
    expect(c.days[0]).toEqual({ date: '2026-11-01', score: 1.2 });
    expect(c.days.at(-1)).toEqual({ date: '2026-11-30', score: 1.25 });
    expect(c.markers).toEqual([{ date: '2026-11-01', score: 1.2 }]);
  });
  it('resets help: Yes or A little over answered, last 30 days, 3+ answered', () => {
    const rows = [reset('2026-11-20', 'early', 'yes'), reset('2026-11-21', 'early', 'little'), reset('2026-11-22', 'early', 'no'), reset('2026-11-23', 'early', 'yes'), reset('2026-09-01', 'early', 'no')];
    expect(resetsHelp(rows, '2026-11-30', cfg)).toEqual({ helped: 3, answered: 4 });
    expect(resetsHelp(rows.slice(0, 2), '2026-11-30', cfg)).toBeNull();
  });
  it('use on purpose: tries on the focus function, okay or good, 30 days, 2+', () => {
    const tries = [
      { localDate: '2026-11-20', feel: 'good' as const, experimentFunction: 'Fe' as const },
      { localDate: '2026-11-21', feel: 'awkward' as const, experimentFunction: 'Fe' as const },
      { localDate: '2026-11-22', feel: 'okay' as const, experimentFunction: 'Ti' as const },
    ];
    expect(useOnPurpose(tries, 'Fe', '2026-11-30', cfg)).toEqual({ function: 'Fe', tries: 2, okayOrGood: 1 });
    expect(useOnPurpose(tries, 'Ti', '2026-11-30', cfg)).toBeNull();
  });
  it('on purpose: a try with the feel skipped counts as a try, not as okay or good', () => {
    const t = (feel: 'okay' | null) => ({ localDate: '2026-11-20', feel, experimentFunction: 'Fe' as const });
    expect(useOnPurpose([t('okay'), t(null), t(null)], 'Fe', '2026-11-30', cfg)).toEqual({ function: 'Fe', tries: 3, okayOrGood: 1 });
  });
  it('outside view: combined only, 2+ people', () => {
    expect(outsideView([{ itemId: 'i', value: 2, respondentId: 'a' }], cfg)).toBeNull();
    expect(outsideView([{ itemId: 'i', value: 2, respondentId: 'a' }, { itemId: 'i', value: 4, respondentId: 'b' }], cfg))
      .toEqual({ people: 2, items: [{ itemId: 'i', mean: 3, people: 2 }] });
  });
});

import { firstWeek } from '../today.ts';
describe('firstWeek', () => {
  const started = [{ startDate: '2026-11-02', lengthDays: 7 }];
  it('is the first week until the first check-in, and the check-in opens on the last day', () => {
    expect(firstWeek({ started, anyCheckin: false, today: '2026-11-02' })).toEqual({ firstWeek: true, checkinOpensOn: '2026-11-08' });
    expect(firstWeek({ started, anyCheckin: false, today: '2026-11-08' })).toEqual({ firstWeek: true, checkinOpensOn: null });
    expect(firstWeek({ started, anyCheckin: true, today: '2026-11-03' })).toEqual({ firstWeek: false, checkinOpensOn: null });
  });
  it('is not the first week once a second experiment has started', () => {
    expect(firstWeek({ started: [...started, { startDate: '2026-11-09', lengthDays: 7 }], anyCheckin: false, today: '2026-11-10' }).firstWeek).toBe(false);
  });
});
