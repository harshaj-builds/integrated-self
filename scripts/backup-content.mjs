// Saves the content tables, plus every user row that points at sample content (which the sample
// removal deletes), to backups/content-before-import-<date>.json. Read-only on the database.
// backups/ is in .gitignore: the file can hold user answers.
// Run: node scripts/backup-content.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { adminClient } from './_admin.mjs';

const { url, admin } = adminClient();
async function all(table, filter = (q) => q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await filter(admin.from(table).select('*')).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
async function allIn(table, col, values) {
  const out = [];
  for (let i = 0; i < values.length; i += 200) out.push(...(await all(table, (q) => q.in(col, values.slice(i, i + 200)))));
  return out;
}

const backup = { project: url, taken_at: new Date().toISOString(), tables: {} };
for (const t of ['items', 'experiments', 'function_content', 'role_content', 'reset_content']) backup.tables[t] = await all(t);
const sampleItems = backup.tables.items.filter((r) => r.bank_version === 'sample').map((r) => r.id);
const sampleExps = backup.tables.experiments.filter((r) => r.is_sample).map((r) => r.id);
backup.tables.responses_on_sample = await allIn('responses', 'item_id', sampleItems);
backup.tables.peer_responses_on_sample = await allIn('peer_responses', 'item_id', sampleItems);
backup.tables.assignments_on_sample = await allIn('assignments', 'experiment_id', sampleExps);
const aIds = backup.tables.assignments_on_sample.map((r) => r.id);
backup.tables.tries_on_sample = await allIn('tries', 'assignment_id', aIds);
backup.tables.no_moment_events_on_sample = await allIn('no_moment_events', 'assignment_id', aIds);

mkdirSync('backups', { recursive: true });
const path = `backups/content-before-import-${new Date().toISOString().slice(0, 10)}.json`;
writeFileSync(path, JSON.stringify(backup, null, 2));
console.log(`Backed up to ${path}:`, Object.fromEntries(Object.entries(backup.tables).map(([t, r]) => [t, r.length])));
