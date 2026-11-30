import { describe, expect, it } from 'vitest';
import { countedTries, isLocked, pickExperiment, triesByFeel, weekInfo, type Experiment, type Try } from '../experiments.ts';
import { cfg } from './helpers.ts';

const lib: Experiment[] = [
  { id: 'fe2-a', function: 'Fe', stage: 2, unlockStage: null, sortOrder: 1 },
  { id: 'fe2-b', function: 'Fe', stage: 2, unlockStage: null, sortOrder: 2 },
  { id: 'fe2-c', function: 'Fe', stage: 2, unlockStage: 3, sortOrder: 0 },
  { id: 'fe3-a', function: 'Fe', stage: 3, unlockStage: null, sortOrder: 1 },
  { id: 'ti2-a', function: 'Ti', stage: 2, unlockStage: null, sortOrder: 1 },
];
const pick = (history: { experimentId: string; startDate: string }[], startDate = '2026-11-30') =>
  pickExperiment({ library: lib, history, focus: 'Fe', focusStage: 2, startDate, cfg });

describe('experiment picking', () => {
  it('focus function and current stage, content order, never locked', () => {
    expect(pick([])).toEqual({ kind: 'experiment', experimentId: 'fe2-a', reused: false });
    expect(isLocked(lib[2]!, 2)).toBe(true);
  });
  it('drops ones assigned in the last 8 weeks and prefers never assigned', () => {
    expect(pick([{ experimentId: 'fe2-a', startDate: '2026-11-01' }])).toMatchObject({ experimentId: 'fe2-b' });
    // fe2-a was assigned 9 weeks ago (available again) but fe2-b was never assigned: prefer fe2-b.
    expect(pick([{ experimentId: 'fe2-a', startDate: '2026-09-28' }])).toMatchObject({ experimentId: 'fe2-b' });
  });
  it('if nothing is left, reuses the least recently assigned', () => {
    expect(pick([{ experimentId: 'fe2-a', startDate: '2026-11-16' }, { experimentId: 'fe2-b', startDate: '2026-11-02' }]))
      .toEqual({ kind: 'experiment', experimentId: 'fe2-b', reused: true });
  });
  it('a not-measured focus gets the measure card', () => {
    expect(pickExperiment({ library: lib, history: [], focus: 'Ni', focusStage: null, startDate: '2026-11-30', cfg }))
      .toEqual({ kind: 'measure', function: 'Ni' });
  });
});

describe('the week', () => {
  it('runs experiment_length_days from start_date', () => {
    expect(weekInfo('2026-11-24', 7, '2026-11-24', cfg)).toMatchObject({ dayNumber: 1, lastDay: '2026-11-30', showSummary: false });
    expect(weekInfo('2026-11-24', 7, '2026-11-30', cfg)).toMatchObject({ dayNumber: 7, showSummary: true, over: false });
    expect(weekInfo('2026-11-24', 7, '2026-12-03', cfg)).toMatchObject({ autoStartDue: true, over: true });
    expect(weekInfo('2026-11-24', 7, '2026-12-02', cfg).autoStartDue).toBe(false);
  });
  it('up to 3 tries a day count; extras are saved but not counted', () => {
    const tries: Try[] = [1, 2, 3, 4].map((n) => ({ id: `t${n}`, localDate: '2026-11-24', createdAt: `2026-11-24T10:0${n}:00Z`, feel: 'good' }));
    tries.push({ id: 't5', localDate: '2026-11-25', createdAt: '2026-11-25T10:00:00Z', feel: 'awkward' });
    const { counted, extra } = countedTries(tries, cfg);
    expect(counted.map((t) => t.id)).toEqual(['t1', 't2', 't3', 't5']);
    expect(extra.map((t) => t.id)).toEqual(['t4']);
    expect(triesByFeel(tries, cfg)).toEqual({ awkward: 1, okay: 0, good: 3 });
  });
});
