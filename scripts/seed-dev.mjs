// DEV ONLY. Inserts sample content so the screens can be exercised before real content exists.
// Every row is tagged: items.bank_version = 'sample', experiments.is_sample = true,
// reset_content.is_sample = true.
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

// Experiments: 2 per function per stage, plus 1 locked one (unlock_stage = stage + 1).
// Fe at Noticing uses the mockup copy (Experiment library, This week's experiment, Week summary).
const FE_NOTICING = [
  {
    text: 'When someone shares a problem, ask what would help before offering a fix.',
    short_text: 'ask what would help before offering a fix',
    why: 'This experiment moves noticing into the moment itself.',
    steps: ['Notice when someone brings you a problem', 'Ask: "What would help most right now?"', 'Listen first, then decide whether to offer ideas'],
    tags: ['Conversations'],
  },
  { text: 'After each meeting, name one feeling you noticed in someone else.', short_text: 'name one feeling after each meeting', tags: ['End of day · 2 min'] },
  { text: 'Say thanks out loud for one specific thing each day.', short_text: 'say thanks for one specific thing', tags: ['Daily'] },
  { text: 'Before replying in a group chat, read the mood of the last three messages.', short_text: 'read the mood before replying', tags: ['Messaging'] },
  { text: 'Ask one person how they are, really, and wait for the full answer.', short_text: 'ask how someone really is', tags: ['Once a day'] },
];
const FE_NOTICING_LOCKED = ['naming the mood in the room out loud', 'checking in with someone who went quiet', 'asking how a decision lands for others', 'saying how you feel in the moment'];

const sampleSteps = ['[Sample] Pick one moment today.', '[Sample] Notice it as it happens.', '[Sample] Log how it felt.'];
const experiments = [];
for (const f of FNS) {
  for (let st = 1; st <= 5; st++) {
    if (f === 'Fe' && st === 2) {
      FE_NOTICING.forEach((e, k) => experiments.push({
        function: f, stage: st, unlock_stage: null, sort_order: k + 1, is_sample: true,
        steps: e.steps ?? sampleSteps, why: e.why ?? null, ...e,
      }));
      FE_NOTICING_LOCKED.forEach((short, k) => experiments.push({
        function: f, stage: st, unlock_stage: 3, sort_order: 10 + k, is_sample: true,
        text: `[Sample] Harder Fe experiment: ${short}.`, short_text: short, steps: sampleSteps, tags: ['Sample'],
      }));
      continue;
    }
    for (let k = 1; k <= 2; k++) {
      experiments.push({
        function: f, stage: st, unlock_stage: null, sort_order: k, is_sample: true,
        text: `[Sample] ${f} at ${STAGES[st - 1]}: next time ${SITUATION[f][k - 1]}, pause and notice it.`,
        short_text: `[Sample] notice when ${SITUATION[f][k - 1]}`,
        why: `[Sample] This one practises ${f} at ${STAGES[st - 1]}.`,
        steps: sampleSteps,
        tags: ['Sample'],
      });
    }
    if (st < 5) {
      experiments.push({
        function: f, stage: st, unlock_stage: st + 1, sort_order: 10, is_sample: true,
        text: `[Sample] Harder ${f} experiment for ${STAGES[st]}.`,
        short_text: `[Sample] a harder ${f} practice`, steps: sampleSteps, tags: ['Sample'],
      });
    }
  }
}

// Reset copy per type (steps 1-3). INTP is the mockup copy; the rest are samples.
const TYPES = ['INTJ','INTP','ENTJ','ENTP','INFJ','INFP','ENFJ','ENFP','ISTJ','ISFJ','ESTJ','ESFJ','ISTP','ISFP','ESTP','ESFP'];
const resetContent = TYPES.map((type) => type === 'INTP'
  ? {
      type, is_sample: true,
      tagline: 'Built for INTP: step out of analysis and tune in',
      strain: 'Under stress, INTPs can feel unappreciated or suddenly flooded with emotion. That is Connection under strain. It is a signal, not the whole truth.',
    }
  : { type, is_sample: true, tagline: `[Sample] Built for ${type}`, strain: `[Sample] Under stress, ${type}s can feel their growth edge under strain. It is a signal, not the whole truth.` });

const existing = await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', 'sample');
if ((existing.count ?? 0) > 0) {
  console.error(`Sample content already present (${existing.count} items). Run remove-sample-content.mjs first.`);
  process.exit(1);
}

const i = await admin.from('items').insert(items).select('kind');
if (i.error) throw i.error;
const e = await admin.from('experiments').insert(experiments).select('id');
if (e.error) throw e.error;
const rc = await admin.from('reset_content').insert(resetContent).select('type');
if (rc.error) throw rc.error;

const byKind = i.data.reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + 1 }), {});
console.log(`Seeded sample content into ${url}`);
console.log(`  items: ${i.data.length}`, byKind);
console.log(`  experiments: ${e.data.length}`);
console.log(`  reset_content: ${rc.data.length}`);
