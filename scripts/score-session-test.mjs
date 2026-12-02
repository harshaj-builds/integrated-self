// End-to-end check of the score-session Edge Function against the linked project.
// Run: node scripts/score-session-test.mjs
// Creates a throwaway INTP user and test items, runs baseline -> test -> check-ins,
// checks what was written, then deletes everything (delete-account + item cleanup).

import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function loadEnv(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}
const app = loadEnv('.env');
const URL_ = app.EXPO_PUBLIC_SUPABASE_URL;
const PUB = app.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const admin = createClient(URL_, loadEnv('supabase/.env.local').SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  (${detail})` : ''}`);
};

const TAG = `e2e-${randomUUID().slice(0, 8)}`;
const FNS = ['Ti', 'Te', 'Fi', 'Fe', 'Ni', 'Ne', 'Si', 'Se'];
const scale = ['I usually do not notice', 'Later, when I think back', 'Before the moment was over', 'While it is happening', 'Early, and I adjust as I go']
  .map((label, i) => ({ label, level: 0.5 + i }));

async function main() {
  // Items: 3 baseline per main-four function, 12 Fe test items, one check-in question.
  const itemRows = [
    ...['Ti', 'Ne', 'Si', 'Fe'].flatMap((f) => [1, 2, 3].map((n) => ({ function: f, kind: 'test', baseline_eligible: true, stem: `${TAG} ${f} b${n}`, options: scale }))),
    ...Array.from({ length: 12 }, (_, n) => ({ function: 'Fe', kind: 'test', baseline_eligible: false, stem: `${TAG} Fe t${n}`, options: scale })),
    { function: 'Fe', kind: 'checkin', baseline_eligible: false, stem: `${TAG} checkin`, options: FNS.map((f) => ({ label: f, function: f })) },
  ];
  const { data: items, error: iErr } = await admin.from('items').insert(itemRows).select('id, function, kind, baseline_eligible');
  if (iErr) throw iErr;
  const baselineItems = items.filter((i) => i.baseline_eligible);
  const testItems = items.filter((i) => i.kind === 'test' && !i.baseline_eligible);
  const checkinItem = items.find((i) => i.kind === 'checkin');

  // User: INTP.
  const email = `${TAG}@example.com`;
  const password = randomUUID() + 'Aa1!';
  const { data: created } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const uid = created.user.id;
  const client = createClient(URL_, PUB, { auth: { persistSession: false } });
  const { data: sess } = await client.auth.signInWithPassword({ email, password });
  const token = sess.session.access_token;
  await client.from('users').insert({ id: uid, name: 'E2E', timezone: 'America/New_York', type: 'INTP', type_set_at: new Date().toISOString() });

  const score = async (session_id, kind) => {
    const res = await fetch(`${URL_}/functions/v1/score-session`, {
      method: 'POST',
      headers: { apikey: PUB, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id, kind }),
    });
    return { status: res.status, body: await res.json() };
  };
  const answer = (session_id, source, rows) =>
    client.from('responses').insert(rows.map(([item_id, value]) => ({ user_id: uid, item_id, value, session_id, source })));

  // 1. Baseline: Ti 3.5, Ne 2.5, Si 2.5, Fe 1.5 (all 3 answered each).
  const level = { Ti: 3.5, Ne: 2.5, Si: 2.5, Fe: 1.5 };
  const b = randomUUID();
  await answer(b, 'baseline', baselineItems.map((i) => [i.id, level[i.function]]));
  const r1 = await score(b, 'baseline');
  check('baseline scores the main four', r1.status === 200 && r1.body.readings?.length === 4, JSON.stringify(r1.body));
  const fe = r1.body.readings?.find((r) => r.function === 'Fe');
  check('baseline Fe reading: score 1.5, source baseline', fe?.score === 1.5 && fe?.source === 'baseline');
  check('first readings set stages (initial)', r1.body.stages?.every((s) => s.event.kind === 'initial'));
  check('first focus: phase 1, Fe (lowest S, growth edge)', r1.body.focus?.phase === 1 && r1.body.focus?.function === 'Fe', JSON.stringify(r1.body.focus));

  const again = await score(b, 'baseline');
  check('scoring the same session twice writes nothing', again.body.status === 'already_scored');

  // 2. Partial test (9 of 12) writes no reading.
  const p = randomUUID();
  await answer(p, 'test', testItems.slice(0, 9).map((i) => [i.id, 2.5]));
  const r2 = await score(p, 'test');
  check('9 of 12 answered: partial, no reading', r2.body.status === 'partial' && r2.body.answered === 9, JSON.stringify(r2.body));

  // 3. Check-in: Fe picked 3 times in one week -> capped at 0.06.
  const c = randomUUID();
  const feIdx = FNS.indexOf('Fe');
  await answer(c, 'checkin', [[checkinItem.id, feIdx], [checkinItem.id, feIdx], [checkinItem.id, feIdx], [checkinItem.id, FNS.indexOf('Ni')]]);
  const r3 = await score(c, 'checkin');
  const feC = r3.body.readings?.find((r) => r.function === 'Fe');
  check('check-in: Fe S = 1.5 + 0.06 (weekly cap)', feC?.score === 1.56, JSON.stringify(r3.body.readings));
  check('check-in: pick on unmeasured Ni adds no reading', !r3.body.readings?.some((r) => r.function === 'Ni'));
  check('check-in: only functions whose S changed get a reading', r3.body.readings?.length === 1);
  const { data: fsFe } = await admin.from('function_state').select('test_score, nudge_total, score, stage').eq('user_id', uid).eq('function', 'Fe').single();
  check('function_state Fe: T 1.5, N 0.06, S 1.56 (generated), stage 2', Number(fsFe.test_score) === 1.5 && Number(fsFe.nudge_total) === 0.06 && Number(fsFe.score) === 1.56 && fsFe.stage === 2, JSON.stringify(fsFe));

  // 4. Full Fe test: T = 2.5 -> nudges reset, clear past 2.1 -> Practicing pending (not moved).
  const t = randomUUID();
  await answer(t, 'test', testItems.map((i) => [i.id, 2.5]));
  const r4 = await score(t, 'test');
  check('test: Fe reading 2.5', r4.body.readings?.[0]?.score === 2.5, JSON.stringify(r4.body));
  check('test: one reading never moves a stage (Practicing pending)', r4.body.stages?.[0]?.event?.kind === 'pending' && r4.body.stages[0].event.to === 3);
  const { data: fsFe2 } = await admin.from('function_state').select('nudge_total, stage, pending_stage, last_test_at').eq('user_id', uid).eq('function', 'Fe').single();
  check('new test resets nudges to 0; stage stays Noticing with Practicing pending', Number(fsFe2.nudge_total) === 0 && fsFe2.stage === 2 && fsFe2.pending_stage === 3, JSON.stringify(fsFe2));

  // 5. Same-day retest agrees but is too soon: keep waiting.
  const t2 = randomUUID();
  await answer(t2, 'test', testItems.map((i) => [i.id, 2.5]));
  const r5 = await score(t2, 'test');
  check('retest the same day: agrees but too soon, still pending', r5.body.stages?.[0]?.event?.kind === 'waiting', JSON.stringify(r5.body.stages));

  const { count } = await admin.from('readings').select('id', { count: 'exact', head: true }).eq('user_id', uid);
  check('readings written: 4 baseline + 1 check-in + 2 tests = 7', count === 7, `count=${count}`);
  const { data: focusRows } = await admin.from('focus').select('function, phase').eq('user_id', uid);
  check('focus not changed mid-week (one focus row)', focusRows.length === 1 && focusRows[0].function === 'Fe');

  const unauth = await fetch(`${URL_}/functions/v1/score-session`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: '{}' });
  check('score-session without sign-in is rejected', unauth.status === 401);

  // Cleanup.
  await fetch(`${URL_}/functions/v1/delete-account`, {
    method: 'POST', headers: { apikey: PUB, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'DELETE' }),
  });
  await admin.from('items').delete().like('stem', `${TAG}%`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

main().catch(async (e) => {
  console.error('ERROR', e.message);
  await admin.from('items').delete().like('stem', `${TAG}%`);
  process.exit(2);
});
