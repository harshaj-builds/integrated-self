// Proves row-level security: user A cannot read or change user B's rows.
// Run: node scripts/rls-test.mjs
// Reads EXPO_PUBLIC_* from .env and SUPABASE_SECRET_KEY from supabase/.env.local.
// Never prints keys. Creates two throwaway users and deletes them at the end
// (through the delete-account Edge Function, which also gets tested).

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
const server = loadEnv('supabase/.env.local');
const URL_ = app.EXPO_PUBLIC_SUPABASE_URL;
const PUB = app.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = server.SUPABASE_SECRET_KEY;

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SECRET, opts);

let pass = 0;
let fail = 0;
function check(name, ok, detail = '') {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  (${detail})` : ''}`);
}
const denied = (r) => !!r.error || (Array.isArray(r.data) && r.data.length === 0);
const errMsg = (r) => r.error?.message ?? `rows=${JSON.stringify(r.data)?.slice(0, 80)}`;

async function makeUser(label) {
  const email = `rls-${label}-${randomUUID().slice(0, 8)}@example.com`;
  const password = randomUUID() + 'Aa1!';
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`createUser ${label}: ${error.message}`);
  const client = createClient(URL_, PUB, opts);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw new Error(`signIn ${label}: ${s.error.message}`);
  return { id: data.user.id, client, token: s.data.session.access_token };
}

