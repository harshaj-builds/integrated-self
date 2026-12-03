// Hidden "Send feedback" (docs/spec.md "Settings"): a long press on the version line in Settings opens a
// mail draft to support. The draft holds only the app version, build number, device model and iOS version,
// read at runtime; no user id, name, email, type or anything the person wrote.
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Linking } from 'react-native';

export const SUPPORT_EMAIL = 'support@integratedself.app';

export const FEEDBACK_COPY = {
  version: (v: string, build: string) => `Version ${v} (${build})`,
  versionHint: 'Double-tap and hold to send feedback',
  subject: 'Integrated Self feedback',
  body: (v: string, build: string, model: string, os: string) => `\n\n\nApp version: ${v}\nBuild: ${build}\nDevice: ${model}\niOS: ${os}`,
  noMailTitle: "Can't open Mail",
  noMail: `No mail app is set up. You can write to ${SUPPORT_EMAIL}.`,
  ok: 'OK',
};

export function appVersion() {
  return { version: Application.nativeApplicationVersion ?? '?', build: Application.nativeBuildVersion ?? '?' };
}

export function feedbackUrl(): string {
  const { version, build } = appVersion();
  const model = Device.modelName ?? 'Unknown';
  const os = Device.osVersion ?? 'Unknown';
  const q = `subject=${encodeURIComponent(FEEDBACK_COPY.subject)}&body=${encodeURIComponent(FEEDBACK_COPY.body(version, build, model, os))}`;
  return `mailto:${SUPPORT_EMAIL}?${q}`;
}

/** Opens the mail draft. Returns false when no mail app can take it. */
export async function openFeedbackDraft(): Promise<boolean> {
  try {
    await Linking.openURL(feedbackUrl());
    return true;
  } catch {
    return false;
  }
}
