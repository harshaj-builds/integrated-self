import { FALLBACK_CONFIG } from '../config.ts';
import { rawStage } from '../stage.ts';
import { FUNCTIONS, type FunctionCode, type Snapshots, type Stage } from '../types.ts';

export const cfg = FALLBACK_CONFIG;

/** Builds snapshots from S values; omitted functions are not measured. Stage defaults to the raw band. */
export function snaps(scores: Partial<Record<FunctionCode, number>>, stages: Partial<Record<FunctionCode, Stage>> = {}): Snapshots {
  const out = {} as Snapshots;
  for (const f of FUNCTIONS) {
    const s = scores[f];
    out[f] = s === undefined
      ? { measured: false, stage: null, score: null }
      : { measured: true, stage: stages[f] ?? rawStage(s), score: s };
  }
  return out;
}

/** The INTP from the mockups. */
export const MOCKUP_INTP = snaps({ Ti: 3.5, Ne: 2.6, Si: 2.3, Fe: 1.6, Te: 1.3, Fi: 0.7 });
