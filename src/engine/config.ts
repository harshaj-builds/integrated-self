/**
 * Every number from docs/spec.md. The server copy (table public.app_config) is the
 * source of truth; FALLBACK_CONFIG is used only when the server cannot be reached
 * and nothing is cached. Keep FALLBACK_CONFIG identical to the seed plus later
 * `values || '{...}'` updates in supabase/migrations (a test enforces this).
 */

export type EngineConfig = {
  // Scores and stages
  maxScore: number; // S = min(5, T + N)
  itemValues: number[]; // answer scale: one value per stage, Unaware..Integrated
  // Test and baseline
  itemsPerTest: number;
  minAnsweredPerTest: number;
  itemBankSizePerFunction: number;
  baselineItems: number;
  baselineItemsPerFunction: number;
  partialTestExpiryDays: number;
  // Check-in nudges
  nudgePerPick: number;
  weeklyNudgeCap: number;
  totalNudgeCap: number;
  // Stage rule
  clearMargin: number;
  daysBetweenAgreeingReadings: number;
  // Focus
  phase1TargetStage: number;
  phase2TargetStage: number;
  integratedTargetStage: number;
  minDaysOnFocus: number;
  // Week flow and experiments
  experimentLengthDays: number;
  countedTriesPerDay: number;
  experimentRepeatWeeks: number;
  autoStartAfterDays: number;
  // Function detail
  suggestedRetestGapDays: number;
  /** Practice tab: experiments shown under "Up next" and "Unlocks at". */
  practiceUpNextCount: number;
  practiceUnlocksCount: number;
  staleTestWarningDays: number;
  // Wheel
  wheelBaseRadius: number;
  wheelUnitsPerPoint: number;
  wheelNotMeasuredRadius: number;
  wheelCompareDays: number;
  headlineStageWindowDays: number;
  headlineRiseThreshold: number;
  // Progress
  catchStressLastN: number;
  catchStressMinAnswered: number;
  scoreChartWeeks: number;
  scoreChartMinReadings: number;
  resetsHelpWindowDays: number;
  resetsHelpMinAnswered: number;
  onPurposeWindowDays: number;
  onPurposeMinTries: number;
  outsideViewMinPeople: number;
  // Quick finder
  typeSuggestionConsecutiveTests: number;
  finderQuestions: number;
  finderCloseMatchRatio: number;
  // Onboarding and notifications
  localOnboardingRetentionDays: number;
  maxNotificationsPerDay: number;
  reminderBodyMaxChars: number;
  // Stress reset
  resetBreathRounds: number;
  resetBreathInSeconds: number;
  resetBreathOutSeconds: number;
  resetGroundSeconds: number;
  resetFollowupMinutes: number;
  // Today copy
  greetingAfternoonHour: number;
  greetingEveningHour: number;
  checkinQuestionsPerWeek: number;
  checkinMinutes: number;
  testMinutes: number;
  /** Test result: a change smaller than this reads "About the same as last time". */
  resultSameThreshold: number;
  /** A retest repeats at most this many items from the last test. */
  testMaxRepeats: number;
  /** Check-in questions are not repeated within this many weeks. */
  checkinRepeatWeeks: number;
  /** Reflect: AI reads per person per local day. */
  aiReadsPerDay: number;
  /** Automatic retries of a pending read before it waits for "Try again". */
  maxAutoReadRetries: number;
  /** Outside view: questions per invite, and seconds per question for "About N sec left". */
  peerItemsPerInvite: number;
  peerSecondsPerQuestion: number;
  /** Invite links are this plus the token (after #, so it never reaches server logs). */
  inviteLinkBase: string;
};

