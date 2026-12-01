// DEV ONLY. Inserts sample content so the screens can be exercised before real content exists.
// Every row is tagged: items.bank_version = 'sample', experiments.is_sample = true.
// Remove it all with: node scripts/remove-sample-content.mjs --confirm-sample
//
// Run: node scripts/seed-dev.mjs --confirm-sample

import { adminClient, requireConfirm } from './_admin.mjs';

requireConfirm('insert sample content');
const { url, admin } = adminClient();

const FNS = ['Ti', 'Te', 'Fi', 'Fe', 'Ni', 'Ne', 'Si', 'Se'];
const MAIN = ['Ti', 'Ne', 'Si', 'Fe']; // the mockup INTP's main four: 24 test items each
const STAGES = ['Unaware', 'Noticing', 'Practicing', 'Comfortable', 'Integrated'];

// Answer scale from docs/spec.md "Answer scale".
const SCALE = [
  'I usually do not notice', 'Later, when I think back', 'By the end of the conversation',
  'While it is happening', 'Early, and I adjust as I go',
].map((label, i) => ({ label, level: 0.5 + i }));

// Sample situations per function (placeholder content, clearly marked).
const SITUATION = {
  Ti: ['an explanation does not add up', 'two rules contradict each other', 'a definition is fuzzy'],
  Te: ['a plan has no clear next step', 'a meeting drifts off its goal', 'a task has no owner'],
  Fi: ['a choice clashes with what you value', 'you agree to something that feels off', 'a request crosses a line for you'],
  Fe: ['someone in a group goes quiet', 'the mood in a room shifts', 'a friend is hurt by a comment'],
  Ni: ['a pattern keeps repeating', 'a small detail hints at a bigger change', 'a decision will matter later'],
  Ne: ['an idea opens other ideas', 'a problem could be solved another way', 'two unrelated things connect'],
  Si: ['something differs from how it usually goes', 'your body tells you it needs rest', 'a routine gets broken'],
  Se: ['something changes in your surroundings', 'a moment calls for quick action', 'you are not taking in what is around you'],
};
const LEAN = {
  Ti: 'I check whether it makes sense to me', Te: 'I organize a plan and act on it',
  Fi: 'I check it against what I care about', Fe: 'I think about how everyone feels',
  Ni: 'I follow a hunch about where it leads', Ne: 'I look at all the possibilities',
  Si: 'I compare it with what worked before', Se: 'I respond to what is in front of me',
};

const items = [];

// Baseline: 3 per function (any type's main four is covered). First Ti item is the mockup's.
for (const f of FNS) {
  SITUATION[f].forEach((s, i) => {
    const stem = f === 'Ti' && i === 0
      ? 'When an explanation does not add up, when do you usually notice?'
      : `[Sample] When ${s}, when do you usually notice?`;
    items.push({ function: f, kind: 'baseline', stem, options: SCALE, bank_version: 'sample' });
  });
}

// Tests: 24 per main-four function, 12 per outside function.
for (const f of FNS) {
  const n = MAIN.includes(f) ? 24 : 12;
  for (let i = 0; i < n; i++) {
    const s = SITUATION[f][i % 3];
    items.push({ function: f, kind: 'test', stem: `[Sample ${f} ${i + 1}] When ${s}, when do you usually notice?`, options: SCALE, bank_version: 'sample' });
  }
}

// Check-ins: 8 questions, 8 options each (one per function). items.function is required; use Ti.
for (let q = 0; q < 8; q++) {
  items.push({
    function: FNS[q], kind: 'checkin',
    stem: `[Sample] Think of a recent moment ${['at work', 'with a friend', 'under pressure', 'on your own', 'in a group', 'making a plan', 'after a mistake', 'trying something new'][q]}. What did you do?`,
    options: FNS.map((f) => ({ label: `[Sample] ${LEAN[f]}`, function: f })),
    bank_version: 'sample',
  });
}

// Type finder: 16 questions, every function in exactly 4 options.
// 8 opposite-axis pairs (each twice), 8 different-axis pairs.
const FINDER = [
  ['Ti', 'Fe'], ['Ti', 'Fe'], ['Ne', 'Si'], ['Ne', 'Si'], ['Te', 'Fi'], ['Te', 'Fi'], ['Ni', 'Se'], ['Ni', 'Se'],
  ['Ti', 'Ne'], ['Ti', 'Si'], ['Fe', 'Ne'], ['Fe', 'Si'], ['Te', 'Ni'], ['Te', 'Se'], ['Fi', 'Ni'], ['Fi', 'Se'],
];
FINDER.forEach(([a, b], i) => {
  const mockup = i === 0;
  items.push({
    function: a, kind: 'finder',
    stem: mockup ? 'When you work through a hard problem, which sounds more like you?' : `[Sample] Finder question ${i + 1}: which sounds more like you?`,
    options: mockup
      ? [{ label: 'I test it against a principle until it holds together', function: 'Ti' }, { label: 'I talk it through with the people it affects', function: 'Fe' }]
      : [{ label: `[Sample] ${LEAN[a]}`, function: a }, { label: `[Sample] ${LEAN[b]}`, function: b }],
    bank_version: 'sample',
  });
});

// Experiments: 2 per function per stage.
const experiments = [];
for (const f of FNS) {
  for (let st = 1; st <= 5; st++) {
    for (let k = 1; k <= 2; k++) {
      experiments.push({
        function: f, stage: st, unlock_stage: null, sort_order: k, is_sample: true,
        text: `[Sample] ${f} at ${STAGES[st - 1]}: next time ${SITUATION[f][k - 1]}, pause and notice it.`,
        steps: ['[Sample] Pick one moment today.', '[Sample] Notice it as it happens.', '[Sample] Log how it felt.'],
        tags: ['sample'],
      });
    }
  }
}

const existing = await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', 'sample');
if ((existing.count ?? 0) > 0) {
  console.error(`Sample content already present (${existing.count} items). Run remove-sample-content.mjs first.`);
  process.exit(1);
}

const i = await admin.from('items').insert(items).select('kind');
if (i.error) throw i.error;
const e = await admin.from('experiments').insert(experiments).select('id');
if (e.error) throw e.error;

const byKind = i.data.reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + 1 }), {});
console.log(`Seeded sample content into ${url}`);
console.log(`  items: ${i.data.length}`, byKind);
console.log(`  experiments: ${e.data.length}`);
