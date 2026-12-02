import { supabase } from '@/db/client';
import type { FunctionCode } from '@/engine';
import { newKey } from '@/onboarding/store';

// docs/spec.md "Reflect copy". Moments are stored only when saved; the AI read comes from the
// reflect-read Edge Function, which sends Anthropic only the moment's text and kind.

export type MomentKind = 'decision' | 'conversation' | 'surprise';
export type Strength = 'Strong' | 'Moderate' | 'Light';
export type Read = { title: string; functions: { code: FunctionCode; strength: Strength; line: string }[]; try_next_time: string };
export type ReadStatus = 'ok' | 'declined' | 'limit' | 'safety';

export type Moment = {
  id: string | null; // null until saved
  text: string;
  kind: MomentKind;
  title: string;
  read: Read | null;
  read_status: ReadStatus;
  fit_feedback: 'yes' | 'not_quite' | null;
  created_at: string;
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

const COLS = 'id, text, kind, title, read, read_status, fit_feedback, created_at';

export async function loadMoments(): Promise<{ moments: Moment[]; consent: boolean | null }> {
  const u = await uid();
  const [m, user] = await Promise.all([
    supabase.from('moments').select(COLS).eq('user_id', u).order('created_at', { ascending: false }),
    supabase.from('users').select('ai_consent').eq('id', u).single(),
  ]);
  if (m.error) throw m.error;
  if (user.error) throw user.error;
  return { moments: (m.data ?? []) as unknown as Moment[], consent: user.data.ai_consent };
}

export async function loadMoment(id: string): Promise<Moment> {
  const { data, error } = await supabase.from('moments').select(COLS).eq('id', id).single();
  if (error) throw error;
  return data as unknown as Moment;
}

/** "Allow AI reads" (true) or "Not now" (false), with the time it was chosen. */
export async function setConsent(allow: boolean) {
  const u = await uid();
  const { error } = await supabase.from('users').update({ ai_consent: allow, ai_consent_at: new Date().toISOString() }).eq('id', u);
  if (error) throw error;
}

export type ReadResult = { status: 'ok'; read: Read } | { status: 'limit' } | { status: 'safety' } | { status: 'no_consent' };

export async function requestRead(text: string, kind: MomentKind): Promise<ReadResult> {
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

/** Deletes the moment with its read and fit answer. */
export async function deleteMoment(id: string) {
  const { error } = await supabase.from('moments').delete().eq('id', id);
  if (error) throw error;
}

// The moment being viewed before it is saved (passed from Reflect to What was in play).
let draft: Moment | null = null;
export const setDraft = (m: Moment | null) => {
  draft = m;
};
export const getDraft = () => draft;
