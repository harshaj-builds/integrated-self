// POST with the user's access token. Returns { url, expires_at } for a JSON export (24 h link).
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';

const USER_TABLES = [
  'function_state', 'readings', 'responses', 'focus', 'assignments', 'tries',
  'no_moment_events', 'resets', 'moments', 'checkins', 'ai_reads', 'type_changes', 'peer_invites',
] as const;
const EXPIRES_IN = 60 * 60 * 24;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const uid = user.id;

  try {
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), user_id: uid };
    const { data: profile, error: pErr } = await admin.from('users').select('*').eq('id', uid).maybeSingle();
    if (pErr) throw pErr;
    out.users = profile ? [profile] : [];

    for (const t of USER_TABLES) {
      const { data, error } = await admin.from(t).select('*').eq('user_id', uid).order('created_at');
      if (error) throw error;
      out[t] = t === 'peer_invites' ? (data ?? []).map(({ token: _t, ...rest }) => rest) : data;
    }

    // Peer answers about the user, as combined values only (2+ people), never per person.
    const inviteIds = ((out.peer_invites as { id: string }[]) ?? []).map((i) => i.id);
    if (inviteIds.length) {
      const { data, error } = await admin
        .from('peer_responses').select('item_id, value, respondent_id').in('invite_id', inviteIds);
      if (error) throw error;
      const byItem = new Map<string, { sum: number; people: Set<string> }>();
      for (const r of data ?? []) {
        const e = byItem.get(r.item_id) ?? { sum: 0, people: new Set<string>() };
        e.sum += Number(r.value);
        e.people.add(r.respondent_id);
        byItem.set(r.item_id, e);
      }
      out.peer_outside_view = [...byItem.entries()]
        .filter(([, e]) => e.people.size >= 2)
        .map(([item_id, e]) => ({ item_id, mean_value: e.sum / e.people.size, respondents: e.people.size }));
    } else {
      out.peer_outside_view = [];
    }

    const path = `${uid}/integrated-self-export-${Date.now()}.json`;
    const { error: upErr } = await admin.storage.from('exports').upload(
      path, new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }),
      { contentType: 'application/json', upsert: false },
    );
    if (upErr) throw upErr;

    const { data: signed, error: sErr } = await admin.storage.from('exports').createSignedUrl(path, EXPIRES_IN, {
      download: 'integrated-self-export.json',
    });
    if (sErr) throw sErr;

    return json({ url: signed.signedUrl, expires_at: new Date(Date.now() + EXPIRES_IN * 1000).toISOString() });
  } catch (e) {
    console.error('export-data', (e as Error).message);
    return json({ error: 'export_failed' }, 500);
  }
});
