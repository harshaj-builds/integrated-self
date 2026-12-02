// Loads the real content from content/final/ (one file per function, <function>-<type>.csv, plus
// checkin-questions.csv and finder-questions.csv; see content/schema.md) into the database, then removes
// the sample content with scripts/remove-sample-content.mjs.
//
// 1. Runs the validator. If anything fails, nothing is imported and the database is not touched.
// 2. Items (test, check-in, peer, finder questions): inserted as a new bank (--bank-version, default
//    today's date). Earlier real banks are switched off (active = false), never deleted, because
//    past answers point at them. A bank version can be imported once.
// 3. Experiments: a row with the same function, stage and short_title as a real experiment updates
//    it; the rest are inserted. Experiments are never deleted (past weeks point at them).
// 4. function_content, role_content, reset_content: one row per key, replaced.
// 5. Runs scripts/remove-sample-content.mjs.
//
// Run:  node scripts/import-content.mjs --confirm-import [--bank-version 2027-01] [--dir content/final]
//       node scripts/import-content.mjs --dry-run [--dump rows.json]   (validate and show what would be written)
// Pass --include-user-answers to let the sample removal also delete answers given to sample questions.

import { spawnSync } from 'node:child_process';
import { arg, FUNCTIONS, report, STAGES, validateContent } from './validate-content.mjs';

// Fixed scales from docs/spec.md "Answer scale" and the invitee web form.
const TEST_SCALE = [
  'I usually do not notice', 'Later, when I think back', 'Before the moment was over',
  'While it is happening', 'Early, and I adjust as I go',
].map((label, i) => ({ label, level: 0.5 + i }));
const PEER_SCALE = ['Never', 'Rarely', 'Sometimes', 'Often', 'Almost always'].map((label, i) => ({ label, level: i }));

const dir = arg('--dir', 'content/final');
const dryRun = process.argv.includes('--dry-run');
const bankVersion = arg('--bank-version', new Date().toISOString().slice(0, 10));

// 1. Validate.
const result = validateContent({ dir });
report(result);
if (result.errors.length) {
  console.error('Refusing to import: fix the problems above and run again. Nothing was written.');
  process.exit(1);
}
if (bankVersion === 'sample') {
  console.error('Refusing to import: "sample" is reserved for sample content. Pass another --bank-version.');
  process.exit(1);
}
const d = result.data;
const stageNo = (s) => (s ? STAGES.indexOf(s) + 1 : null);
const nonEmpty = (xs) => xs.filter((x) => x !== '');

// 2. Build the rows exactly as the tables store them.
const base = Date.now();
const itemRows = [
  ...d['test_items.csv'].map((r) => ({
    function: r.function, kind: 'test', stem: r.stem, options: TEST_SCALE, baseline_eligible: r.baseline_eligible === 'true',
  })),
  ...d['checkin_questions.csv'].map((r) => ({
    // items.function is required but unused for check-ins; each option carries its own function.
    function: FUNCTIONS[0], kind: 'checkin', stem: r.stem,
    options: FUNCTIONS.map((f) => ({ label: r[`option_${f}`], function: f })), baseline_eligible: false,
  })),
  ...d['peer_questions.csv'].map((r) => ({
    function: r.function, kind: 'peer', stem: r.stem, options: PEER_SCALE, baseline_eligible: false,
  })),
  ...d['finder_questions.csv'].map((r) => ({
    function: r.option_1_function, kind: 'finder', stem: r.stem, baseline_eligible: false,
    options: [{ label: r.option_1, function: r.option_1_function }, { label: r.option_2, function: r.option_2_function }],
  })),
].map((row, i) => ({
  ...row, active: true, bank_version: bankVersion,
  // File order is the content order (baseline picks, finder order): keep it in created_at.
  created_at: new Date(base + i).toISOString(),
}));

const order = {};
const experimentRows = d['experiments.csv'].map((r) => {
  const group = `${r.function} ${r.stage}`;
  order[group] = (order[group] ?? 0) + 1;
  return {
    function: r.function, stage: stageNo(r.stage), unlock_stage: stageNo(r.unlock_stage),
    sort_order: r.sort_order === '' ? order[group] : Number(r.sort_order),
    text: r.text, short_text: r.short_text, short_title: r.short_title, why: r.why || null,
    steps: nonEmpty([r.step_1, r.step_2, r.step_3]),
    tags: r.tags ? r.tags.split('|').map((t) => t.trim()) : [],
    framing: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((p) => [String(p), r[`framing_${p}`]])),
    is_sample: false,
  };
});
const functionRows = d['function_content.csv'].map((r) => ({
  function: r.function, tagline: r.tagline, healthy: [r.healthy_1, r.healthy_2, r.healthy_3],
  stage_lines: [r.stage_unaware, r.stage_noticing, r.stage_practicing, r.stage_comfortable, r.stage_integrated],
  is_sample: false,
}));
const roleRows = d['role_content.csv'].map((r) => ({
  function: r.function, position: Number(r.position), summary: r.summary,
  watch_for: [r.watch_for_1, r.watch_for_2, r.watch_for_3], why: r.why || null, is_sample: false,
}));
const resetRows = d['reset_content.csv'].map((r) => ({ function: r.function, banner: r.banner, strain: r.strain, is_sample: false }));

