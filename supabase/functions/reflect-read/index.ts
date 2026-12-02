// POST { text, kind } with the user's access token. Returns one of:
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
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const kind = body.kind;
  if (!text || text.length > 1000 || !KINDS.includes(kind)) return json({ error: 'bad_request' }, 400);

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
    if (response.stop_reason === 'refusal') return json({ status: 'safety' });
    const block = response.content.find((b) => b.type === 'text') as { text: string } | undefined;
    const read = JSON.parse(block?.text ?? 'null') as Read;
    if (read?.safety === true) return json({ status: 'safety' });
    if (!validRead(read)) throw new Error('read did not match the schema');

    return json({
      status: 'ok',
      read: {
        title: clean(read.title).replace(/\.$/, '').slice(0, 40),
        functions: read.functions.map((f) => ({ code: f.code, strength: f.strength, line: clean(f.line) })),
        try_next_time: clean(read.try_next_time),
      },
    });
  } catch (e) {
    console.error('reflect-read', (e as Error).message); // never logs the moment text
    return json({ error: 'read_failed' }, 502);
  }
});
