import { describe, expect, it } from 'vitest';
import { crossedWeekBoundary, currentPhase, decideFocus, lowestInPhase, weekStartOf } from '../focus.ts';
import { cfg, MOCKUP_INTP, snaps } from './helpers.ts';

describe('phases and focus', () => {
  it('mockup INTP is in phase 1 with focus Fe', () => {
    expect(currentPhase('INTP', MOCKUP_INTP, cfg)).toBe(1);
    const d = decideFocus({ type: 'INTP', states: MOCKUP_INTP, current: null, today: '2026-11-30', isWeekBoundary: false, cfg });
    expect(d).toMatchObject({ phase: 1, function: 'Fe', changed: true, reason: 'first' });
  });

  it('phase 2 once the main four are Practicing; not measured is focused first', () => {
    const s = snaps({ Ti: 3.5, Ne: 2.6, Si: 2.3, Fe: 2.4, Te: 1.3, Fi: 0.7 });
    expect(currentPhase('INTP', s, cfg)).toBe(2);
    // Ni (6) and Se (7) unmeasured; tie goes to the higher position: Se.
    expect(lowestInPhase('INTP', 2, s, cfg)).toBe('Se');
  });

  it('phase 3 and phase 4 (Integrated)', () => {
    const p3 = snaps({ Ti: 3.5, Ne: 2.6, Si: 2.3, Fe: 2.4, Te: 1.3, Fi: 1.2, Ni: 1.5, Se: 1.1 });
    expect(currentPhase('INTP', p3, cfg)).toBe(3);
    expect(lowestInPhase('INTP', 3, p3, cfg)).toBe('Se');
    const all = snaps({ Ti: 4.5, Ne: 3.6, Si: 3.3, Fe: 3.4, Te: 3.3, Fi: 3.2, Ni: 3.5, Se: 3.1 });
    expect(currentPhase('INTP', all, cfg)).toBe(4);
    expect(lowestInPhase('INTP', 4, all, cfg)).toBe('Se');
  });

  it('goals are judged by stage, not S', () => {
    // Fe S 2.05 but stage still Noticing: phase 1 goal not met.
    const s = snaps({ Ti: 3.5, Ne: 2.6, Si: 2.3, Fe: 2.05 }, { Fe: 2 });
    expect(currentPhase('INTP', s, cfg)).toBe(1);
  });

  it('ties on score go to the higher position number (growth edge wins in phase 1)', () => {
    const s = snaps({ Ti: 2.0, Ne: 2.0, Si: 2.0, Fe: 2.0 }, { Ti: 2, Ne: 2, Si: 2, Fe: 2 });
    expect(lowestInPhase('INTP', 1, s, cfg)).toBe('Fe');
  });

  it('a main-four dip pulls the user back to phase 1 at the week boundary', () => {
    const s = snaps({ Ti: 3.5, Ne: 2.6, Si: 1.8, Fe: 2.4, Te: 1.3, Fi: 0.7 }, { Si: 2 });
    const d = decideFocus({
      type: 'INTP', states: s, current: { function: 'Se', phase: 2, startedOn: '2026-10-01' },
      today: '2026-11-30', isWeekBoundary: true, cfg,
    });
    expect(d).toMatchObject({ phase: 1, function: 'Si', changed: true });
  });

  it('not re-checked mid-week', () => {
    const d = decideFocus({
      type: 'INTP', states: MOCKUP_INTP, current: { function: 'Ti', phase: 1, startedOn: '2026-01-01' },
      today: '2026-11-30', isWeekBoundary: false, cfg,
    });
    expect(d).toMatchObject({ function: 'Ti', changed: false, reason: 'not_week_boundary' });
  });

  it('14-day minimum on one focus, even for a phase regression', () => {
    const base = { type: 'INTP' as const, states: MOCKUP_INTP, isWeekBoundary: true, cfg };
    const cur = { function: 'Ne' as const, phase: 1 as const, startedOn: '2026-11-20' };
    expect(decideFocus({ ...base, current: cur, today: '2026-11-30' })).toMatchObject({ function: 'Ne', reason: 'min_days' });
    expect(decideFocus({ ...base, current: cur, today: '2026-12-04' })).toMatchObject({ function: 'Fe', reason: 'changed' });
  });

  it('week boundaries follow experiment weeks, then 7-day blocks', () => {
    const weeks = [{ start: '2026-11-03', lengthDays: 7 }, { start: '2026-11-10', lengthDays: 10 }];
    expect(weekStartOf('2026-11-12', weeks, '2026-11-01', cfg)).toBe('2026-11-10');
    expect(weekStartOf('2026-11-19', weeks, '2026-11-01', cfg)).toBe('2026-11-10');
    expect(weekStartOf('2026-11-21', weeks, '2026-11-01', cfg)).toBe('2026-11-20');
    expect(weekStartOf('2026-11-02', [], '2026-11-01', cfg)).toBe('2026-11-01');
    expect(weekStartOf('2026-11-09', [], '2026-11-01', cfg)).toBe('2026-11-08');
    expect(crossedWeekBoundary('2026-11-12', '2026-11-19', weeks, '2026-11-01', cfg)).toBe(false);
    expect(crossedWeekBoundary('2026-11-19', '2026-11-20', weeks, '2026-11-01', cfg)).toBe(true);
  });
});
