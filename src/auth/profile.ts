import { supabase } from '@/db/client';

function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Creates the users row on first sign-in. Defaults (reminder 9:00, follow-up on,
 * 7-day experiments) come from the database. Never overwrites an existing name
 * with an empty one; fills a missing name if we have one now.
 */
export async function ensureUserRow(name?: string | null): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) throw new Error('Not signed in');

  const cleanName = name?.trim() || (user.user_metadata?.full_name as string | undefined)?.trim() || null;

  const { data: existing, error: readErr } = await supabase
    .from('users').select('id, name').eq('id', user.id).maybeSingle();
  if (readErr) throw readErr;

  if (!existing) {
    const { error } = await supabase.from('users').insert({
      id: user.id,
      name: cleanName,
      timezone: deviceTimezone(),
    });
    // 23505: a parallel call created it first. That is fine.
    if (error && error.code !== '23505') throw error;
    return;
  }
  if (!existing.name && cleanName) {
    const { error } = await supabase.from('users').update({ name: cleanName }).eq('id', user.id);
    if (error) throw error;
  }
}
