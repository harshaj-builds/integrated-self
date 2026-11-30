import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { localDateOf } from '../dates.ts';
import { countedTries, weekInfo, type Try } from '../experiments.ts';
import { decideFocus } from '../focus.ts';
import { dedupeByKey, nudgeTotal, scoreS, type CheckinPick } from '../nudges.ts';
import { positionOf, roleOf, topOfMainFour, typeSuggestion } from '../stack.ts';
import { applyReading, NOT_MEASURED } from '../stage.ts';
import { isPartialExpired, scoreTest, testStaleness } from '../testScore.ts';
import type { StageState } from '../types.ts';
import { cfg, MOCKUP_INTP } from './helpers.ts';

// One describe per row of docs/spec.md "Edge cases".

describe('User changes type', () => {
  it('scores stay with each function; positions, roles, phase and focus are recomputed', () => {
    expect(roleOf('INTP', 'Fe').name).toBe('Growth edge');
    expect(roleOf('INTJ', 'Fe').name).toBe('Blind spot');
    expect(positionOf('INTJ', 'Ni')).toBe(1);
    const before = JSON.stringify(MOCKUP_INTP);
    const d = decideFocus({
      type: 'INTJ', states: MOCKUP_INTP, current: { function: 'Fe', phase: 1, startedOn: '2026-11-25' },
      today: '2026-11-27', isWeekBoundary: false, force: true, cfg,
    });
    // INTJ main four: Ni Te Fi Se. Ni and Se unmeasured; tie to the higher position: Se.
    expect(d).toMatchObject({ phase: 1, function: 'Se', changed: true, reason: 'forced' });
    expect(JSON.stringify(MOCKUP_INTP)).toBe(before);
  });
});

describe('Type came from the quick finder', () => {
  const base = { type: 'INTP' as const, source: 'quick_finder' as const, alreadySuggested: false, consecutive: cfg.typeSuggestionConsecutiveTests };
  it('suggests the matching type after 2 tests in a row put another function on top', () => {
    expect(topOfMainFour('INTP', { Ti: 2.5, Ne: 3.2, Si: 2.0, Fe: 1.5 })).toBe('Ne');
    expect(typeSuggestion({ ...base, topAfterEachTest: ['Ti', 'Ne', 'Ne'] })).toBe('ENTP');
  });
  it('not after one test, not when the two differ, never twice, never for a picked type', () => {
    expect(typeSuggestion({ ...base, topAfterEachTest: ['Ne'] })).toBeNull();
    expect(typeSuggestion({ ...base, topAfterEachTest: ['Ne', 'Si'] })).toBeNull();
    expect(typeSuggestion({ ...base, topAfterEachTest: ['Ne', 'Ne'], alreadySuggested: true })).toBeNull();
    expect(typeSuggestion({ ...base, source: 'picked', topAfterEachTest: ['Ne', 'Ne'] })).toBeNull();
    expect(typeSuggestion({ ...base, topAfterEachTest: ['Ti', 'Ti'] })).toBeNull();
  });
});

describe('No test for 60 days or more', () => {
  it('keeps the score, flags it and suggests a retest; scores never decay', () => {
    expect(testStaleness('2026-09-25', '2026-11-30', cfg)).toMatchObject({ stale: true, weeksAgo: 9, retestSuggested: true });
    expect(testStaleness('2026-10-05', '2026-11-30', cfg).stale).toBe(false);
    const picks: CheckinPick[] = [{ week: '2026-09-28', date: '2026-09-28', createdAt: '2026-09-28T10:00:00Z' }];
    const N = nudgeTotal(picks, { measured: true, lastTestAt: '2026-09-25T10:00:00Z' }, cfg);
    expect(scoreS(2.3, N, cfg)).toBe(2.33);
  });
});

describe('Retest within 21 days', () => {
  it('counts, but is a second agreeing reading only 7+ days after the first', () => {
    const s0: StageState = { ...NOT_MEASURED, measured: true, stage: 2 };
    const s1 = applyReading(s0, { score: 2.3, date: '2026-11-01' }, cfg).state;
    expect(s1.pendingStage).toBe(3);
    const early = applyReading(s1, { score: 2.4, date: '2026-11-05' }, cfg);
    expect(early.event.kind).toBe('waiting');
    expect(early.state.stage).toBe(2);
    expect(applyReading(early.state, { score: 2.4, date: '2026-11-08' }, cfg).state.stage).toBe(3);
  });
});

