import { describe, expect, it } from 'vitest';
import { FALLBACK_CONFIG, replay } from '@/engine';
import { explainReplay, toReadings } from '../stageReplay';

const row = (fn: string, score: number, day: string, source = 'test') => ({ function: fn, source, score, created_at: `${day}T12:00:00Z` });

describe('explainReplay', () => {
  const rows = [
    row('Fe', 1.5, '2026-10-01', 'baseline'),
    row('Fe', 2.5, '2026-10-10'), // pending Practicing
    row('Fe', 2.4, '2026-10-12'), // agrees, too soon
    row('Fe', 2.3, '2026-10-20'), // 10 days after pending: moves
    row('Fe', 2.05, '2026-10-30'), // inside Practicing: none
    row('Ti', 3.0, '2026-10-01', 'baseline'),
    row('Xx', 3.0, '2026-10-01'), // unknown function: ignored
  ];
  const readings = toReadings(rows, 'UTC');
  const out = explainReplay(readings, FALLBACK_CONFIG, { Fe: 3, Ti: 2 });

  it('lists every step with the engine event', () => {
    const fe = out.find((f) => f.function === 'Fe')!;
    expect(fe.steps.map((s) => s.event.kind)).toEqual(['initial', 'pending', 'waiting', 'moved', 'none']);
    expect(fe.steps[3]!.why).toContain('moved up from Noticing to Practicing');
    expect(fe.steps[2]!.why).toContain('only 2 day(s)');
  });

  it('agrees with the engine replay and compares the stored stage', () => {
    for (const f of out) expect(f.final).toEqual(replay(f.function, readings, FALLBACK_CONFIG).state);
    expect(out.map((f) => f.function)).toEqual(['Ti', 'Fe']);
    expect(out.find((f) => f.function === 'Fe')!.stored).toBe(3);
    expect(out.find((f) => f.function === 'Ti')!.final.stage).toBe(4);
  });
});
