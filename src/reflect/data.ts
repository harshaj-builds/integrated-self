import { supabase } from '@/db/client';
import { cachedConfig } from '@/lib/config';
import { dropQueued, enqueue, flush, pending } from '@/lib/queue';
import type { FunctionCode } from '@/engine';
import { newKey } from '@/onboarding/store';
import { track } from '@/telemetry/analytics';

// docs/spec.md "Reflect copy". Moments are stored only when saved; the AI read comes from the
// reflect-read Edge Function, which sends Anthropic only the moment's text and kind.

/** docs/spec.md "Reflect copy": the daily limit line. */
export const LIMIT_LINE = "You've used today's reads. Your moment is saved; try again tomorrow.";

export type MomentKind = 'decision' | 'conversation' | 'surprise';
export type Strength = 'Strong' | 'Moderate' | 'Light';
export type Read = { title: string; functions: { code: FunctionCode; strength: Strength; line: string }[]; try_next_time: string };
export type ReadStatus = 'ok' | 'declined' | 'limit' | 'safety' | 'pending';

export type Moment = {
  id: string | null; // null until saved
  text: string;
  kind: MomentKind;
  title: string;
  read: Read | null;
  read_status: ReadStatus;
  fit_feedback: 'yes' | 'not_quite' | null;
  created_at: string;
  read_attempts?: number;
};

export const STRENGTH_ORDER: Strength[] = ['Strong', 'Moderate', 'Light'];
export const byStrength = (r: Read) =>
  [...r.functions].sort((a, b) => STRENGTH_ORDER.indexOf(a.strength) - STRENGTH_ORDER.indexOf(b.strength));

async function uid() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in');
  return id;
}