describe('Test lower than score with nudges', () => {
  it('nudges reset with the new test; the stage rule decides whether a down move becomes pending', () => {
    const picks: CheckinPick[] = ['2026-10-05', '2026-10-12', '2026-10-19'].map((w) => ({ week: w, date: w, createdAt: `${w}T10:00:00Z` }));
    const N = nudgeTotal(picks, { measured: true, lastTestAt: '2026-10-01T10:00:00Z' }, cfg);
    expect(scoreS(2.4, N, cfg)).toBe(2.49);
    const newTestAt = '2026-11-01T10:00:00Z';
    const N2 = nudgeTotal(picks, { measured: true, lastTestAt: newTestAt }, cfg);
    expect(N2).toBe(0);
    const S = scoreS(1.85, N2, cfg)!;
    const s0: StageState = { ...NOT_MEASURED, measured: true, stage: 3 };
    expect(applyReading(s0, { score: S, date: '2026-11-01' }, cfg).state).toMatchObject({ stage: 3, pendingStage: 2 });
    expect(applyReading(s0, { score: 1.95, date: '2026-11-01' }, cfg).state.pendingStage).toBeNull();
  });
});

describe('Skipped check-ins', () => {
  it('have no effect on scores', () => {
    const at = (w: string): CheckinPick => ({ week: w, date: w, createdAt: `${w}T10:00:00Z` });
    const opts = { measured: true, lastTestAt: '2026-10-01T00:00:00Z' };
    const withGap = nudgeTotal([at('2026-10-05'), at('2026-11-02')], opts, cfg);
    const noGap = nudgeTotal([at('2026-10-05'), at('2026-10-12')], opts, cfg);
    expect(withGap).toBe(noGap);
    expect(nudgeTotal([at('2026-10-05')], opts, cfg)).toBe(0.03);
  });
});

describe('Test abandoned midway', () => {
  it('is saved as partial with no reading, and expires after 7 days', () => {
    expect(scoreTest(Array(6).fill(2.5), cfg)).toEqual({ status: 'partial', answered: 6 });
    expect(isPartialExpired('2026-11-20', '2026-11-26', cfg)).toBe(false);
    expect(isPartialExpired('2026-11-20', '2026-11-27', cfg)).toBe(true);
  });
});

describe('Offline', () => {
  it('replayed rows with the same idempotency key count once, in any arrival order', () => {
    const t = (id: string, key: string, createdAt: string): Try & { idempotencyKey: string } =>
      ({ id, idempotencyKey: key, localDate: '2026-11-24', createdAt, feel: 'okay' });
    const arrived = [t('3', 'c', '2026-11-24T12:00:00Z'), t('1', 'a', '2026-11-24T10:00:00Z'), t('1b', 'a', '2026-11-24T10:00:00Z'), t('2', 'b', '2026-11-24T11:00:00Z')];
    const { counted } = countedTries(dedupeByKey(arrived), cfg);
    expect(counted.map((x) => x.id)).toEqual(['1', '2', '3']);
  });
});

describe('Timezone change', () => {
  it('day counts follow the device timezone at the time of each write', () => {
    const instant = '2026-11-24T23:30:00Z';
    expect(localDateOf(instant, 'America/Los_Angeles')).toBe('2026-11-24');
    expect(localDateOf(instant, 'Asia/Tokyo')).toBe('2026-11-25');
    const tries: Try[] = [
      { id: 'la1', localDate: '2026-11-24', createdAt: '2026-11-24T20:00:00Z', feel: 'good' },
      { id: 'la2', localDate: '2026-11-24', createdAt: '2026-11-24T21:00:00Z', feel: 'good' },
      { id: 'la3', localDate: '2026-11-24', createdAt: '2026-11-24T22:00:00Z', feel: 'good' },
      { id: 'tokyo', localDate: localDateOf(instant, 'Asia/Tokyo'), createdAt: instant, feel: 'good' },
    ];
    expect(countedTries(tries, cfg).counted).toHaveLength(4);
  });
  it('a week never ends early because of travel', () => {
    // Week Nov 24 to Nov 30. Flying LA -> Tokyo on the evening of Nov 29 local.
    const instant = '2026-11-30T05:00:00Z';
    expect(weekInfo('2026-11-24', 7, localDateOf(instant, 'Asia/Tokyo'), cfg).over).toBe(false);
    expect(weekInfo('2026-11-24', 7, localDateOf(instant, 'America/Los_Angeles'), cfg).over).toBe(false);
  });
});

describe('Delete account', () => {
  it('delete-account removes every user table in the migrations, including peer responses', () => {
    const dir = 'supabase/migrations';
    const sql = readdirSync(dir).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
    const userTables = [...sql.matchAll(/create table public\.(\w+) \(([\s\S]*?)\n\);/g)]
      .filter(([, , body]) => /user_id uuid|references public\.users|references auth\.users/.test(body!))
      .map(([, name]) => name!);
    const fn = readFileSync('supabase/functions/delete-account/index.ts', 'utf8');
    for (const t of [...userTables, 'peer_responses']) expect(fn, `delete-account misses ${t}`).toContain(`'${t}'`);
    // Live check (rows actually gone, auth user deleted): npm run test:rls
  });
});