const byKind = itemRows.reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + 1 }), {});
console.log(`To import (bank version ${bankVersion}): items ${itemRows.length} ${JSON.stringify(byKind)}, experiments ${experimentRows.length}, function_content ${functionRows.length}, role_content ${roleRows.length}, reset_content ${resetRows.length}`);
if (dryRun) {
  const dump = arg('--dump', null);
  if (dump) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(dump, JSON.stringify({ items: itemRows, experiments: experimentRows, function_content: functionRows, role_content: roleRows, reset_content: resetRows }, null, 2));
    console.log(`Rows written to ${dump}.`);
  }
  console.log('Dry run: nothing written to the database.');
  process.exit(0);
}
if (!process.argv.includes('--confirm-import')) {
  console.error('Refusing to write: this project is the only Supabase project. Re-run with --confirm-import.');
  process.exit(1);
}

// 3. Write.
const { adminClient } = await import('./_admin.mjs');
const { url, admin } = adminClient();
const fail = (what, error) => { console.error(`Import failed at ${what}: ${error.message}`); process.exit(1); };

{
  const { count, error } = await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', bankVersion);
  if (error) fail('checking the bank version', error);
  if (count) { console.error(`Refusing to import: bank version ${bankVersion} is already in the database. Pass a new --bank-version.`); process.exit(1); }
}

// Items: insert the new bank, then switch off earlier real banks. On failure, remove what was inserted.
const inserted = [];
for (let i = 0; i < itemRows.length; i += 200) {
  const { data, error } = await admin.from('items').insert(itemRows.slice(i, i + 200)).select('id');
  if (error) {
    for (let j = 0; j < inserted.length; j += 200) await admin.from('items').delete().in('id', inserted.slice(j, j + 200));
    fail('items (the partial bank was removed again)', error);
  }
  inserted.push(...data.map((r) => r.id));
}
const off = await admin.from('items').update({ active: false }, { count: 'exact' })
  .neq('bank_version', bankVersion).neq('bank_version', 'sample').eq('active', true);
if (off.error) fail('switching off the earlier bank', off.error);

// Experiments: update by function + stage + short_title, insert the rest.
const existing = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await admin.from('experiments').select('id, function, stage, short_title').eq('is_sample', false).range(from, from + 999);
  if (error) fail('reading experiments', error);
  existing.push(...data);
  if (data.length < 1000) break;
}
const keyOf = (e) => `${e.function} ${e.stage} ${(e.short_title ?? '').toLowerCase()}`;
const byKey = new Map(existing.map((e) => [keyOf(e), e.id]));
let updated = 0;
const toInsert = [];
for (const e of experimentRows) {
  const id = byKey.get(keyOf(e));
  if (!id) { toInsert.push(e); continue; }
  const { error } = await admin.from('experiments').update(e).eq('id', id);
  if (error) fail(`experiment "${e.short_title}"`, error);
  updated++;
}
if (toInsert.length) {
  const { error } = await admin.from('experiments').insert(toInsert);
  if (error) fail('experiments', error);
}

for (const [table, rows, onConflict] of [
  ['function_content', functionRows, 'function'],
  ['role_content', roleRows, 'function,position'],
  ['reset_content', resetRows, 'function'],
]) {
  const { error } = await admin.from(table).upsert(rows, { onConflict });
  if (error) fail(table, error);
}

console.log(`Imported into ${url}: items ${inserted.length} (earlier banks switched off: ${off.count ?? 0}), experiments ${toInsert.length} added and ${updated} updated, function_content ${functionRows.length}, role_content ${roleRows.length}, reset_content ${resetRows.length}.`);

// 4. Remove the sample content.
console.log('Removing sample content...');
const removal = spawnSync(process.execPath, [
  'scripts/remove-sample-content.mjs', '--confirm-sample',
  ...(process.argv.includes('--include-user-answers') ? ['--include-user-answers'] : []),
], { stdio: 'inherit' });
if (removal.status !== 0) {
  console.error('The content was imported, but removing the sample content did not finish (see above).');
  process.exit(1);
}
console.log('Done.');