/** Title for a moment with no read: its first line, cut at a word, at most 40 characters. */
export function fallbackTitle(text: string): string {
  const line = text.trim().split('\n')[0]!.trim();
  if (line.length <= 40) return line;
  const cut = line.slice(0, 40);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 20 ? cut.lastIndexOf(' ') : 40).trim()}...`;
}

const COLS = 'id, text, kind, title, read, read_status, fit_feedback, created_at, read_attempts';

/** Pending moments still on the phone (saved while offline), newest first. */
const queued = (): Moment[] =>
  pending<Moment & { user_id: string }>('moments').map(({ user_id: _u, idempotency_key: _k, ...m }: Moment & { user_id: string; idempotency_key?: string }) => ({ ...m, read: null, read_attempts: 0 })).reverse();

export async function loadMoments(): Promise<{ moments: Moment[]; consent: boolean | null }> {
  const u = await uid();
  const [m, user] = await Promise.all([
    supabase.from('moments').select(COLS).eq('user_id', u).order('created_at', { ascending: false }),
    supabase.from('users').select('ai_consent').eq('id', u).single(),
  ]);
  if (m.error) throw m.error;
  if (user.error) throw user.error;
  const saved = (m.data ?? []) as unknown as Moment[];
  const ids = new Set(saved.map((x) => x.id));
  const moments = [...queued().filter((x) => !ids.has(x.id)), ...saved].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { moments, consent: user.data.ai_consent };
}

export async function loadMoment(id: string): Promise<Moment> {
  const local = queued().find((x) => x.id === id);
  if (local) return local;
  const { data, error } = await supabase.from('moments').select(COLS).eq('id', id).single();
  if (error) throw error;
  return data as unknown as Moment;
}

/** "Allow AI reads" (true) or "Not now" (false), with the time it was chosen. */
export async function setConsent(allow: boolean) {
  const u = await uid();
  const { error } = await supabase.from('users').update({ ai_consent: allow, ai_consent_at: new Date().toISOString() }).eq('id', u);
  if (error) throw error;
  track('ai_consent_answered', { allowed: allow });
}

export type ReadResult = { status: 'ok'; read: Read } | { status: 'limit' } | { status: 'safety' } | { status: 'no_consent' };

export async function requestRead(text: string, kind: MomentKind): Promise<ReadResult> {
  track('ai_read_requested', { kind });
  const { data, error } = await supabase.functions.invoke<ReadResult>('reflect-read', { body: { text, kind } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 403) return { status: 'no_consent' };
    throw error;
  }
  if (!data) throw new Error('No read');
  return data;
}

export function draftMoment(text: string, kind: MomentKind, result: { status: ReadStatus; read?: Read }): Moment {
  return {
    id: null, text: text.trim(), kind,
    title: result.read?.title ?? fallbackTitle(text),
    read: result.read ?? null,
    read_status: result.status,
    fit_feedback: null,
    created_at: new Date().toISOString(),
  };
}

/** Saves a moment with its read (if any) and fit answer. Returns its id. */
export async function saveMoment(m: Moment): Promise<string> {
  if (m.id) return m.id;
  const u = await uid();
  const { data, error } = await supabase
    .from('moments')
    .insert({ user_id: u, text: m.text, kind: m.kind, title: m.title, read: m.read, read_status: m.read_status, fit_feedback: m.fit_feedback, idempotency_key: newKey() } as never)
    .select('id')
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

export async function setFit(id: string, fit: 'yes' | 'not_quite') {
  const { error } = await supabase.from('moments').update({ fit_feedback: fit }).eq('id', id);
  if (error) throw error;
}

/** Deletes the moment with its read and fit answer (and drops it from the phone's queue). */
export async function deleteMoment(id: string) {
  const wasQueued = queued().some((x) => x.id === id);
  dropQueued('moments', (r) => r.id === id);
  if (wasQueued) return;
  const { error } = await supabase.from('moments').delete().eq('id', id);
  if (error) throw error;
}

// The moment being viewed before it is saved (passed from Reflect to What was in play).
let draft: Moment | null = null;
export const setDraft = (m: Moment | null) => {
  draft = m;
};
export const getDraft = () => draft;

/**
 * Saves a moment whose read could not be made (offline or a server error) as 'pending', on the
 * phone first so it is kept offline too. Returns its id. docs/spec.md "Reflect copy: pending reads".
 */
export async function savePending(text: string, kind: MomentKind): Promise<string> {
  const u = await uid();
  const m = draftMoment(text, kind, { status: 'pending' });
  const id = newKey();
  await enqueue('moments', { id, user_id: u, text: m.text, kind, title: m.title, read: null, read_status: 'pending', fit_feedback: null, created_at: m.created_at, idempotency_key: newKey() });
  return id;
}

export type RetryResult = ReadResult | { status: 'gone' };

/** Asks reflect-read for a saved pending moment's read; the server saves the result on it. */
export async function retryRead(id: string): Promise<RetryResult> {
  await flush();
  if (queued().some((x) => x.id === id)) throw new Error('network: moment not synced yet');
  const { data, error } = await supabase.functions.invoke<ReadResult>('reflect-read', { body: { moment_id: id } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 403) return { status: 'no_consent' };
    if (status === 404) return { status: 'gone' };
    throw error;
  }
  if (!data) throw new Error('No read');
  return data;
}

let retrying: Promise<void> | null = null;

/**
 * Automatic retries of pending reads (on app open and when back online). Only when AI reads are
 * allowed; each moment at most maxAutoReadRetries times; stops for the day at the daily limit.
 * Deleted moments are never sent: the server reads the text by id.
 */
export function retryPendingReads(): Promise<void> {
  retrying ??= (async () => {
    try {
      await flush();
      const u = await uid();
      const { data: user } = await supabase.from('users').select('ai_consent').eq('id', u).single();
      if (user?.ai_consent !== true) return;
      const { data } = await supabase
        .from('moments').select('id').eq('user_id', u).eq('read_status', 'pending')
        .lt('read_attempts', cachedConfig().maxAutoReadRetries).order('created_at');
      for (const { id } of data ?? []) {
        const r = await retryRead(id);
        if (r.status === 'limit' || r.status === 'no_consent') return;
      }
    } catch {
      // Offline or a failed read: the moment stays pending for the next try.
    } finally {
      retrying = null;
    }
  })();
  return retrying;
}
