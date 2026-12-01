import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FALLBACK_CONFIG, loadConfig, parseConfig } from '../config.ts';

describe('config', () => {
  it('server seed in the migration equals FALLBACK_CONFIG', () => {
    const dir = 'supabase/migrations';
    const sql = readdirSync(dir).sort().map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
    const m = sql.match(/insert into public\.app_config \(id, values\) values \(1, '(.+)'::jsonb\)/);
    expect(m).not.toBeNull();
    // Apply later `values = values || '{...}'::jsonb` updates in migration order.
    let seed = JSON.parse(m![1]!);
    for (const u of sql.matchAll(/set values = values \|\| '(.+?)'::jsonb/g)) seed = { ...seed, ...JSON.parse(u[1]!) };
    expect(seed).toEqual(FALLBACK_CONFIG);
  });

  it('matches the "Tunable parameters" table', () => {
    const c = FALLBACK_CONFIG;
    expect([c.itemsPerTest, c.minAnsweredPerTest, c.itemBankSizePerFunction, c.baselineItems]).toEqual([12, 10, 24, 12]);
    expect([c.nudgePerPick, c.weeklyNudgeCap, c.totalNudgeCap, c.clearMargin, c.daysBetweenAgreeingReadings]).toEqual([0.03, 0.06, 0.5, 0.1, 7]);
    expect([c.phase1TargetStage, c.phase2TargetStage, c.integratedTargetStage, c.minDaysOnFocus]).toEqual([3, 2, 4, 14]);
    expect([c.experimentLengthDays, c.countedTriesPerDay, c.experimentRepeatWeeks, c.suggestedRetestGapDays, c.staleTestWarningDays]).toEqual([7, 3, 8, 21, 60]);
  });

  it('server values override; bad values are ignored', () => {
    const c = parseConfig({ nudgePerPick: 0.04, weeklyNudgeCap: 'x', unknown: 1 });
    expect(c.nudgePerPick).toBe(0.04);
    expect(c.weeklyNudgeCap).toBe(0.06);
  });

  it('loadConfig falls back to the cached copy, then the fallback', async () => {
    const failing = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: new Error('offline') }) }) }) }) };
    const cached = { ...FALLBACK_CONFIG, minDaysOnFocus: 21 };
    expect((await loadConfig(failing, cached)).minDaysOnFocus).toBe(21);
    expect(await loadConfig(failing)).toEqual(FALLBACK_CONFIG);
    const ok = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { values: { minDaysOnFocus: 10 } }, error: null }) }) }) }) };
    expect((await loadConfig(ok)).minDaysOnFocus).toBe(10);
  });
});
