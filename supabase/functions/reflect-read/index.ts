// POST { text, kind } for a new moment, or { moment_id } to retry a saved 'pending' one (the result is then saved on it).
//   { status: 'ok', read: { title, functions: [{ code, strength, line }], try_next_time } }
//   { status: 'limit' }    over the daily limit (app_config.aiReadsPerDay); nothing sent to Anthropic
//   { status: 'safety' }   self-harm, crisis or danger: no analysis is returned, ever
//   { error: 'no_consent' } (403) when the person has not allowed AI reads
// Only the moment's text and kind are sent to Anthropic (docs/spec.md "Reflect copy", consent sheet).
// The read is not stored here; the app saves it with the moment when the person taps Save.
import Anthropic from 'npm:@anthropic-ai/sdk@0';
import { adminClient, corsHeaders, getCaller, json } from '../_shared/supabase.ts';
import { FUNCTION_NAMES, FUNCTIONS, localDateOf, parseConfig } from '../../../src/engine/index.ts';

const MODEL = 'claude-sonnet-5-5';
const KINDS = ['decision', 'conversation', 'surprise'] as const;
const STRENGTHS = ['Strong', 'Moderate', 'Light'] as const;

const SYSTEM = `You help someone reflect on one moment from their life using the eight cognitive functions:
${FUNCTIONS.map((f) => `- ${f} (${FUNCTION_NAMES[f]})`).join('\n')}

Write a short, kind read of which functions were in play. It is a lens, not a verdict:
- Pick one to three functions that clearly show up in what they wrote. Mark each Strong, Moderate or Light by how much it drove the moment. Include the one that got little attention when it matters (Light).
- One line per function: a single short sentence of at most 12 words, in plain words, second person, about what they did in this moment. No jargon, no diagnosis, no judgement of character, no scores or stages.
  Example: "You broke the problem down quickly and looked for the flaw."
  Describe what happened, never what they failed to do: never write "did not", "didn't", "failed to" or "should have". For a Light function, say what was quieter this time.
  Light example: "A direct ask stayed in the background this time."
- "try_next_time": one small, concrete thing to try next time in a similar moment, at most 25 words.
  Example: 'Before offering a fix, ask "What would help most right now?" Then listen for one full minute.'
- "title": a short past-tense summary of the moment, sentence case, at most 40 characters, no period.
- Use only what they wrote; do not invent details.
- Set "safety" to true if the moment describes self-harm, suicidal thoughts, a crisis, abuse, or someone in danger. When safety is true the rest is discarded.
Never use em dashes.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['safety', 'title', 'functions', 'try_next_time'],
  properties: {
    safety: { type: 'boolean' },
    title: { type: 'string' },
    functions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['code', 'strength', 'line'],
        properties: {
          code: { type: 'string', enum: [...FUNCTIONS] },
          strength: { type: 'string', enum: [...STRENGTHS] },
          line: { type: 'string' },
        },
      },
    },
    try_next_time: { type: 'string' },
  },
};

type Read = { safety: boolean; title: string; functions: { code: string; strength: string; line: string }[]; try_next_time: string };

const clean = (s: string) => s.replace(/\s*—\s*/g, ', ').trim(); // no em dashes in UI copy

/** At most 40 characters, cut at the last whole word (the prompt asks for 40; this is the backstop). */
const fitTitle = (t: string) => (t.length <= 40 ? t : t.slice(0, 41).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, ''));

function validRead(r: Read): r is Read {
  if (typeof r?.title !== 'string' || typeof r.try_next_time !== 'string' || !Array.isArray(r.functions)) return false;
  if (r.functions.length < 1 || r.functions.length > 3) return false;
  const codes = new Set<string>();
  for (const f of r.functions) {
    if (!(FUNCTIONS as readonly string[]).includes(f.code) || !(STRENGTHS as readonly string[]).includes(f.strength) || codes.has(f.code)) return false;
    codes.add(f.code);
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = adminClient();
  const user = await getCaller(req, admin);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const body = await req.json().catch(() => ({}));
  // A saved moment waiting for its read ('pending') is retried by id, so the text comes from the
  // database: a deleted moment (or account) can never be sent.
  const momentId = typeof body.moment_id === 'string' ? body.moment_id : null;
  let text = typeof body.text === 'string' ? body.text.trim() : '';
  let kind = body.kind;
  if (momentId) {
    const { data: m, error } = await admin
      .from('moments').select('text, kind, read_status').eq('id', momentId).eq('user_id', user.id).maybeSingle();
    if (error) return json({ error: 'read_failed' }, 502);
    if (!m || m.read_status !== 'pending') return json({ error: 'not_found' }, 404);
    text = m.text;
    kind = m.kind;
  }
  if (!text || text.length > 1000 || !KINDS.includes(kind)) return json({ error: 'bad_request' }, 400);

  /** Saves the outcome on a pending moment; a new moment is saved by the app. */
  const settle = async (patch: Record<string, unknown>) => {
    if (!momentId) return;
    const { error } = await admin.from('moments').update(patch).eq('id', momentId).eq('user_id', user.id).eq('read_status', 'pending');
    if (error) throw error;
  };

  try {
    const [userRes, cfgRes] = await Promise.all([
      admin.from('users').select('ai_consent, timezone').eq('id', user.id).single(),
      admin.from('app_config').select('values').eq('id', 1).maybeSingle(),
    ]);
    if (userRes.error) throw userRes.error;
    if (userRes.data.ai_consent !== true) return json({ error: 'no_consent' }, 403);
    const cfg = parseConfig(cfgRes.data?.values);
    const today = localDateOf(new Date().toISOString(), userRes.data.timezone || 'UTC');

    const { count, error: cErr } = await admin
      .from('ai_reads').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('local_date', today);
    if (cErr) throw cErr;
    if ((count ?? 0) >= cfg.aiReadsPerDay) return json({ status: 'limit' });
    const { error: iErr } = await admin.from('ai_reads').insert({ user_id: user.id, local_date: today });
    if (iErr) throw iErr;
    if (momentId) {
      const { data: cur } = await admin.from('moments').select('read_attempts').eq('id', momentId).single();
      await admin.from('moments').update({ read_attempts: (cur?.read_attempts ?? 0) + 1 }).eq('id', momentId).eq('user_id', user.id);
    }

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
    const client = new Anthropic({ apiKey });
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Kind of moment: ${kind}\n\nWhat happened:\n${text}` }],
    } as never) as unknown as Anthropic.Beta.BetaMessage;

    // A declined request (even after the fallback) gets the safety message, never a read.
    if (response.stop_reason === 'refusal') {
      await settle({ read_status: 'safety' });
      return json({ status: 'safety' });
    }
    const block = response.content.find((b) => b.type === 'text') as { text: string } | undefined;
    const read = JSON.parse(block?.text ?? 'null') as Read;
    if (read?.safety === true) {
      await settle({ read_status: 'safety' });
      return json({ status: 'safety' });
    }
    if (!validRead(read)) throw new Error('read did not match the schema');

    const out = {
      title: fitTitle(clean(read.title).replace(/\.$/, '')),
      functions: read.functions.map((f) => ({ code: f.code, strength: f.strength, line: clean(f.line) })),
      try_next_time: clean(read.try_next_time),
    };
    await settle({ read_status: 'ok', read: out, title: out.title });
    return json({ status: 'ok', read: out });
  } catch (e) {
    console.error('reflect-read', (e as Error).message); // never logs the moment text
    return json({ error: 'read_failed' }, 502);
  }
});
