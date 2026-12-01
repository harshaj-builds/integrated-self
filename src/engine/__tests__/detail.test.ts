import { describe, expect, it } from 'vitest';
import { bandThird, chartBands, pathCards, practiceLists, readingRows, retestInfo, stackOrder } from '../detail.ts';
import type { Experiment } from '../experiments.ts';
import type { Reading } from '../types.ts';
import { cfg, MOCKUP_INTP } from './helpers.ts';

describe('function detail rules', () => {
  it('band thirds: low, middle, high within a stage', () => {
    expect(bandThird(1.1)).toEqual({ stage: 2, third: 'low' });
    expect(bandThird(1.5)).toEqual({ stage: 2, third: 'middle' });
    expect(bandThird(1.9)).toEqual({ stage: 2, third: 'high' });
    expect(bandThird(0)).toEqual({ stage: 1, third: 'low' });
    expect(bandThird(5)).toEqual({ stage: 5, third: 'high' });
  });

  it('readings: newest first, check-ins as nudges against the previous reading (mockup Fe)', () => {
    const r: Reading[] = [
      { function: 'Fe', source: 'test', score: 1.2, date: '2026-10-29' },
      { function: 'Fe', source: 'checkin', score: 1.23, date: '2026-11-09' },
      { function: 'Fe', source: 'checkin', score: 1.26, date: '2026-11-16' },
      { function: 'Fe', source: 'test', score: 1.5, date: '2026-11-20' },
      { function: 'Ti', source: 'test', score: 3.5, date: '2026-11-20' },
    ];
    expect(readingRows('Fe', r)).toEqual([
      { date: '2026-11-20', source: 'test', stage: 2, third: 'middle' },
      { date: '2026-11-16', source: 'checkin', nudge: 'up' },
      { date: '2026-11-09', source: 'checkin', nudge: 'up' },
      { date: '2026-10-29', source: 'test', stage: 2, third: 'low' },
    ]);
  });

  it('chart shows the current band with one below and one above, clamped', () => {
    expect(chartBands(2)).toEqual([1, 2, 3]);
    expect(chartBands(1)).toEqual([1, 2, 3]);
    expect(chartBands(5)).toEqual([3, 4, 5]);
  });

  it('retest suggested 21 days after the last test; stale from 60 days', () => {
    expect(retestInfo('2026-11-20', '2026-11-25', cfg)).toEqual({ lastTestOn: '2026-11-20', suggestedFrom: '2026-12-11', stale: false });
    expect(retestInfo('2026-09-01', '2026-11-25', cfg)?.stale).toBe(true);
    expect(retestInfo(null, '2026-11-25', cfg)).toBeNull();
  });

  it('practice: up next is the next two picks after the current one; unlocks lists locked ones', () => {
    const e = (id: string, sortOrder: number, unlockStage: 3 | null = null): Experiment => ({ id, function: 'Fe', stage: 2, unlockStage, sortOrder });
    const library = [e('a', 1), e('b', 2), e('c', 3), e('d', 4), e('e', 5), e('L1', 10, 3), e('L2', 11, 3), e('L3', 12, 3)];
    const out = practiceLists({ library, history: [{ experimentId: 'c', startDate: '2026-11-09' }], fn: 'Fe', stage: 2, currentExperimentId: 'a', today: '2026-11-25', cfg });
    expect(out.upNext).toEqual(['b', 'd']);
    expect(out.unlocks.map((u) => u.id)).toEqual(['L1', 'L2']);
  });

  it('path for the mockup INTP: phase 1 current with 3 of 4, Fe is the focus row', () => {
    const p = pathCards('INTP', MOCKUP_INTP, 'Fe', cfg);
    expect(p.current).toBe(1);
    expect(p.cards.map((c) => [c.status, c.done, c.total])).toEqual([['current', 3, 4], ['later', 1, 4], ['later', 1, 8]]);
    expect(p.cards[0]!.rows.find((r) => r.focus)?.function).toBe('Fe');
    expect(p.cards[1]!.rows.filter((r) => !r.measured).map((r) => r.function)).toEqual(['Ni', 'Se']);
  });

  it('VoiceOver order is the stack', () => {
    expect(stackOrder('INTP')).toEqual(['Ti', 'Ne', 'Si', 'Fe', 'Te', 'Ni', 'Se', 'Fi']);
  });
});
