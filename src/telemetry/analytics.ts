import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import PostHog from 'posthog-react-native';
import type { FunctionCode } from '@/engine';

// Usage data (PostHog). Off until the person turns on "Share anonymous usage data" in Privacy and
// data; the choice is kept on this phone. docs/spec.md "Privacy: crash reports and usage data".
// Only the events below are sent, with fixed-value properties: never free text. No autocapture,
// screen views, app lifecycle events, session replay, error tracking or feature flags.

export type AnalyticsEvents = {
  onboarding_step_completed: { step: 'welcome' | 'type' | 'finder' | 'baseline' | 'wheel' | 'account' | 'reminders' };
  experiment_started: { function: FunctionCode; stage: StageName };
  try_logged: { feel: 'awkward' | 'okay' | 'good' | 'skipped' };
  no_moment_logged: Record<string, never>;
  checkin_completed: { picks_count: number };
  test_completed: { function: FunctionCode };
  reset_completed: { caught: 'early' | 'partway' | 'after' | 'none' };
  reset_followup_answered: { answer: 'yes' | 'little' | 'no' };
  ai_read_requested: { kind: 'decision' | 'conversation' | 'surprise' };
  ai_consent_answered: { allowed: boolean };
  invite_shared: Record<string, never>;
};
export type StageName = 'Unaware' | 'Noticing' | 'Practicing' | 'Comfortable' | 'Integrated';
export const STAGE_NAMES: StageName[] = ['Unaware', 'Noticing', 'Practicing', 'Comfortable', 'Integrated'];

const extra = Constants.expoConfig?.extra ?? {};
const KEY = (extra.posthogKey as string | undefined) || '';
const HOST = (extra.posthogHost as string | undefined) || 'https://us.i.posthog.com';
const OPT_IN = 'usage-data-opt-in';

let client: PostHog | null = null;
let userId: string | null = null;

/** Whether this phone shares usage data. Off unless turned on. */
export function analyticsEnabled(): boolean {
  try {
    return Storage.getItemSync(OPT_IN) === 'on';
  } catch {
    return false;
  }
}

function getClient(): PostHog | null {
  if (!KEY || !analyticsEnabled()) return null;
  client ??= new PostHog(KEY, {
    host: HOST,
    defaultOptIn: false,
    personProfiles: 'identified_only',
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    errorTracking: { autocapture: false },
    disableGeoip: true,
    preloadFeatureFlags: false,
    sendFeatureFlagEvent: false,
    disableRemoteConfig: true,
    disableSurveys: true,
  });
  return client;
}

/** The switch in Privacy and data. On: start sending. Off: stop, and forget this phone's analytics id. */
export async function setAnalyticsEnabled(on: boolean) {
  if (on) {
    Storage.setItemSync(OPT_IN, 'on');
    const c = getClient();
    if (!c) return;
    await c.optIn();
    if (userId) c.identify(userId);
  } else {
    Storage.setItemSync(OPT_IN, 'off');
    if (client) {
      client.reset();
      await client.optOut();
    }
  }
}

/** The internal user id is the only identity sent (no name, email or other person properties). */
export function setAnalyticsUser(id: string | null) {
  const c = getClient();
  if (id === userId) return;
  userId = id;
  if (!c) return;
  if (id) c.identify(id);
  else c.reset();
}

export function track<E extends keyof AnalyticsEvents>(event: E, properties: AnalyticsEvents[E]) {
  try {
    getClient()?.capture(event, properties);
  } catch {
    /* analytics never breaks the app */
  }
}
