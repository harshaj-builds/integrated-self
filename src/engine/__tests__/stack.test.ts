import { describe, expect, it } from 'vitest';
import { mainFour, outsideFour, positionOf, roleOf, STACKS, TYPES, typeWithTop } from '../stack.ts';
import { FUNCTIONS } from '../types.ts';

describe('stack lookup', () => {
  it('has all 16 types, each a permutation of the eight functions', () => {
    expect(TYPES).toHaveLength(16);
    for (const t of TYPES) expect([...STACKS[t]].sort()).toEqual([...FUNCTIONS].sort());
  });

  it('positions 5 to 8 repeat 1 to 4 with the attitude flipped', () => {
    const flip = (f: string) => f[0] + (f[1] === 'i' ? 'e' : 'i');
    for (const t of TYPES) for (let i = 0; i < 4; i++) expect(STACKS[t][i + 4]).toBe(flip(STACKS[t][i]!));
  });

  it('INTP roles match the Wheel mockup', () => {
    expect(mainFour('INTP')).toEqual(['Ti', 'Ne', 'Si', 'Fe']);
    expect(outsideFour('INTP')).toEqual(['Te', 'Ni', 'Se', 'Fi']);
    expect(roleOf('INTP', 'Fe').name).toBe('Growth edge');
    expect(roleOf('INTP', 'Ni').name).toBe('Inner critic');
    expect(roleOf('INTP', 'Fi').name).toBe('Deep reserve');
    expect(positionOf('INTP', 'Te')).toBe(5);
  });

  it('typeWithTop finds the type with the same main four', () => {
    expect(typeWithTop('INTP', 'Ne')).toBe('ENTP');
    expect(typeWithTop('INTP', 'Si')).toBe('ISFJ');
    expect(typeWithTop('INTP', 'Fe')).toBe('ESFJ');
    expect(typeWithTop('INTP', 'Te')).toBeNull();
  });
});
