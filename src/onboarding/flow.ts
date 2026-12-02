import type { Href } from 'expo-router';
import { supabase } from '@/db/client';
import { ensureUserRow } from '@/auth/profile';
import { clearLocal, readLocal, setWelcomeBack } from './store';
import { track } from '@/telemetry/analytics';

/** Where a signed-out person resumes, from what is saved on the device. */
export function resumeRouteSignedOut(): Href {
  const local = readLocal();
  if (!local?.type) return '/welcome';
  if (local.baseline?.completedAt) return '/wheel-reveal';
  if (local.baseline) return '/baseline';
  return '/type-picker';
}

/**
 * Runs after every sign-in (docs/spec.md "Onboarding before an account exists"):
 *  - account already has a wheel: keep it, discard local answers, flag "Welcome back"
 *  - local baseline finished: upload type + answers once (idempotency keys), score on
 *    the server, then clear local data
 *  - otherwise: continue onboarding where it stopped
 * Returns the route to go to next. Throws if the upload fails (local data is kept).
 */
export async function afterSignIn(typedName?: string | null): Promise<Href> {
  await ensureUserRow(typedName);
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user!.id;

  const [{ data: profile, error: pErr }, { count, error: rErr }] = await Promise.all([
    supabase.from('users').select('type, onboarding_completed_at').eq('id', uid).single(),
    supabase.from('readings').select('id', { count: 'exact', head: true }).eq('user_id', uid),
  ]);
  if (pErr) throw pErr;
  if (rErr) throw rErr;

  const local = readLocal();

  if ((count ?? 0) > 0) {
    if (local) {
      clearLocal();
      setWelcomeBack();
    }
    return profile.onboarding_completed_at ? '/today' : '/reminders';
  }

  if (local?.type && local.baseline?.completedAt) {
    const b = local.baseline;
    const { error: uErr } = await supabase
      .from('users')
      .update({ type: local.type, type_source: local.typeSource, type_set_at: local.createdAt })
      .eq('id', uid);
    if (uErr) throw uErr;

    const rows = Object.entries(b.answers).map(([item_id, a]) => ({
      user_id: uid, item_id, value: a.value, session_id: b.sessionId, source: 'baseline' as const,
      idempotency_key: a.key, created_at: a.at,
    }));
    const { error: insErr } = await supabase
      .from('responses')
      .upsert(rows, { onConflict: 'user_id,idempotency_key', ignoreDuplicates: true });
    if (insErr) throw insErr;

    const { data, error } = await supabase.functions.invoke<{ status: string }>('score-session', {
      body: { session_id: b.sessionId, kind: 'baseline' },
    });
    if (error) throw error;
    if (data?.status !== 'scored' && data?.status !== 'already_scored') throw new Error('Scoring failed');
    clearLocal();
    track('onboarding_step_completed', { step: 'account' });
    return '/reminders';
  }

  if (profile.type && !local?.type) return '/type-picker';
  return resumeRouteSignedOut() === '/welcome' ? '/type-picker' : resumeRouteSignedOut();
}
