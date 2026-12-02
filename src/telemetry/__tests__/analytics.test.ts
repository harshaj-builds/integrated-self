import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: (k: string) => kv.get(k) ?? null, setItemSync: (k: string, v: string) => void kv.set(k, v) },
}));
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: { posthogKey: 'phc_test', posthogHost: 'https://us.i.posthog.com' } } } }));
const calls: { method: string; args: unknown[] }[] = [];
const options: unknown[] = [];
vi.mock('posthog-react-native', () => ({
  default: class {
    constructor(_key: string, opts: unknown) { options.push(opts); }
    capture(...args: unknown[]) { calls.push({ method: 'capture', args }); }
    identify(...args: unknown[]) { calls.push({ method: 'identify', args }); }
    reset() { calls.push({ method: 'reset', args: [] }); }
    async optIn() { calls.push({ method: 'optIn', args: [] }); }
    async optOut() { calls.push({ method: 'optOut', args: [] }); }
  },
}));

const a = await import('../analytics');

describe('usage data', () => {
  beforeEach(() => { calls.length = 0; });

  it('is off by default: nothing is created or sent', () => {
    expect(a.analyticsEnabled()).toBe(false);
    a.setAnalyticsUser('u-1');
    a.track('try_logged', { feel: 'good' });
    expect(calls).toEqual([]);
    expect(options).toEqual([]);
  });

  it('starts after it is switched on, with the internal id only and no autocapture or replay', async () => {
    await a.setAnalyticsEnabled(true);
    a.track('checkin_completed', { picks_count: 3 });
    expect(calls.map((c) => c.method)).toEqual(['optIn', 'identify', 'capture']);
    expect(calls[1]!.args).toEqual(['u-1']);
    expect(calls[2]!.args).toEqual(['checkin_completed', { picks_count: 3 }]);
    expect(options[0]).toMatchObject({
      defaultOptIn: false, captureAppLifecycleEvents: false, enableSessionReplay: false,
      errorTracking: { autocapture: false }, personProfiles: 'identified_only', disableGeoip: true,
    });
  });

  it('stops and resets when switched off', async () => {
    await a.setAnalyticsEnabled(false);
    a.track('invite_shared', {});
    expect(calls.map((c) => c.method)).toEqual(['reset', 'optOut']);
    expect(a.analyticsEnabled()).toBe(false);
  });
});
