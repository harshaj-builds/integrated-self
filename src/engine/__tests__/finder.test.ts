import { describe, expect, it } from 'vitest';
import { finderResult, isBalancedFinderSet, scoreFinder, truncateAtWord } from '../finder.ts';
import type { FunctionCode } from '../types.ts';
import { cfg } from './helpers.ts';

describe('type finder', () => {
  it('scores main four picks x 4/3/2/1', () => {
    // INTP main four Ti Ne Si Fe: 4*4 + 3*3 + 2*2 + 1*1 = 30
    const picks: FunctionCode[] = ['Ti', 'Ti', 'Ti', 'Ti', 'Ne', 'Ne', 'Ne', 'Si', 'Si', 'Fe'];
    const intp = scoreFinder(picks).find((s) => s.type === 'INTP')!;
    expect(intp.total).toBe(30);
    expect(scoreFinder(picks)[0]!.type).toBe('INTP');
  });

  it('runner-up within 10% shows both; otherwise a clear winner', () => {
    // INTP 6*4 + 2*3 + 1*2 + 1*1 = 33; ENTP 2*4 + 6*3 + 1*2 + 1*1 = 29 (more than 10% below).
    const clear = finderResult(['Ti', 'Ti', 'Ti', 'Ti', 'Ti', 'Ti', 'Ne', 'Ne', 'Si', 'Fe'], cfg);
    expect(clear.kind).toBe('clear');
    if (clear.kind === 'clear') expect(clear.winner).toEqual({ type: 'INTP', total: 33 });
    // INTP 30 vs ENTP 28: within 10%.
    expect(finderResult(['Ti', 'Ti', 'Ti', 'Ti', 'Ne', 'Ne', 'Ne', 'Si', 'Si', 'Fe'], cfg).kind).toBe('close');
    // Ti and Ne equally strong: INTP (Ti Ne ..) and ENTP (Ne Ti ..) tie closely.
    const close = finderResult(['Ti', 'Ti', 'Ti', 'Ne', 'Ne', 'Ne', 'Si', 'Fe'], cfg);
    expect(close.kind).toBe('close');
    if (close.kind === 'close') expect(close.options.map((o) => o.type).sort()).toEqual(['ENTP', 'INTP']);
  });

  it('balance rule: 16 questions, every function in exactly 4 options', () => {
    const pairs: [FunctionCode, FunctionCode][] = [
      ['Ti', 'Fe'], ['Ti', 'Fe'], ['Ne', 'Si'], ['Ne', 'Si'], ['Te', 'Fi'], ['Te', 'Fi'], ['Ni', 'Se'], ['Ni', 'Se'],
      ['Ti', 'Ne'], ['Ti', 'Si'], ['Fe', 'Ne'], ['Fe', 'Si'], ['Te', 'Ni'], ['Te', 'Se'], ['Fi', 'Ni'], ['Fi', 'Se'],
    ];
    const qs = pairs.map(([a, b]) => ({ options: [{ function: a }, { function: b }] }));
    expect(isBalancedFinderSet(qs, cfg)).toBe(true);
    expect(isBalancedFinderSet(qs.slice(1), cfg)).toBe(false);
  });

  it('reminder body: cut at the last full word with "..." over 110 characters', () => {
    expect(truncateAtWord('Short text', 110)).toBe('Short text');
    const long = 'Notice when someone in a group goes quiet, and ask them one open question before the conversation moves on to the next topic';
    const out = truncateAtWord(long, 110);
    expect(out.length).toBeLessThanOrEqual(110);
    expect(out.endsWith('...')).toBe(true);
    expect(long.startsWith(out.slice(0, -3))).toBe(true);
    expect(out.slice(0, -3)).not.toMatch(/\s$/);
  });
});
