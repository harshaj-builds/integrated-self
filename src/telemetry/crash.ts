import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { scrubEvent } from './scrub';

// Crash and error reports (Sentry), always on. docs/spec.md "Privacy: crash reports and usage data".
// No screenshots, view hierarchy, session replay, breadcrumbs, performance tracing or request data;
// every event goes through scrubEvent before it leaves the phone.

const dsn = (Constants.expoConfig?.extra?.sentryDsn as string | undefined) || '';

export function initCrashReporting() {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    enableAutoSessionTracking: false,
    enableCaptureFailedRequests: false,
    enableUserInteractionTracing: false,
    tracesSampleRate: 0,
    beforeSend: (event) => scrubEvent(event),
  });
}

/** Reports carry the internal user id only (never a name or email). */
export function setCrashUser(userId: string | null) {
  if (!dsn) return;
  Sentry.setUser(userId ? { id: userId } : null);
}

/** Dev builds only: sends a test error so the Sentry setup can be checked. */
export function sendTestCrash(): string | null {
  if (!dsn) return null;
  return Sentry.captureException(new Error('Test crash from Settings (dev build)'));
}

export const wrapRoot = Sentry.wrap;
