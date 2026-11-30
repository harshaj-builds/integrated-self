export const FUNCTIONS = ['Ti', 'Te', 'Fi', 'Fe', 'Ni', 'Ne', 'Si', 'Se'] as const;
export type FunctionCode = (typeof FUNCTIONS)[number];

export type Stage = 1 | 2 | 3 | 4 | 5;
export const STAGE_NAMES: Record<Stage, string> = {
  1: 'Unaware',
  2: 'Noticing',
  3: 'Practicing',
  4: 'Comfortable',
  5: 'Integrated',
};

/** Local calendar date in the user's timezone, "YYYY-MM-DD". */
export type LocalDate = string;

export type ReadingSource = 'baseline' | 'test' | 'checkin';

export type Reading = {
  function: FunctionCode;
  source: ReadingSource;
  /** S at the time of the reading. */
  score: number;
  standardError?: number | null;
  /** Local date of the reading (user timezone at time of write). */
  date: LocalDate;
  /** Used only to order readings on the same date. */
  createdAt?: string;
};

/** Stage-rule state for one function (mirrors function_state columns). */
export type StageState = {
  measured: boolean;
  stage: Stage | null;
  pendingStage: Stage | null;
  pendingDate: LocalDate | null;
  pendingCount: number;
};

export type FunctionSnapshot = {
  measured: boolean;
  stage: Stage | null;
  /** S, or null when not measured. */
  score: number | null;
};

export type Snapshots = Record<FunctionCode, FunctionSnapshot>;

export const round3 = (x: number) => Math.round(x * 1000) / 1000;
