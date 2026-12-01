import * as Crypto from 'expo-crypto';
import Storage from 'expo-sqlite/kv-store';
import { daysBetween, type FunctionCode, type PersonalityType } from '@/engine';

// docs/spec.md "Onboarding before an account exists". Everything here stays on the
// device until sign-in. Saved after every answer so the baseline resumes.

export type LocalItem = { id: string; function: FunctionCode; stem: string; options: { label: string; level?: number; function?: FunctionCode }[] };

export type LocalOnboarding = {
  v: 1;
  createdAt: string;
  type: PersonalityType | null;
  typeSource: 'picked' | 'finder';
  finder?: { items: LocalItem[]; picks: Record<string, FunctionCode>; index: number };
  baseline?: {
    sessionId: string;
    items: LocalItem[]; // shuffled once, so resume keeps the same order
    answers: Record<string, { value: number; key: string; at: string }>;
    index: number;
    completedAt?: string;
  };
  name?: string;
};

const KEY = 'onboarding-local';
const WELCOME_BACK = 'welcome-back';

export function readLocal(): LocalOnboarding | null {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as LocalOnboarding) : null;
  } catch {
    return null;
  }
}

export function writeLocal(update: (cur: LocalOnboarding) => LocalOnboarding): LocalOnboarding {
  const cur = readLocal() ?? { v: 1, createdAt: new Date().toISOString(), type: null, typeSource: 'picked' };
  const next = update(cur);
  Storage.setItemSync(KEY, JSON.stringify(next));
  return next;
}

export function clearLocal() {
  try {
    Storage.removeItemSync(KEY);
  } catch {
    /* nothing stored */
  }
}

/** Deletes local answers older than the retention window if the person never signed in. */
export function purgeExpired(retentionDays: number, today = new Date()) {
  const cur = readLocal();
  if (!cur) return;
  if (daysBetween(cur.createdAt.slice(0, 10), today.toISOString().slice(0, 10)) >= retentionDays) clearLocal();
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const newKey = () => Crypto.randomUUID();

/** One-time line on Today after signing in to an account that already had a wheel. */
export const setWelcomeBack = () => Storage.setItemSync(WELCOME_BACK, '1');
export function takeWelcomeBack(): boolean {
  try {
    const v = Storage.getItemSync(WELCOME_BACK) === '1';
    if (v) Storage.removeItemSync(WELCOME_BACK);
    return v;
  } catch {
    return false;
  }
}
