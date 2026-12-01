// Deletes every row seeded by seed-dev.mjs, plus rows that point at it
// (responses and peer responses to sample items, assignments of sample experiments,
// and their tries / no-moment events by cascade).
// Run: node scripts/remove-sample-content.mjs --confirm-sample

import { adminClient, requireConfirm } from './_admin.mjs';

requireConfirm('delete sample content');
const { url, admin } = adminClient();

async function ids(table, col, val) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table).select('id').eq(col, val).range(from, from + 999);
    if (error) throw error;
    out.push(...data.map((r) => r.id));
    if (data.length < 1000) return out;
  }
}
async function del(table, col, values) {
  let n = 0;
  for (let i = 0; i < values.length; i += 200) {
    const { count, error } = await admin.from(table).delete({ count: 'exact' }).in(col, values.slice(i, i + 200));
    if (error) throw error;
    n += count ?? 0;
  }
  return n;
}

const itemIds = await ids('items', 'bank_version', 'sample');
const expIds = await ids('experiments', 'is_sample', true);

const removed = {
  responses: await del('responses', 'item_id', itemIds),
  peer_responses: await del('peer_responses', 'item_id', itemIds),
  assignments: await del('assignments', 'experiment_id', expIds),
  items: await del('items', 'id', itemIds),
  experiments: await del('experiments', 'id', expIds),
};
const left = {
  items: (await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', 'sample')).count,
  experiments: (await admin.from('experiments').select('id', { count: 'exact', head: true }).eq('is_sample', true)).count,
};
console.log(`Removed sample content from ${url}`, removed);
console.log('Sample rows left:', left);
process.exit(left.items === 0 && left.experiments === 0 ? 0 : 1);
