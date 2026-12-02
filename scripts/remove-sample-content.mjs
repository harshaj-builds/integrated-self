// Deletes every row seeded by seed-dev.mjs, plus rows that point at it
// (responses and peer responses to sample items, assignments of sample experiments,
// and their tries / no-moment events by cascade), and sample reset_content, function_content
// and role_content rows.
// Run: node scripts/remove-sample-content.mjs --confirm-sample [--include-user-answers]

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

// Real users' answers to sample questions and their sample experiment weeks (with tries and
// no-moment logs) are deleted too. Refuse unless asked explicitly.
{
  const countIn = async (table, col, values) => {
    let n = 0;
    for (let i = 0; i < values.length; i += 200) {
      const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true }).in(col, values.slice(i, i + 200));
      if (error) throw error;
      n += count ?? 0;
    }
    return n;
  };
  const answers = (await countIn('responses', 'item_id', itemIds)) + (await countIn('peer_responses', 'item_id', itemIds));
  const weeks = await countIn('assignments', 'experiment_id', expIds);
  if ((answers > 0 || weeks > 0) && !process.argv.includes('--include-user-answers')) {
    console.error(`Refusing: ${answers} user answers point at sample questions and ${weeks} experiment weeks at sample experiments; they would be deleted.`);
    console.error('Re-run with --include-user-answers to delete them as well.');
    process.exit(1);
  }
}

const removed = {
  responses: await del('responses', 'item_id', itemIds),
  peer_responses: await del('peer_responses', 'item_id', itemIds),
  assignments: await del('assignments', 'experiment_id', expIds),
  items: await del('items', 'id', itemIds),
  experiments: await del('experiments', 'id', expIds),
  reset_content: (await admin.from('reset_content').delete({ count: 'exact' }).eq('is_sample', true)).count ?? 0,
  function_content: (await admin.from('function_content').delete({ count: 'exact' }).eq('is_sample', true)).count ?? 0,
  role_content: (await admin.from('role_content').delete({ count: 'exact' }).eq('is_sample', true)).count ?? 0,
};
const left = {
  items: (await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', 'sample')).count,
  experiments: (await admin.from('experiments').select('id', { count: 'exact', head: true }).eq('is_sample', true)).count,
  reset_content: (await admin.from('reset_content').select('function', { count: 'exact', head: true }).eq('is_sample', true)).count,
  function_content: (await admin.from('function_content').select('function', { count: 'exact', head: true }).eq('is_sample', true)).count,
  role_content: (await admin.from('role_content').select('function', { count: 'exact', head: true }).eq('is_sample', true)).count,
};
console.log(`Removed sample content from ${url}`, removed);
console.log('Sample rows left:', left);
process.exit(left.items === 0 && left.experiments === 0 && left.reset_content === 0 && left.function_content === 0 && left.role_content === 0 ? 0 : 1);
