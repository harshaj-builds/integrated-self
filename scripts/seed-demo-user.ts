// Creates or resets the one demo account (screenshot comparisons now, App Review later).
// Run: node scripts/seed-demo-user.ts --confirm-demo
//
// State matches the mockups: INTP "Harsha", Ti Comfortable, Ne and Si Practicing, Fe Noticing
// (focus, phase 1), Te Noticing, Fi Unaware, Ni and Se not measured. Fe has the readings history
// the Progress tab needs, a past experiment with 5 tries, and this week's experiment on day 3
// with 2 tries.
//
// Safety: it only ever touches the auth user with DEMO_EMAIL, and refuses if that user's
// public.users row exists without is_demo = true. Resetting deletes the demo user's public.users
// row, which cascades to every row it owns, then rebuilds it.
// The password is kept in supabase/.env.local as DEMO_ACCOUNT_PASSWORD (created on first run,
// never printed).

import { randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { adminClient, loadEnv } from './_admin.mjs';

export const DEMO_EMAIL = 'demo+review@integratedself.app';
/** Session of the latest Fe test, so the Test result screen can be opened for it. */
export const DEMO_FE_TEST_SESSION = 'de300000-0000-4000-8000-00000000fe05';

if (!process.argv.includes('--confirm-demo')) {
  console.error('Refusing to run: this writes to the only Supabase project. Re-run with --confirm-demo.');
  process.exit(1);
}

const { url, admin } = adminClient();
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const localDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000);
const must = <T,>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};

// Password: from supabase/.env.local, or a new one saved there.
let password = loadEnv('supabase/.env.local').DEMO_ACCOUNT_PASSWORD;
if (!password) {
  password = randomBytes(18).toString('base64url');
  appendFileSync('supabase/.env.local', `\n# Demo account (${DEMO_EMAIL}): screenshots and App Review\nDEMO_ACCOUNT_PASSWORD=${password}\n`);
  console.log('Saved a new demo password to supabase/.env.local (DEMO_ACCOUNT_PASSWORD).');
}

// Find the demo auth user by email.
async function findDemo() {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === DEMO_EMAIL);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
}

let user = await findDemo();
if (!user) {
  const { data, error } = await admin.auth.admin.createUser({ email: DEMO_EMAIL, password, email_confirm: true });
  if (error) throw error;
  user = data.user;
  console.log('Created the demo auth user.');
} else {
  const existing = must(await admin.from('users').select('is_demo').eq('id', user.id).maybeSingle(), 'read demo row');
  if (existing && !existing.is_demo) {
    console.error(`Refusing: ${DEMO_EMAIL} has a users row that is not marked is_demo.`);
    process.exit(1);
  }
  must(await admin.auth.admin.updateUserById(user.id, { password }), 'set password');
  // Cascades to readings, function_state, focus, assignments, tries, resets, moments, invites ...
  must(await admin.from('users').delete().eq('id', user.id).eq('is_demo', true), 'reset demo rows');
}
const id = user.id;

must(await admin.from('users').insert({
  id, name: 'Harsha', timezone: tz, type: 'INTP', type_set_at: at(50).toISOString(), is_demo: true, followup_enabled: true,
  created_at: at(50).toISOString(),
}), 'users');

// Readings (S at the time). Fe: baseline, test, two check-ins, test (docs/mockups/Fe · Progress.png).
type R = { fn: string; source: 'baseline' | 'test' | 'checkin'; score: number; daysAgo: number; session?: string };
const readings: R[] = [
  { fn: 'Ti', source: 'baseline', score: 3.6, daysAgo: 49 },
  { fn: 'Ne', source: 'baseline', score: 2.6, daysAgo: 49 },
  { fn: 'Si', source: 'baseline', score: 2.6, daysAgo: 49 },
  { fn: 'Fe', source: 'baseline', score: 0.9, daysAgo: 49 },
  { fn: 'Te', source: 'test', score: 1.3, daysAgo: 30 },
  { fn: 'Fi', source: 'test', score: 0.7, daysAgo: 30 },
  { fn: 'Fe', source: 'test', score: 1.2, daysAgo: 27 },
  { fn: 'Fe', source: 'checkin', score: 1.23, daysAgo: 16 },
  { fn: 'Fe', source: 'checkin', score: 1.26, daysAgo: 9 },
  { fn: 'Fe', source: 'test', score: 1.5, daysAgo: 5, session: DEMO_FE_TEST_SESSION },
];
must(await admin.from('readings').insert(readings.map((r) => ({
  user_id: id, function: r.fn, source: r.source, score: r.score, created_at: at(r.daysAgo).toISOString(), session_id: r.session ?? null,
}))), 'readings');

// Current state: latest test or baseline score, stage from the stage rule (already settled).
const state: Record<string, { test: number; stage: number; lastTest: number }> = {
  Ti: { test: 3.6, stage: 4, lastTest: 49 },
  Ne: { test: 2.6, stage: 3, lastTest: 49 },
  Si: { test: 2.6, stage: 3, lastTest: 49 },
  Fe: { test: 1.5, stage: 2, lastTest: 5 },
  Te: { test: 1.3, stage: 2, lastTest: 30 },
  Fi: { test: 0.7, stage: 1, lastTest: 30 },
};
must(await admin.from('function_state').insert([
  ...Object.entries(state).map(([fn, s]) => ({
    user_id: id, function: fn, test_score: s.test, nudge_total: 0, stage: s.stage, measured: true, last_test_at: at(s.lastTest).toISOString(),
  })),
  ...['Ni', 'Se'].map((fn) => ({ user_id: id, function: fn, test_score: null, nudge_total: 0, stage: null, measured: false, last_test_at: null })),
]), 'function_state');

must(await admin.from('focus').insert({ user_id: id, function: 'Fe', phase: 1, started_at: at(16).toISOString(), set_by: 'system' }), 'focus');

// Experiments by their mockup text (sample content until Step 5).
async function experiment(text: string) {
  return must(await admin.from('experiments').select('id').eq('text', text).single(), `experiment "${text}"`).id as string;
}
async function assignment(text: string, startDaysAgo: number, status: 'done' | 'active', feels: string[]) {
  const a = must(await admin.from('assignments').insert({
    user_id: id, experiment_id: await experiment(text), start_date: localDate(at(startDaysAgo)), length_days: 7, status,
    created_at: at(startDaysAgo).toISOString(),
  }).select('id').single(), 'assignment');
  if (feels.length) {
    must(await admin.from('tries').insert(feels.map((feel, i) => ({
      user_id: id, assignment_id: a.id, feel, local_date: localDate(at(startDaysAgo - i)), created_at: at(startDaysAgo - i).toISOString(),
    }))), 'tries');
  }
}
// Fe · Practice "Done before": "Week of Nov 9 · 5 tries".
await assignment('Say thanks out loud for one specific thing each day.', 16, 'done', ['awkward', 'okay', 'okay', 'good', 'good']);
// This week: day 3 of 7, 2 tries logged (Today, Fe · Practice "This week").
await assignment('When someone shares a problem, ask what would help before offering a fix.', 2, 'active', ['okay', 'good']);

console.log(`Demo account ready on ${url}: ${DEMO_EMAIL} (user ${id.slice(0, 8)}...).`);
