import { describe, expect, it } from 'vitest';
import { applyReading, isClear, NOT_MEASURED, rawStage, replay } from '../stage.ts';
import type { StageState } from '../types.ts';
import { cfg } from './helpers.ts';

const at = (stage: StageState['stage']): StageState => ({ ...NOT_MEASURED, measured: true, stage });

describe('raw stage bands', () => {
  it.each([
    [0, 1], [0.99, 1], [1, 2], [1.99, 2], [2, 3], [2.99, 3], [3, 4], [4, 5], [5, 5],
  ])('S=%s is stage %s', (s, st) => expect(rawStage(s)).toBe(st));
});

describe('clear margin', () => {
  it('up from Noticing: 2.10 counts, 2.09 does not', () => {
    expect(isClear(2.1, 2, 3, cfg)).toBe(true);
    expect(isClear(2.09, 2, 3, cfg)).toBe(false);
  });
  it('down from Practicing: 1.90 counts, 1.91 does not', () => {
    expect(isClear(1.9, 3, 2, cfg)).toBe(true);
    expect(isClear(1.91, 3, 2, cfg)).toBe(false);
  });
  it('a reading 0.05 past a band edge never creates a pending move', () => {
    for (let edge = 1; edge <= 4; edge++) {
      const up = applyReading(at(edge as 1), { score: edge + 0.05, date: '2026-01-01' }, cfg);
      expect(up.state.pendingStage).toBeNull();
      const down = applyReading(at((edge + 1) as 2), { score: edge - 0.05, date: '2026-01-01' }, cfg);
      expect(down.state.pendingStage).toBeNull();
    }
  });
});

describe('stage rule (spec pseudocode)', () => {
  it('first reading sets the stage', () => {
    const r = applyReading(NOT_MEASURED, { score: 1.5, date: '2026-01-01' }, cfg);
    expect(r.state).toMatchObject({ measured: true, stage: 2, pendingStage: null });
  });

  it('worked example: Fe at Noticing reaches Practicing on Dec 20 and not before', () => {
    let s = at(2);
    s = applyReading(s, { score: 2.04, date: '2026-11-30' }, cfg).state; // not clear
    expect(s).toMatchObject({ stage: 2, pendingStage: null });
    s = applyReading(s, { score: 2.2, date: '2026-12-11' }, cfg).state; // clear: pending
    expect(s).toMatchObject({ stage: 2, pendingStage: 3, pendingDate: '2026-12-11' });
    const r = applyReading(s, { score: 2.23, date: '2026-12-20' }, cfg); // 9 days later
    expect(r.event).toEqual({ kind: 'moved', from: 2, to: 3, direction: 'up' });
    expect(r.state).toMatchObject({ stage: 3, pendingStage: null });
  });

  it('agrees but too soon: keep waiting, pending date unchanged', () => {
    let s = applyReading(at(2), { score: 2.2, date: '2026-12-11' }, cfg).state;
    const r = applyReading(s, { score: 2.3, date: '2026-12-17' }, cfg); // 6 days
    expect(r.event).toMatchObject({ kind: 'waiting', daysSoFar: 6 });
    expect(r.state).toMatchObject({ stage: 2, pendingStage: 3, pendingDate: '2026-12-11' });
    s = r.state;
    expect(applyReading(s, { score: 2.3, date: '2026-12-18' }, cfg).state.stage).toBe(3); // 7 days
  });

  it('a reading back inside or on the edge cancels the pending move', () => {
    let s = applyReading(at(2), { score: 2.2, date: '2026-12-11' }, cfg).state;
    s = applyReading(s, { score: 2.05, date: '2026-12-14' }, cfg).state;
    expect(s.pendingStage).toBeNull();
    s = applyReading(s, { score: 2.2, date: '2026-12-20' }, cfg).state;
    expect(s).toMatchObject({ stage: 2, pendingStage: 3, pendingDate: '2026-12-20' });
  });

  it('one reading never moves a stage', () => {
    const r = applyReading(at(2), { score: 4.5, date: '2026-01-01' }, cfg);
    expect(r.state.stage).toBe(2);
  });

  it('a two-band jump needs two moves, one band each', () => {
    const { state, changes } = replay('Fe', [
      { function: 'Fe', source: 'test', score: 1.5, date: '2026-01-01' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-10' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-17' },
    ], cfg);
    expect(changes.map((c) => c.to)).toEqual([3]);
    expect(state).toMatchObject({ stage: 3, pendingStage: null });
    const more = replay('Fe', [
      { function: 'Fe', source: 'test', score: 1.5, date: '2026-01-01' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-10' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-17' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-24' },
      { function: 'Fe', source: 'test', score: 3.5, date: '2026-01-31' },
    ], cfg);
    expect(more.changes.map((c) => c.to)).toEqual([3, 4]);
  });

  it('moves down the same way', () => {
    const { changes } = replay('Fe', [
      { function: 'Fe', source: 'test', score: 2.5, date: '2026-01-01' },
      { function: 'Fe', source: 'test', score: 1.85, date: '2026-01-05' },
      { function: 'Fe', source: 'checkin', score: 1.88, date: '2026-01-12' },
    ], cfg);
    expect(changes).toEqual([{ function: 'Fe', from: 3, to: 2, direction: 'down', date: '2026-01-12' }]);
  });
});
