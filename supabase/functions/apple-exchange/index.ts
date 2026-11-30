// POST { code } with the user's access token. Stores Apple's refresh token server-side.
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';
import { exchangeCode } from '../_shared/apple.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { code } = await req.json().catch(() => ({}));
  if (typeof code !== 'string' || code.length < 10) return json({ error: 'missing_code' }, 400);

  try {
    const refreshToken = await exchangeCode(code);
    const { error } = await admin
      .from('apple_tokens')
      .upsert({ user_id: user.id, refresh_token: refreshToken }, { onConflict: 'user_id' });
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    console.error('apple-exchange', (e as Error).message);
    return json({ error: 'exchange_failed' }, 502);
  }
});