async function callFn(name, token, body, method = 'POST') {
  const res = await fetch(`${URL_}/functions/v1/${name}`, {
    method,
    headers: { apikey: PUB, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// Seed rows for one user through their own client (also proves own-row inserts work).
async function seed(u, itemId, experimentId) {
  const c = u.client;
  const one = async (table, row) => {
    const r = await c.from(table).insert(row).select().single();
    if (r.error) throw new Error(`seed ${table}: ${r.error.message}`);
    return r.data;
  };
  await one('users', { id: u.id, name: 'Test', timezone: 'UTC' });
  const assignment = await one('assignments', { user_id: u.id, experiment_id: experimentId, start_date: '2026-11-30' });
  return {
    users: { id: u.id },
    function_state: await one('function_state', { user_id: u.id, function: 'Fe', test_score: 1.5, measured: true, stage: 2 }),
    focus: await one('focus', { user_id: u.id, function: 'Fe', phase: 1 }),
    assignments: assignment,
    responses: await one('responses', { user_id: u.id, item_id: itemId, value: 1.5, session_id: randomUUID(), source: 'test' }),
    readings: await one('readings', { user_id: u.id, function: 'Fe', source: 'test', score: 1.5, standard_error: 0.3 }),
    tries: await one('tries', { user_id: u.id, assignment_id: assignment.id, feel: 'okay', note: 'secret note' }),
    no_moment_events: await one('no_moment_events', { user_id: u.id, assignment_id: assignment.id, date: '2026-11-30' }),
    resets: await one('resets', { user_id: u.id, completed_steps: 4, caught: 'early' }),
    moments: await one('moments', { user_id: u.id, text: 'private moment' }),
    checkins: await one('checkins', { user_id: u.id, session_id: randomUUID(), item_ids: [itemId], local_date: '2026-11-30' }),
    peer_invites: await one('peer_invites', { user_id: u.id, relationship: 'friend' }),
  };
}

const keyOf = (t) => (t === 'users' ? 'id' : t === 'function_state' ? 'user_id' : 'id');
const valOf = (t, row) => (t === 'function_state' ? row.user_id : row.id);

async function main() {
  console.log(`Project: ${URL_}\n`);

  // Content rows (admin only).
  const item = await admin.from('items').insert({ function: 'Fe', kind: 'peer', stem: 'RLS test item', options: [{ label: 'x', level: 1.5 }] }).select().single();
  const exp = await admin.from('experiments').insert({ function: 'Fe', stage: 2, text: 'RLS test experiment', short_title: 'RLS test experiment' }).select().single();

  // Content rule: real experiments need a short_title (sentence case, 50 characters or fewer, no period).
  {
    const base = { function: 'Fe', stage: 2, text: 'Content check experiment.' };
    const bad = [
      ['without short_title', {}],
      ['short_title ending in a period', { short_title: 'Say thanks out loud.' }],
      ['short_title over 50 characters', { short_title: 'S' + 'a'.repeat(50) }],
      ['short_title not in sentence case', { short_title: 'say thanks out loud' }],
    ];
    for (const [label, extra] of bad) {
      const r = await admin.from('experiments').insert({ ...base, ...extra }).select('id');
      check(`experiment ${label} is rejected`, !!r.error, errMsg(r));
      if (!r.error) await admin.from('experiments').delete().in('id', r.data.map((x) => x.id));
    }
  }
  if (item.error || exp.error) throw new Error(`content seed: ${item.error?.message ?? exp.error?.message}`);

  const A = await makeUser('a');
  const B = await makeUser('b');
  const rowsA = await seed(A, item.data.id, exp.data.id);
  const rowsB = await seed(B, item.data.id, exp.data.id);
  check('Seed: A and B can each insert their own rows in all 11 user tables', true);

  console.log('\n-- A tries to READ B\'s rows --');
  for (const [t, row] of Object.entries(rowsB)) {
    const r = await A.client.from(t).select('*').eq(keyOf(t), valOf(t, row));
    check(`select ${t} (B) returns nothing`, !r.error && r.data.length === 0, errMsg(r));
  }
  for (const t of Object.keys(rowsB)) {
    const col = t === 'users' ? 'id' : 'user_id';
    const r = await A.client.from(t).select(col);
    const leaked = (r.data ?? []).filter((x) => x[col] === B.id).length;
    check(`select * from ${t} shows only A's rows`, !r.error && leaked === 0, errMsg(r));
  }

  console.log('\n-- A tries to UPDATE B\'s rows --');
  const updates = {
    users: { name: 'hacked' },
    function_state: { test_score: 5 },
    focus: { phase: 3 },
    assignments: { status: 'hacked' },
    peer_invites: { active: false },
    responses: { value: 5 },
    readings: { score: 5 },
    tries: { note: 'hacked' },
    no_moment_events: { date: '2020-01-01' },
    resets: { followup: 'yes' },
    moments: { text: 'hacked' },
  };
  for (const [t, patch] of Object.entries(updates)) {
    const r = await A.client.from(t).update(patch).eq(keyOf(t), valOf(t, rowsB[t])).select();
    check(`update ${t} (B) changes nothing`, denied(r), errMsg(r));
  }

  console.log('\n-- A tries to DELETE B\'s rows --');
  for (const t of Object.keys(rowsB)) {
    const r = await A.client.from(t).delete().eq(keyOf(t), valOf(t, rowsB[t])).select();
    check(`delete ${t} (B) removes nothing`, denied(r), errMsg(r));
  }

  console.log('\n-- A tries to INSERT rows owned by B --');
  const forged = {
    function_state: { user_id: B.id, function: 'Ti', test_score: 4 },
    focus: { user_id: B.id, function: 'Ti', phase: 1 },
    assignments: { user_id: B.id, experiment_id: exp.data.id, start_date: '2026-11-30' },
    responses: { user_id: B.id, item_id: item.data.id, value: 1, session_id: randomUUID(), source: 'test' },
    readings: { user_id: B.id, function: 'Ti', source: 'test', score: 1 },
    tries: { user_id: B.id, assignment_id: rowsB.assignments.id, feel: 'good' },
    no_moment_events: { user_id: B.id, assignment_id: rowsB.assignments.id, date: '2026-11-30' },
    resets: { user_id: B.id },
    moments: { user_id: B.id, text: 'forged' },
    peer_invites: { user_id: B.id },
  };
  for (const [t, row] of Object.entries(forged)) {
    const r = await A.client.from(t).insert(row).select();
    check(`insert ${t} as B is rejected`, !!r.error, errMsg(r));
  }
  {
    const r = await A.client.from('tries').insert({ user_id: A.id, assignment_id: rowsB.assignments.id, feel: 'good' }).select();
    check("insert try on B's assignment with A's user_id is rejected", !!r.error, errMsg(r));
  }

  console.log('\n-- Insert-only and server-only rules (A on own rows) --');
  for (const [t, patch] of Object.entries({ responses: { value: 4 }, readings: { score: 4 }, tries: { note: 'edit' }, moments: { text: 'edit' }, no_moment_events: { date: '2020-01-01' } })) {
    const r = await A.client.from(t).update(patch).eq('id', rowsA[t].id).select();
    check(`update own ${t} is blocked (insert-only)`, denied(r), errMsg(r));
  }
  {
    const r = await A.client.from('resets').update({ completed_steps: 1 }).eq('id', rowsA.resets.id).select();
    check('update own resets.completed_steps is blocked', denied(r), errMsg(r));
    const ok = await A.client.from('resets').update({ followup: 'little' }).eq('id', rowsA.resets.id).select();
    check('update own resets.followup (1-hour follow-up) works', !ok.error && ok.data.length === 1, errMsg(ok));
    const again = await A.client.from('resets').update({ followup: 'no' }).eq('id', rowsA.resets.id).select();
    check('second followup update is blocked (answered once)', denied(again), errMsg(again));
  }
  {
    const r = await A.client.from('function_state').update({ score: 4 }).eq('user_id', A.id).select();
    check('writing function_state.score by hand is rejected (generated)', !!r.error, errMsg(r));
    const u = await A.client.from('users').update({ name: 'Alice' }).eq('id', A.id).select();
    check('update own users row works', !u.error && u.data.length === 1, errMsg(u));
  }
  console.log('\n-- Reflect: fit, delete, consent, ai_reads (A on own rows) --');
  {
    const fit = await A.client.from('moments').update({ fit_feedback: 'yes' }).eq('id', rowsA.moments.id).select();
    check('update own moments.fit_feedback works', !fit.error && fit.data.length === 1, errMsg(fit));
    const badFit = await A.client.from('moments').update({ fit_feedback: 'maybe' }).eq('id', rowsA.moments.id).select();
    check('moments.fit_feedback outside yes/not_quite is rejected', !!badFit.error, errMsg(badFit));
    const read = await A.client.from('moments').update({ read_status: 'ok', read: { title: 'x' } }).eq('id', rowsA.moments.id).select();
    check('update own moments.read is blocked', denied(read), errMsg(read));
    const fake = await A.client.from('moments').insert({ user_id: A.id, text: 'x', kind: 'decision', read_status: 'ok', read: null }).select();
    check('moment with read_status ok and no read is rejected', !!fake.error, errMsg(fake));
    const long = await A.client.from('moments').insert({ user_id: A.id, text: 'x'.repeat(1001), kind: 'decision' }).select();
    check('moment text over 1,000 characters is rejected', !!long.error, errMsg(long));
    const badKind = await A.client.from('moments').insert({ user_id: A.id, text: 'x', kind: 'rant' }).select();
    check('moment with an unknown kind is rejected', !!badKind.error, errMsg(badKind));
    const extra = await A.client.from('moments').insert({ user_id: A.id, text: 'to delete', kind: 'surprise' }).select().single();
    const del = await A.client.from('moments').delete().eq('id', extra.data?.id).select();
    check('delete own moment works', !del.error && del.data.length === 1, errMsg(del));
    const c = await A.client.from('users').update({ ai_consent: true, ai_consent_at: new Date().toISOString() }).eq('id', A.id).select('ai_consent');
    check('update own users.ai_consent works', !c.error && c.data[0]?.ai_consent === true, errMsg(c));
    const ar = await A.client.from('ai_reads').select('*');
    check('read ai_reads is denied (server only)', !!ar.error, errMsg(ar));
    const aw = await A.client.from('ai_reads').insert({ user_id: A.id, local_date: '2026-11-30' }).select();
    check('insert ai_reads is denied (server only)', !!aw.error, errMsg(aw));
    const noC = await callFn('reflect-read', B.token, { text: 'hello', kind: 'decision' });
    check('reflect-read without consent is rejected', noC.status === 403, `status ${noC.status}`);
    const anonR = await callFn('reflect-read', null, { text: 'hello', kind: 'decision' });
    check('reflect-read without sign-in is rejected', anonR.status === 401, `status ${anonR.status}`);
    const longName = await A.client.from('peer_invites').insert({ user_id: A.id, relationship: 'friend', invitee_name: 'x'.repeat(41) }).select();
    check('invite with a name over 40 characters is rejected', !!longName.error, errMsg(longName));
    const badRel = await A.client.from('peer_invites').insert({ user_id: A.id, relationship: 'boss', invitee_name: 'Maya' }).select();
    check('invite with an unknown relationship is rejected', !!badRel.error, errMsg(badRel));
  }
  console.log('\n-- Group 6: pending reads, type changes, reminders --');
  {
    const pid = randomUUID();
    const p = await A.client.from('moments').insert({ id: pid, user_id: A.id, text: 'pending one', kind: 'decision', read_status: 'pending' }).select('id, read_attempts').single();
    check('client can save a pending moment with its own id', !p.error && p.data?.id === pid && p.data.read_attempts === 0, errMsg(p));
    const att = await A.client.from('moments').update({ read_attempts: 9 }).eq('id', pid).select();
    check('update own moments.read_attempts is blocked', denied(att), errMsg(att));
    const other = await callFn('reflect-read', B.token, { moment_id: pid });
    check("reflect-read on another person's moment is not found", other.status === 404 || other.status === 403, `status ${other.status}`);
    await A.client.from('moments').delete().eq('id', pid);
    const gone = await callFn('reflect-read', A.token, { moment_id: pid });
    check('reflect-read on a deleted moment is not found', gone.status === 404, `status ${gone.status}`);
    const rem = await A.client.from('users').update({ reminders_enabled: false }).eq('id', A.id).select('reminders_enabled');
    check('update own users.reminders_enabled works', !rem.error && rem.data[0]?.reminders_enabled === false, errMsg(rem));
    const noAuth = await callFn('change-type', null, { type: 'INTJ' });
    check('change-type without sign-in is rejected', noAuth.status === 401, `status ${noAuth.status}`);
    const bad = await callFn('change-type', A.token, { type: 'XXXX' });
    check('change-type with an unknown type is rejected', bad.status === 400, `status ${bad.status}`);
    await admin.from('users').update({ type: 'INTP' }).eq('id', A.id);
    const ct = await callFn('change-type', A.token, { type: 'ENFJ' });
    const u = await A.client.from('users').select('type').eq('id', A.id).single();
    check('change-type changes the type', ct.status === 200 && u.data?.type === 'ENFJ', `status ${ct.status} ${JSON.stringify(ct.body)}`);
    const tc = await A.client.from('type_changes').select('from_type, to_type');
    check('change-type writes a type changed marker A can read', !tc.error && tc.data.length === 1 && tc.data[0].from_type === 'INTP' && tc.data[0].to_type === 'ENFJ', errMsg(tc));
    const tcB = await B.client.from('type_changes').select('*');
    check("B cannot read A's type changes", !tcB.error && tcB.data.length === 0, errMsg(tcB));
    const tcIns = await A.client.from('type_changes').insert({ user_id: A.id, to_type: 'INTJ' }).select();
    check('client insert into type_changes is denied', !!tcIns.error, errMsg(tcIns));
  }
  for (const t of ['items', 'experiments']) {
    const r = await A.client.from(t).select('id');
    check(`read ${t} works`, !r.error && r.data.length >= 1, errMsg(r));
    const w = await A.client.from(t).insert(t === 'items'
      ? { function: 'Ti', kind: 'test', stem: 'x', options: [] }
      : { function: 'Ti', stage: 1, text: 'x' }).select();
    check(`insert ${t} is rejected (read-only)`, !!w.error, errMsg(w));
    const up = await A.client.from(t).update({ [t === 'items' ? 'stem' : 'text']: 'hacked' }).eq('id', t === 'items' ? item.data.id : exp.data.id).select();
    check(`update ${t} is rejected (read-only)`, denied(up), errMsg(up));
  }
  for (const t of ['apple_tokens', 'peer_responses']) {
    const r = await A.client.from(t).select('*');
    check(`read ${t} is denied (server only)`, !!r.error, errMsg(r));
  }
  {
    const r = await A.client.from('peer_responses').insert({ invite_id: rowsA.peer_invites.id, item_id: item.data.id, value: 1, respondent_id: randomUUID() }).select();
    check('client insert into peer_responses is denied', !!r.error, errMsg(r));
  }
  {
    const rpc = await A.client.rpc('apply_scoring', { p_user: B.id, p_session: randomUUID(), p_readings: [], p_states: [], p_focus: null });
    check('client cannot call apply_scoring (server only)', !!rpc.error, errMsg(rpc));
    const cfgRead = await A.client.from('app_config').select('values').eq('id', 1).single();
    check('read app_config works', !cfgRead.error && cfgRead.data?.values?.nudgePerPick === 0.03, errMsg(cfgRead));
    const cfgWrite = await A.client.from('app_config').update({ values: {} }).eq('id', 1).select();
    check('update app_config is rejected (read-only)', denied(cfgWrite), errMsg(cfgWrite));

    // reset_content: readable when signed in, never writable by clients, hidden from anon.
    const rcRead = await A.client.from('reset_content').select('function').limit(1);
    check('read reset_content works when signed in', !rcRead.error, errMsg(rcRead));
    const rcIns = await A.client.from('reset_content').insert({ function: 'Fe', banner: 'x', strain: 'x' }).select();
    check('insert reset_content is rejected', !!rcIns.error, errMsg(rcIns));
    const rcUpd = await A.client.from('reset_content').update({ banner: 'x' }).eq('function', 'Fe').select();
    check('update reset_content is rejected', denied(rcUpd), errMsg(rcUpd));
    const rcAnon = await createClient(URL_, PUB, opts).from('reset_content').select('function');
    check('anon cannot read reset_content', !!rcAnon.error || rcAnon.data.length === 0, errMsg(rcAnon));

    // Before sign-in: finder questions and baseline-eligible test items only.
    const anonItems = await createClient(URL_, PUB, opts).from('items').select('kind, baseline_eligible');
    check('anon reads baseline-eligible test items', !anonItems.error && anonItems.data.some((i) => i.kind === 'test' && i.baseline_eligible), errMsg(anonItems));
    check('anon reads no other test, check-in or peer items',
      !anonItems.error && anonItems.data.every((i) => i.kind === 'finder' || (i.kind === 'test' && i.baseline_eligible)), errMsg(anonItems));
    const oldKind = await admin.from('items').insert({ function: 'Fe', kind: 'baseline', stem: 'x', options: [] }).select('id');
    check("the old 'baseline' item kind is rejected", !!oldKind.error, errMsg(oldKind));
    if (oldKind.data?.[0]) await admin.from('items').delete().eq('id', oldKind.data[0].id);
    const badFlag = await admin.from('items').insert({ function: 'Fe', kind: 'peer', baseline_eligible: true, stem: 'x', options: [] }).select('id');
    check('baseline_eligible is rejected on a non-test item', !!badFlag.error, errMsg(badFlag));
    if (badFlag.data?.[0]) await admin.from('items').delete().eq('id', badFlag.data[0].id);

    // users.is_demo can only be set by the server.
    const demoSet = await A.client.from('users').update({ is_demo: true }).eq('id', A.id).select('is_demo');
    check('a user cannot mark themselves as demo', !!demoSet.error || demoSet.data?.[0]?.is_demo === false, errMsg(demoSet));

    // function_content and role_content: same rules as reset_content.
    for (const [table, row, key] of [
      ['function_content', { function: 'Fe', tagline: 'x' }, 'function'],
      ['role_content', { function: 'Fe', position: 4, summary: 'x' }, 'function'],
    ]) {
      const r = await A.client.from(table).select(key).limit(1);
      check(`read ${table} works when signed in`, !r.error, errMsg(r));
      const ins = await A.client.from(table).insert(row).select();
      check(`insert ${table} is rejected`, !!ins.error, errMsg(ins));
      const upd = await A.client.from(table).update({ is_sample: false }).eq('function', 'Fe').select();
      check(`update ${table} is rejected`, denied(upd), errMsg(upd));
      const an = await createClient(URL_, PUB, opts).from(table).select(key);
      check(`anon cannot read ${table}`, !!an.error || an.data.length === 0, errMsg(an));
    }

    // Assignment status is limited to the lifecycle values; a try may have no feel (Skip).
    const badStatus = await A.client.from('assignments').insert({ user_id: A.id, experiment_id: exp.data.id, start_date: '2026-11-30', status: 'bogus' }).select();
    check('assignment with an unknown status is rejected', !!badStatus.error, errMsg(badStatus));
  }
  {
    const anon = createClient(URL_, PUB, opts);
    const r = await anon.from('moments').select('*');
    check('signed-out client reads no moments', denied(r), errMsg(r));
  }

  console.log('\n-- Peer invites via Edge Function --');
  {
    const tokenB = rowsB.peer_invites.token;
    const g = await callFn(`peer-submit?token=${tokenB}`, null, null, 'GET');
    check('peer-submit GET with valid token lists peer items', g.status === 200 && g.body?.items?.length >= 1, `status ${g.status}`);
    const bad = await callFn('peer-submit', null, { token: 'x'.repeat(64), answers: [{ item_id: item.data.id, value: 3 }] });
    check('peer-submit with unknown token is rejected', bad.status === 404, `status ${bad.status}`);
    const p1 = await callFn('peer-submit', null, { token: tokenB, answers: [{ item_id: item.data.id, value: 2 }] });
    check('peer-submit respondent 1 accepted', p1.status === 200, `status ${p1.status}`);
    let v = await B.client.from('peer_outside_view').select('*');
    check('B sees no outside view with only 1 respondent', !v.error && v.data.length === 0, errMsg(v));
    const p2 = await callFn('peer-submit', null, { token: tokenB, answers: [{ item_id: item.data.id, value: 4 }] });
    check('peer-submit respondent 2 accepted', p2.status === 200, `status ${p2.status}`);
    v = await B.client.from('peer_outside_view').select('*');
    check('B sees mean 3.0 from 2 respondents', !v.error && v.data.length === 1 && Number(v.data[0].mean_value) === 3 && v.data[0].respondents === 2, errMsg(v));
    const va = await A.client.from('peer_outside_view').select('*');
    check("A cannot see B's outside view", !va.error && va.data.length === 0, errMsg(va));

    // Expired and inactive invites.
    await admin.from('peer_invites').update({ expires_at: '2020-01-01T00:00:00Z' }).eq('id', rowsB.peer_invites.id);
    const exp1 = await callFn('peer-submit', null, { token: tokenB, answers: [{ item_id: item.data.id, value: 1 }] });
    check('peer-submit on expired invite is rejected', exp1.status === 404, `status ${exp1.status}`);
    const own = await A.client.from('peer_invites').update({ active: false }).eq('id', rowsA.peer_invites.id).select();
    check('A can deactivate own invite', !own.error && own.data.length === 1, errMsg(own));
    const inact = await callFn('peer-submit', null, { token: rowsA.peer_invites.token, answers: [{ item_id: item.data.id, value: 1 }] });
    check('peer-submit on inactive invite is rejected', inact.status === 404, `status ${inact.status}`);
  }

  console.log('\n-- export-data and delete-account Edge Functions --');
  {
    const none = await callFn('export-data', null, {});
    check('export-data without sign-in is rejected', none.status === 401, `status ${none.status}`);
    const ex = await callFn('export-data', A.token, {});
    check('export-data returns a signed link', ex.status === 200 && typeof ex.body?.url === 'string', `status ${ex.status}`);
    if (ex.body?.url) {
      const file = await (await fetch(ex.body.url)).json();
      const hours = (new Date(ex.body.expires_at) - Date.now()) / 36e5;
      check('export link expires in ~24 hours', hours > 23.9 && hours <= 24, `${hours.toFixed(2)} h`);
      check('export contains A\'s moment and none of B\'s rows', file.moments?.length === 1 && !JSON.stringify(file).includes(B.id));
    }
    const noConfirm = await callFn('delete-account', A.token, {});
    check('delete-account without "DELETE" is rejected', noConfirm.status === 400, `status ${noConfirm.status}`);
    for (const u of [A, B]) {
      const d = await callFn('delete-account', u.token, { confirm: 'DELETE' });
      check(`delete-account for ${u === A ? 'A' : 'B'} succeeds`, d.status === 200, `status ${d.status} ${JSON.stringify(d.body)}`);
    }
    let leftover = 0;
    for (const t of Object.keys(rowsA)) {
      const col = t === 'users' ? 'id' : 'user_id';
      const r = await admin.from(t).select(col, { count: 'exact', head: true }).in(col, [A.id, B.id]);
      leftover += r.count ?? 0;
    }
    const pr = await admin.from('peer_responses').select('id', { count: 'exact', head: true }).in('invite_id', [rowsA.peer_invites.id, rowsB.peer_invites.id]);
    check('no rows left for A or B in any table (incl. peer_responses)', leftover === 0 && (pr.count ?? 0) === 0, `leftover=${leftover} peer=${pr.count}`);
    const au = await admin.auth.admin.getUserById(A.id);
    check('auth user deleted', !!au.error || !au.data?.user);
  }

  await admin.from('items').delete().eq('id', item.data.id);
  await admin.from('experiments').delete().eq('id', exp.data.id);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error('ERROR', e.message);
  process.exit(2);
});
