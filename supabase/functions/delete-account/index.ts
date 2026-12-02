// POST { confirm: "DELETE" } with the user's access token.
// Revokes Apple token, deletes every row for the user, then deletes the auth user.
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';
import { revokeToken } from '../_shared/apple.ts';

// Children before parents. peer_responses go with their invites.
const USER_TABLES = [
  'tries', 'no_moment_events', 'responses', 'readings', 'function_state', 'focus',
  'assignments', 'resets', 'moments', 'checkins', 'ai_reads', 'type_changes',
] as const;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== 'DELETE') return json({ error: 'confirmation_required' }, 400);

  const uid = user.id;
  try {
    // 1. Revoke Apple token (if the user ever signed in with Apple).
    const { data: tok } = await admin.from('apple_tokens').select('refresh_token').eq('user_id', uid).maybeSingle();
    if (tok?.refresh_token) await revokeToken(tok.refresh_token);

    // 2. Delete every row for the user.
    const { data: invites } = await admin.from('peer_invites').select('id').eq('user_id', uid);
    const inviteIds = (invites ?? []).map((i) => i.id);
    if (inviteIds.length) {
      const { error } = await admin.from('peer_responses').delete().in('invite_id', inviteIds);
      if (error) throw error;
    }
    for (const t of [...USER_TABLES, 'peer_invites'] as const) {
      const { error } = await admin.from(t).delete().eq('user_id', uid);
      if (error) throw error;
    }
    const { error: userErr } = await admin.from('users').delete().eq('id', uid);
    if (userErr) throw userErr;
    const { error: tokErr } = await admin.from('apple_tokens').delete().eq('user_id', uid);
    if (tokErr) throw tokErr;

    // Exported files.
    const { data: files } = await admin.storage.from('exports').list(uid);
    if (files?.length) await admin.storage.from('exports').remove(files.map((f) => `${uid}/${f.name}`));

    // 3. Delete the auth user.
    const { error: authErr } = await admin.auth.admin.deleteUser(uid);
    if (authErr) throw authErr;

    return json({ ok: true });
  } catch (e) {
    console.error('delete-account', (e as Error).message);
    return json({ error: 'delete_failed' }, 500);
  }
});