export const FALLBACK_CONFIG: EngineConfig = {
  maxScore: 5,
  itemValues: [0.5, 1.5, 2.5, 3.5, 4.5],
  itemsPerTest: 12,
  minAnsweredPerTest: 10,
  itemBankSizePerFunction: 24,
  baselineItems: 12,
  baselineItemsPerFunction: 3,
  partialTestExpiryDays: 7,
  nudgePerPick: 0.03,
  weeklyNudgeCap: 0.06,
  totalNudgeCap: 0.5,
  clearMargin: 0.1,
  daysBetweenAgreeingReadings: 7,
  phase1TargetStage: 3,
  phase2TargetStage: 2,
  integratedTargetStage: 4,
  minDaysOnFocus: 14,
  experimentLengthDays: 7,
  countedTriesPerDay: 3,
  experimentRepeatWeeks: 8,
  autoStartAfterDays: 3,
  suggestedRetestGapDays: 21,
  practiceUpNextCount: 2,
  practiceUnlocksCount: 2,
  staleTestWarningDays: 60,
  wheelBaseRadius: 10,
  wheelUnitsPerPoint: 24,
  wheelNotMeasuredRadius: 30,
  wheelCompareDays: 30,
  headlineStageWindowDays: 14,
  headlineRiseThreshold: 0.2,
  catchStressLastN: 5,
  catchStressMinAnswered: 3,
  scoreChartWeeks: 8,
  scoreChartMinReadings: 2,
  resetsHelpWindowDays: 30,
  resetsHelpMinAnswered: 3,
  onPurposeWindowDays: 30,
  onPurposeMinTries: 2,
  outsideViewMinPeople: 2,
  typeSuggestionConsecutiveTests: 2,
  finderQuestions: 16,
  finderCloseMatchRatio: 0.1,
  localOnboardingRetentionDays: 30,
  maxNotificationsPerDay: 2,
  reminderBodyMaxChars: 110,
  resetBreathRounds: 3,
  resetBreathInSeconds: 4,
  resetBreathOutSeconds: 6,
  resetGroundSeconds: 30,
  resetFollowupMinutes: 60,
  greetingAfternoonHour: 12,
  greetingEveningHour: 18,
  checkinQuestionsPerWeek: 3,
  checkinMinutes: 2,
  testMinutes: 3,
  resultSameThreshold: 0.05,
  testMaxRepeats: 4,
  checkinRepeatWeeks: 8,
  aiReadsPerDay: 5,
  maxAutoReadRetries: 3,
  peerItemsPerInvite: 6,
  peerSecondsPerQuestion: 15,
  inviteLinkBase: 'https://integratedself.app/invite/#',
};

/** Merges server values over the fallback, ignoring unknown keys and wrong types. */
export function parseConfig(raw: unknown): EngineConfig {
  const out: EngineConfig = { ...FALLBACK_CONFIG, itemValues: [...FALLBACK_CONFIG.itemValues] };
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const key of Object.keys(FALLBACK_CONFIG) as (keyof EngineConfig)[]) {
    const v = src[key];
    if (key === 'itemValues') {
      if (Array.isArray(v) && v.length === 5 && v.every((x) => typeof x === 'number' && Number.isFinite(x))) {
        out.itemValues = v as number[];
      }
    } else if (typeof FALLBACK_CONFIG[key] === 'string') {
      if (typeof v === 'string' && v.length > 0) (out as Record<string, unknown>)[key] = v;
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      (out as Record<string, unknown>)[key] = v;
    }
  }
  return out;
}

/** Minimal shape of a Supabase client, so the engine has no dependency on it. */
type ConfigSource = {
  from: (table: 'app_config') => {
    select: (cols: string) => { eq: (col: string, v: number) => { maybeSingle: () => PromiseLike<{ data: { values: unknown } | null; error: unknown }> } };
  };
};

/**
 * Loads config from the server. On failure returns `cached` if given, else the fallback.
 * The only function in src/engine that does I/O, and only through the injected client.
 */
export async function loadConfig(client: ConfigSource, cached?: EngineConfig | null): Promise<EngineConfig> {
  try {
    const { data, error } = await client.from('app_config').select('values').eq('id', 1).maybeSingle();
    if (error || !data) return cached ?? parseConfig(null);
    return parseConfig(data.values);
  } catch {
    return cached ?? parseConfig(null);
  }
}
