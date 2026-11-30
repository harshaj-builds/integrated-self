import { describe, expect, it } from 'vitest';
import { AXIS_ORDER, buildWheel, compareOutline, headline, radius, ringRadii } from '../wheel.ts';
import type { Reading } from '../types.ts';
import { cfg, MOCKUP_INTP, snaps } from './helpers.ts';

const rd = (fn: Reading['function'], score: number, date: string, source: Reading['source'] = 'checkin'): Reading => ({ function: fn, score, date, source });

describe('wheel', () => {
  it('radius = 10 + 24 x S; rings at 34, 58, 82, 106, 130', () => {
    expect(radius(0, cfg)).toBe(10);
    expect(radius(2.5, cfg)).toBe(70);
    expect(ringRadii(cfg)).toEqual([34, 58, 82, 106, 130]);
  });

  it('axis order clockwise from the top, partners opposite', () => {
    expect(AXIS_ORDER).toEqual(['Ne', 'Ni', 'Te', 'Ti', 'Si', 'Se', 'Fi', 'Fe']);
    const opp = (f: string) => AXIS_ORDER[(AXIS_ORDER.indexOf(f as never) + 4) % 8];
    expect([opp('Ti'), opp('Ne'), opp('Te'), opp('Ni')]).toEqual(['Fe', 'Si', 'Fi', 'Se']);
  });

  it('unmeasured functions sit at r = 30 and are left out of the outline', () => {
    const w = buildWheel(MOCKUP_INTP, 'Fe', cfg);
    expect(w.outline.map((p) => p.function)).toEqual(['Ne', 'Te', 'Ti', 'Si', 'Fi', 'Fe']);
    const ni = w.points.find((p) => p.function === 'Ni')!;
    expect(ni).toMatchObject({ measured: false, r: 30 });
    expect(w.points.find((p) => p.function === 'Fe')!.focus).toBe(true);
    const ne = w.points.find((p) => p.function === 'Ne')!;
    expect(ne.x).toBeCloseTo(0);
    expect(ne.y).toBeCloseTo(-radius(2.6, cfg));
  });

  it('compare outline uses S 30 days ago and drops functions not measured then', () => {
    const readings = [rd('Fe', 1.2, '2026-10-01', 'test'), rd('Fe', 1.6, '2026-11-20'), rd('Ti', 3.5, '2026-11-25', 'test')];
    const out = compareOutline(readings, '2026-11-30', cfg);
    expect(out.map((p) => p.function)).toEqual(['Fe']);
    expect(out[0]!.r).toBeCloseTo(radius(1.2, cfg));
  });

  describe('headline rules, in order', () => {
    it('stage moved up in the last 14 days', () => {
      const readings = [rd('Fe', 1.5, '2026-10-01', 'test'), rd('Fe', 2.2, '2026-11-10', 'test'), rd('Fe', 2.3, '2026-11-20')];
      const h = headline(readings, snaps({ Fe: 2.3 }), '2026-11-30', cfg);
      expect(h).toMatchObject({ kind: 'reached', text: 'Connection (Fe) reached Practicing' });
    });
    it('largest 30-day rise of 0.2 or more', () => {
      const readings = [rd('Fe', 1.3, '2026-10-20', 'test'), rd('Fe', 1.6, '2026-11-25'), rd('Ti', 3.4, '2026-10-20', 'test'), rd('Ti', 3.5, '2026-11-25')];
      const h = headline(readings, snaps({ Fe: 1.6, Ti: 3.5 }), '2026-11-30', cfg);
      expect(h).toMatchObject({ kind: 'rising', function: 'Fe', text: 'Connection (Fe) is rising' });
      expect(h.sub).toEqual({ function: 'Fe', stage: 2, direction: 'up', since: '2026-10-31' });
    });
    it('a rise of 0.19 is not enough; stage moved down in the last 14 days', () => {
      const readings = [rd('Fe', 2.5, '2026-10-01', 'test'), rd('Fe', 1.85, '2026-11-10', 'test'), rd('Fe', 1.88, '2026-11-20'), rd('Ti', 3.31, '2026-10-20', 'test'), rd('Ti', 3.5, '2026-11-25')];
      const h = headline(readings, snaps({ Fe: 1.88, Ti: 3.5 }), '2026-11-30', cfg);
      expect(h).toMatchObject({ kind: 'dipped', text: 'Connection (Fe) dipped this month' });
    });
    it('otherwise holding steady', () => {
      const h = headline([rd('Ti', 3.5, '2026-09-01', 'test')], snaps({ Ti: 3.5 }), '2026-11-30', cfg);
      expect(h).toEqual({ kind: 'steady', text: 'Holding steady', sub: null });
    });
  });
});
