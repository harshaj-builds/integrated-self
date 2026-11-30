import type { EngineConfig } from './config.ts';
import { daysBetween } from './dates.ts';
import { round3, type FunctionCode, type LocalDate } from './types.ts';

// docs/spec.md "Test and baseline scoring".

export type TestResult =
  | { status: 'complete'; T: number; standardError: number | null; answered: number }
  | { status: 'partial'; answered: number };

function assertValues(values: number[], cfg: EngineConfig) {
  for (const v of values) {
    if (!cfg.itemValues.includes(v)) throw new Error(`Not an answer value: ${v}`);
  }
}

/** Sample standard deviation (n - 1). Null when n < 2. */
function sampleSd(values: number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance);
}

function score(values: number[]): { T: number; standardError: number | null } {
  const n = values.length;
  const T = values.reduce((a, b) => a + b, 0) / n;
  const sd = sampleSd(values);
  return { T: round3(T), standardError: sd === null ? null : round3(sd / Math.sqrt(n)) };
}

/** A function test: needs at least `minAnsweredPerTest` (10) of 12 answered. */
export function scoreTest(answeredValues: number[], cfg: EngineConfig): TestResult {
  assertValues(answeredValues, cfg);
  const answered = answeredValues.length;
  if (answered < cfg.minAnsweredPerTest) return { status: 'partial', answered };
  return { status: 'complete', answered, ...score(answeredValues) };
}

/**
 * The onboarding baseline: 3 items for each of the main four. A function gets a
 * starting T only when all 3 of its items are answered (approved decision).
 */
export function scoreBaseline(
  answersByFunction: Partial<Record<FunctionCode, number[]>>,
  cfg: EngineConfig,
): Partial<Record<FunctionCode, TestResult>> {
  const out: Partial<Record<FunctionCode, TestResult>> = {};
  for (const [fn, values] of Object.entries(answersByFunction) as [FunctionCode, number[]][]) {
    assertValues(values, cfg);
    out[fn] =
      values.length >= cfg.baselineItemsPerFunction
        ? { status: 'complete', answered: values.length, ...score(values) }
        : { status: 'partial', answered: values.length };
  }
  return out;
}

/** A partial test expires after 7 days with no reading written. */
export function isPartialExpired(startedOn: LocalDate, today: LocalDate, cfg: EngineConfig): boolean {
  return daysBetween(startedOn, today) >= cfg.partialTestExpiryDays;
}

/** "No test for 60 days or more": keep the score, flag it, suggest a retest. */
export function testStaleness(lastTestOn: LocalDate | null, today: LocalDate, cfg: EngineConfig) {
  if (!lastTestOn) return { stale: false, weeksAgo: null, retestSuggested: false, daysAgo: null };
  const daysAgo = daysBetween(lastTestOn, today);
  return {
    daysAgo,
    weeksAgo: Math.floor(daysAgo / 7),
    stale: daysAgo >= cfg.staleTestWarningDays,
    retestSuggested: daysAgo >= cfg.suggestedRetestGapDays,
  };
}
