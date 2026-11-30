import { describe, expect, it } from 'vitest';
import { scoreBaseline, scoreTest } from '../testScore.ts';
import { cfg } from './helpers.ts';

describe('test scoring', () => {
  it('"Later, when I think back" every time scores 1.5', () => {
    const r = scoreTest(Array(12).fill(1.5), cfg);
    expect(r).toEqual({ status: 'complete', answered: 12, T: 1.5, standardError: 0 });
  });

  it('T is the mean and SE uses the sample SD over sqrt(n)', () => {
    const v = [0.5, 1.5, 2.5, 3.5, 4.5, 0.5, 1.5, 2.5, 3.5, 4.5, 2.5, 2.5];
    const r = scoreTest(v, cfg);
    if (r.status !== 'complete') throw new Error();
    expect(r.T).toBe(2.5);
    const mean = 2.5;
    const sd = Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / 11);
    expect(r.standardError).toBeCloseTo(sd / Math.sqrt(12), 3);
  });

  it('needs at least 10 of 12 answered', () => {
    expect(scoreTest(Array(9).fill(2.5), cfg).status).toBe('partial');
    expect(scoreTest(Array(10).fill(2.5), cfg).status).toBe('complete');
  });

  it('rejects values not on the answer scale', () => {
    expect(() => scoreTest([...Array(11).fill(2.5), 2], cfg)).toThrow();
  });

  it('baseline: 3 items per main-four function, wider SE, missing items leave it unmeasured', () => {
    const r = scoreBaseline({ Ti: [3.5, 2.5, 4.5], Fe: [1.5, 1.5] }, cfg);
    expect(r.Ti).toMatchObject({ status: 'complete', T: 3.5 });
    const ti = r.Ti!;
    const test = scoreTest([3.5, 2.5, 4.5, 3.5, 2.5, 4.5, 3.5, 2.5, 4.5, 3.5, 2.5, 4.5], cfg);
    if (ti.status !== 'complete' || test.status !== 'complete') throw new Error();
    expect(ti.standardError!).toBeGreaterThan(test.standardError!);
    expect(r.Fe).toEqual({ status: 'partial', answered: 2 });
  });
});
