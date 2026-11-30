import { describe, expect, it } from 'vitest';
import { dedupeByKey, nudgeTotal, scoreS, type CheckinPick } from '../nudges.ts';
import { cfg } from './helpers.ts';

const LAST_TEST = '2026-01-01T12:00:00Z';
const pick = (week: string, n = 0): CheckinPick => ({ week, date: week, createdAt: `${week}T10:00:0${n}Z` });
const measured = { measured: true, lastTestAt: LAST_TEST };

describe('nudges', () => {
  it('0.03 per pick, capped at 0.06 a week', () => {
    expect(nudgeTotal([pick('2026-01-05')], measured, cfg)).toBe(0.03);
    expect(nudgeTotal([pick('2026-01-05', 1), pick('2026-01-05', 2)], measured, cfg)).toBe(0.06);
    expect(nudgeTotal([1, 2, 3].map((n) => pick('2026-01-05', n)), measured, cfg)).toBe(0.06);
  });

  it('check-ins alone never raise S by more than 0.5 between tests', () => {
    const picks: CheckinPick[] = [];
    for (let w = 0; w < 52; w++) {
      const d = new Date(Date.UTC(2026, 0, 5 + w * 7)).toISOString().slice(0, 10);
      for (let n = 0; n < 3; n++) picks.push(pick(d, n));
    }
    const N = nudgeTotal(picks, measured, cfg);
    expect(N).toBe(0.5);
    expect(scoreS(2.0, N, cfg)! - 2.0).toBeLessThanOrEqual(0.5);
  });

  it('S is capped at 5', () => {
    expect(scoreS(4.8, 0.5, cfg)).toBe(5);
  });

  it('picks on a not-measured function add nothing', () => {
    expect(nudgeTotal([pick('2026-01-05')], { measured: false, lastTestAt: null }, cfg)).toBe(0);
    expect(scoreS(null, 0, cfg)).toBeNull();
  });

  it('a new test resets nudges: only picks after the last test count', () => {
    const picks = [pick('2026-01-05'), pick('2026-01-12'), pick('2026-01-19')];
    expect(nudgeTotal(picks, { measured: true, lastTestAt: '2026-01-15T00:00:00Z' }, cfg)).toBe(0.03);
  });

  it('nudges are never negative and never decay with time', () => {
    expect(nudgeTotal([], measured, cfg)).toBe(0);
    expect(nudgeTotal([pick('2026-01-05')], measured, cfg)).toBe(0.03);
  });

  it('idempotency keys: replayed rows count once', () => {
    const rows = [{ idempotencyKey: 'a' }, { idempotencyKey: 'a' }, { idempotencyKey: 'b' }];
    expect(dedupeByKey(rows)).toHaveLength(2);
  });
});
