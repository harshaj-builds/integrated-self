import type { EngineConfig } from './config.ts';
import { addDays, daysBetween, monthOf, previousMonth } from './dates.ts';
import { sortReadings } from './stage.ts';
import type { FunctionCode, LocalDate, Reading } from './types.ts';

// docs/spec.md "Progress metrics". Every card returns null below its threshold:
// hidden, never shown as zero.

export type ResetRow = {
  startedOn: LocalDate;
  startedAt: string;
  caught: 'early' | 'partway' | 'after' | null;
  followup: 'yes' | 'little' | 'no' | null;
};

const within = (d: LocalDate, today: LocalDate, days: number) => {
  const ago = daysBetween(d, today);
  return ago >= 0 && ago < days;
};

/**
 * "You catch stress sooner": resets answered Early among the last 5 answered.
 * Show when at least 3 answered. Comparison: the last 5 answered resets started in
 * the previous calendar month, shown only if that month also has 3 or more.
 */
export function catchStressSooner(resets: ResetRow[], today: LocalDate, cfg: EngineConfig) {
  const answered = resets
    .filter((r) => r.caught !== null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  if (answered.length < cfg.catchStressMinAnswered) return null;
  const last = answered.slice(0, cfg.catchStressLastN);
  const prevMonth = previousMonth(today);
  const prev = answered.filter((r) => monthOf(r.startedOn) === prevMonth);
  const prevLast = prev.slice(0, cfg.catchStressLastN);
  return {
    early: last.filter((r) => r.caught === 'early').length,
    total: last.length,
    comparison:
      prev.length >= cfg.catchStressMinAnswered
        ? { month: prevMonth, early: prevLast.filter((r) => r.caught === 'early').length, total: prevLast.length }
        : null,
  };
}

/**
 * "<Function> score chart": daily S for the focus function over 8 weeks, test
 * readings (tests and the baseline) as diamond markers. Show when 2+ readings in the window.
 */
export function scoreChart(fn: FunctionCode, readings: Reading[], today: LocalDate, cfg: EngineConfig) {
  const start = addDays(today, -(cfg.scoreChartWeeks * 7 - 1));
  const mine = sortReadings(readings.filter((r) => r.function === fn));
  const inWindow = mine.filter((r) => r.date >= start && r.date <= today);
  if (inWindow.length < cfg.scoreChartMinReadings) return null;

  const days: { date: LocalDate; score: number }[] = [];
  let i = 0;
  let current: number | null = null;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    while (i < mine.length && mine[i]!.date <= d) current = mine[i++]!.score;
    if (current !== null) days.push({ date: d, score: current });
  }
  const markers = inWindow
    .filter((r) => r.source === 'test' || r.source === 'baseline')
    .map((r) => ({ date: r.date, score: r.score }));
  return { function: fn, start, days, markers };
}

/** "Your resets help": Yes or A little / answered follow-ups, last 30 days. Show at 3+. */
export function resetsHelp(resets: ResetRow[], today: LocalDate, cfg: EngineConfig) {
  const answered = resets.filter((r) => r.followup !== null && within(r.startedOn, today, cfg.resetsHelpWindowDays));
  if (answered.length < cfg.resetsHelpMinAnswered) return null;
  return { helped: answered.filter((r) => r.followup === 'yes' || r.followup === 'little').length, answered: answered.length };
}

/** feel is null when the person skipped the feel question: counted as a try, not as okay or good. */
export type TryWithFunction = { localDate: LocalDate; feel: 'awkward' | 'okay' | 'good' | null; experimentFunction: FunctionCode };

/** "You use <Function> on purpose": all tries on the focus function's experiments, 30 days. Show at 2+. */
export function useOnPurpose(tries: TryWithFunction[], focus: FunctionCode, today: LocalDate, cfg: EngineConfig) {
  const mine = tries.filter((t) => t.experimentFunction === focus && within(t.localDate, today, cfg.onPurposeWindowDays));
  if (mine.length < cfg.onPurposeMinTries) return null;
  return { function: focus, tries: mine.length, okayOrGood: mine.filter((t) => t.feel === 'okay' || t.feel === 'good').length };
}

export type PeerAnswer = { itemId: string; value: number; respondentId: string };

/** "Outside view": mean peer answer per item, combined only, when 2+ people responded. */
export function outsideView(answers: PeerAnswer[], cfg: EngineConfig) {
  const people = new Set(answers.map((a) => a.respondentId));
  if (people.size < cfg.outsideViewMinPeople) return null;
  const byItem = new Map<string, { sum: number; n: number; people: Set<string> }>();
  for (const a of answers) {
    const e = byItem.get(a.itemId) ?? { sum: 0, n: 0, people: new Set<string>() };
    e.sum += a.value;
    e.n += 1;
    e.people.add(a.respondentId);
    byItem.set(a.itemId, e);
  }
  const items = [...byItem.entries()]
    .filter(([, e]) => e.people.size >= cfg.outsideViewMinPeople)
    .map(([itemId, e]) => ({ itemId, mean: Math.round((e.sum / e.n) * 1000) / 1000, people: e.people.size }));
  return items.length ? { people: people.size, items } : null;
}
