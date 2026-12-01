import { describe, expect, it } from 'vitest';
import { breathAt, breathStepSeconds, canAddNotification, dayPart, pathProgress } from '../today.ts';
import { countedTries, triesByFeel } from '../experiments.ts';
import { cfg, MOCKUP_INTP, snaps } from './helpers.ts';

describe('today', () => {
  it('greets by local hour (12 and 18 are the edges)', () => {
    expect(dayPart(0, cfg)).toBe('morning');
    expect(dayPart(11, cfg)).toBe('morning');
    expect(dayPart(12, cfg)).toBe('afternoon');
    expect(dayPart(17, cfg)).toBe('afternoon');
    expect(dayPart(18, cfg)).toBe('evening');
  });

  it('path card for the mockup INTP: phase 1, 3 of 4 at Practicing or above', () => {
    expect(pathProgress('INTP', MOCKUP_INTP, cfg)).toEqual({ phase: 1, done: 3, total: 4, targetStage: 3 });
  });

  it('path card in phase 2 counts the outside four at Noticing', () => {
    const s = snaps({ Ti: 3.5, Ne: 2.5, Si: 2.5, Fe: 2.5, Te: 1.5, Ni: 0.5 });
    expect(pathProgress('INTP', s, cfg)).toMatchObject({ phase: 2, done: 1, total: 4, targetStage: 2 });
  });

  it('allows a notification only below the daily cap of 2', () => {
    expect(canAddNotification(0, cfg)).toBe(true);
    expect(canAddNotification(1, cfg)).toBe(true);
    expect(canAddNotification(2, cfg)).toBe(false);
  });

  it('breathing step: 3 rounds of in 4 / out 6 is 30 seconds', () => {
    expect(breathStepSeconds(cfg)).toBe(30);
    expect(breathAt(0, cfg)).toEqual({ round: 1, phase: 'in', count: 4, stepSecondsLeft: 30, done: false });
    expect(breathAt(4, cfg)).toEqual({ round: 1, phase: 'out', count: 6, stepSecondsLeft: 26, done: false });
    // Mockup: "Out · 6", "Round 2 of 3 · 0:...": round 2 out starts at 14s.
    expect(breathAt(14, cfg)).toMatchObject({ round: 2, phase: 'out', count: 6 });
    expect(breathAt(29, cfg)).toMatchObject({ round: 3, phase: 'out', count: 1, stepSecondsLeft: 1 });
    expect(breathAt(30, cfg).done).toBe(true);
  });

  it('a skipped try (no feel) counts toward the week but no feel', () => {
    const tries = [
      { id: 'a', localDate: '2026-11-30', createdAt: '2026-11-30T10:00:00Z', feel: 'okay' as const },
      { id: 'b', localDate: '2026-11-30', createdAt: '2026-11-30T11:00:00Z', feel: null },
    ];
    expect(countedTries(tries, cfg).counted).toHaveLength(2);
    expect(triesByFeel(tries, cfg)).toEqual({ awkward: 0, okay: 1, good: 0 });
  });
});
