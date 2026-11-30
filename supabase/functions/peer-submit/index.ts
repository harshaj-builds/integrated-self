// Public endpoint for the invitee web form. No sign-in.
// GET  ?token=...                         -> { relationship, items: [{ id, function, stem, options }] }
// POST { token, answers: [{ item_id, value }] } -> { ok: true }
import { adminClient, corsHeaders, json } from '../_shared/supabase.ts';

type Admin = ReturnType<typeof adminClient>;

async function activeInvite(admin: Admin, token: unknown) {
  if (typeof token !== 'string' || token.length < 32) return null;
  const { data } = await admin
    .from('peer_invites')
    .select('id, relationship, active, expires_at')
    .eq('token', token)
    .maybeSingle();
  if (!data || !data.active || new Date(data.expires_at).getTime() <= Date.now()) return null;
  return data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const admin = adminClient();

  if (req.method === 'GET') {
    const invite = await activeInvite(admin, new URL(req.url).searchParams.get('token'));
    if (!invite) return json({ error: 'invite_invalid' }, 404);
    const { data: items, error } = await admin
      .from('items').select('id, function, stem, options').eq('kind', 'peer').eq('active', true);
    if (error) return json({ error: 'load_failed' }, 500);
    return json({ relationship: invite.relationship, items });
  }

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const body = await req.json().catch(() => ({}));
  const invite = await activeInvite(admin, body.token);
  if (!invite) return json({ error: 'invite_invalid' }, 404);

  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.length === 0 || answers.length > 100) return json({ error: 'no_answers' }, 400);

  const ids = [...new Set(answers.map((a: { item_id?: unknown }) => a.item_id))];
  const { data: items } = await admin
    .from('items').select('id').in('id', ids as string[]).eq('kind', 'peer').eq('active', true);
  const valid = new Set((items ?? []).map((i) => i.id));

  const respondent_id = crypto.randomUUID();
  const rows = [];
  for (const a of answers) {
    const v = Number(a?.value);
    if (!valid.has(a?.item_id) || !Number.isFinite(v) || v < 0 || v > 5) {
      return json({ error: 'bad_answer' }, 400);
    }
    rows.push({ invite_id: invite.id, item_id: a.item_id, value: v, respondent_id });
  }

  const { error } = await admin.from('peer_responses').insert(rows);
  if (error) {
    console.error('peer-submit', error.message);
    return json({ error: 'save_failed' }, 500);
  }
  return json({ ok: true });
});
