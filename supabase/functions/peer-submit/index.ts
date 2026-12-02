// Public endpoint for the invitee web form (https://integratedself.app/invite/#<token>). No sign-in.
// GET  ?token=...  -> { name, items: [{ id, stem, options }] }   name: the inviter's first name only
// POST { token, answers: [{ item_id, value }] } -> { ok: true }
// Questions: app_config.peerItemsPerInvite peer items about the function the invite is for, with
// {name} replaced by the inviter's first name. Browsers may call it only from the site itself.
import { adminClient } from '../_shared/supabase.ts';
import { parseConfig } from '../../../src/engine/index.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://integratedself.app',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  Vary: 'Origin',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

type Admin = ReturnType<typeof adminClient>;

async function activeInvite(admin: Admin, token: unknown) {
  if (typeof token !== 'string' || token.length < 32) return null;
  const { data } = await admin
    .from('peer_invites')
    .select('id, user_id, function, active, expires_at')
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
    const [userRes, cfgRes] = await Promise.all([
      admin.from('users').select('name').eq('id', invite.user_id).single(),
      admin.from('app_config').select('values').eq('id', 1).maybeSingle(),
    ]);
    const cfg = parseConfig(cfgRes.data?.values);
    let q = admin.from('items').select('id, stem, options').eq('kind', 'peer').eq('active', true);
    if (invite.function) q = q.eq('function', invite.function);
    const { data: items, error } = await q.order('created_at').limit(cfg.peerItemsPerInvite);
    if (error || userRes.error) return json({ error: 'load_failed' }, 500);
    const name = (userRes.data.name ?? '').trim().split(/\s+/)[0] ?? '';
    return json({
      name,
      secondsPerQuestion: cfg.peerSecondsPerQuestion,
      items: (items ?? []).map((i) => ({ id: i.id, stem: i.stem.replaceAll('{name}', name), options: i.options })),
    });
  }

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const body = await req.json().catch(() => ({}));
  const invite = await activeInvite(admin, body.token);
  if (!invite) return json({ error: 'invite_invalid' }, 404);

  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.length === 0 || answers.length > 100) return json({ error: 'no_answers' }, 400);

  const ids = [...new Set(answers.map((a: { item_id?: unknown }) => a.item_id))];
  const { data: items } = await admin
    .from('items').select('id, function').in('id', ids as string[]).eq('kind', 'peer').eq('active', true);
  // Only this invite's questions; "I have not seen this" is never sent.
  const valid = new Set((items ?? []).filter((i) => !invite.function || i.function === invite.function).map((i) => i.id));

  const respondent_id = crypto.randomUUID();
  const rows = [];
  for (const a of answers) {
    const v = Number(a?.value);
    if (!valid.has(a?.item_id) || !Number.isFinite(v) || v < 0 || v > 4) {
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
