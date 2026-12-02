// DEV ONLY. Inserts sample content so the screens can be exercised before real content exists.
// Every row is tagged: items.bank_version = 'sample', experiments.is_sample = true,
// reset_content / function_content / role_content .is_sample = true.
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
  'I usually do not notice', 'Later, when I think back', 'Before the moment was over',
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

// Baseline-eligible test items: 3 per function (any type's main four is covered). First Ti item is the mockup's.
for (const f of FNS) {
  SITUATION[f].forEach((s, i) => {
    const stem = f === 'Ti' && i === 0
      ? 'When an explanation does not add up, when do you usually notice?'
      : `[Sample] When ${s}, when do you usually notice?`;
    items.push({ function: f, kind: 'test', baseline_eligible: true, stem, options: SCALE, bank_version: 'sample' });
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
    short_title: 'Ask what would help before offering a fix',
    why: 'This experiment moves noticing into the moment itself.',
    steps: ['Notice when someone brings you a problem', 'Ask: "What would help most right now?"', 'Listen first, then decide whether to offer ideas'],
    tags: ['Conversations'],
  },
  { text: 'After each meeting, name one feeling you noticed in someone else.', short_text: 'name one feeling after each meeting', short_title: 'Name one feeling after each meeting', tags: ['End of day · 2 min'] },
  { text: 'Say thanks out loud for one specific thing each day.', short_text: 'say thanks out loud for one specific thing', short_title: 'Say thanks out loud for one specific thing', tags: ['Daily'] },
  { text: 'Before replying in a group chat, read the mood of the last three messages.', short_text: 'read the mood before replying', short_title: 'Read the mood before replying', tags: ['Messaging'] },
  { text: 'Ask one person how they are, really, and wait for the full answer.', short_text: 'ask how someone really is', short_title: 'Ask how someone really is', tags: ['Once a day'] },
];
// The first two are the mockup copy (Fe · Practice "Unlocks at Practicing").
const FE_NOTICING_LOCKED = [
  { text: 'Name the mood in the room out loud, once a day.', short_text: 'naming the mood in the room out loud', short_title: 'Name the mood in the room out loud' },
  { text: 'In a disagreement, say what you think the other person needs first.', short_text: 'saying what the other person needs first', short_title: 'Say what the other person needs first' },
  { text: '[Sample] Harder Fe experiment: asking how a decision lands for others.', short_text: 'asking how a decision lands for others' },
  { text: '[Sample] Harder Fe experiment: saying how you feel in the moment.', short_text: 'saying how you feel in the moment' },
];

const sampleSteps = ['[Sample] Pick one moment today.', '[Sample] Notice it as it happens.', '[Sample] Log how it felt.'];
const experiments = [];
for (const f of FNS) {
  for (let st = 1; st <= 5; st++) {
    if (f === 'Fe' && st === 2) {
      FE_NOTICING.forEach((e, k) => experiments.push({
        function: f, stage: st, unlock_stage: null, sort_order: k + 1, is_sample: true,
        steps: e.steps ?? sampleSteps, why: e.why ?? null, ...e,
      }));
      FE_NOTICING_LOCKED.forEach((e, k) => experiments.push({
        function: f, stage: st, unlock_stage: 3, sort_order: 10 + k, is_sample: true,
        ...e, steps: sampleSteps, tags: ['Sample'],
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

// Reset copy per growth edge (position 4), shared by the two types that have it. The app shows
// "Built for <TYPE>: <banner>" and replaces {type} in strain. Fe (INTP, ISTP) is the mockup copy.
const resetContent = FNS.map((f) => f === 'Fe'
  ? {
      function: f, is_sample: true,
      banner: 'step out of analysis and tune in',
      strain: 'Under stress, {type}s can feel unappreciated or suddenly flooded with emotion. That is Connection under strain. It is a signal, not the whole truth.',
    }
  : { function: f, is_sample: true, banner: `[Sample] tune in to ${f}`, strain: `[Sample] Under stress, {type}s can feel ${f} under strain. It is a signal, not the whole truth.` });
async function topUpReset() {
  const r = await admin.from('reset_content').upsert(resetContent, { onConflict: 'function', ignoreDuplicates: true }).select('function');
  if (r.error) throw r.error;
  console.log(`reset_content added: ${r.data.length}`);
}

// Wheel and function detail content. INTP's rows and the Fe and Se taglines are the mockup copy
// (All eight functions, Fe · Overview, Se · not measured yet); the rest are samples.
const FN_NAMES = { Ti: 'Analysis', Te: 'Organizing', Fi: 'Values', Fe: 'Connection', Ni: 'Insight', Ne: 'Possibilities', Si: 'Experience', Se: 'Presence' };
const ROLE_NAMES = ['Home base', 'Helper', 'Backup', 'Growth edge', 'Counterweight', 'Inner critic', 'Blind spot', 'Deep reserve'];
const MOCK_FN = {
  Fe: { tagline: 'Tuning in to what others feel and need.', healthy: ['Reading the room without losing yourself', 'Asking what people need', 'Saying thanks and appreciation out loud'] },
  Se: { tagline: 'Noticing and acting on what is physically in front of you.', healthy: ['Noticing hunger, tiredness or tension early', 'Acting on a simple, physical next step'] },
};
const functionContent = FNS.map((f) => ({
  function: f, is_sample: true,
  tagline: MOCK_FN[f]?.tagline ?? `[Sample] What ${FN_NAMES[f]} is about, in one line.`,
  healthy: MOCK_FN[f]?.healthy ?? [`[Sample] A healthy use of ${f}`, `[Sample] Another healthy use of ${f}`],
}));
const MOCK_ROLE = {
  'Ti:1': { summary: 'Where you are most at ease. Grows when you know when to set it down.' },
  'Ne:2': { summary: 'Feeds your home base new options. Grows when you use it on purpose.' },
  'Si:3': { summary: 'Shows up when you relax. Grows through small, steady routines.' },
  'Fe:4': { summary: 'Least natural of your main four. Grows with small, specific practice.',
    watch_for: ['Going along with things to keep the peace', 'Feeling unappreciated, then withdrawing', 'Sudden emotional outbursts under stress'] },
  'Te:5': { summary: 'Pushes back when you dig in. Develop it by turning ideas into plans.' },
  'Ni:6': { summary: 'Can turn harsh on you or others. Develop it by turning critique into foresight.' },
  'Se:7': { summary: 'Easy to miss or misjudge. Develop it by noticing the physical moment.',
    watch_for: ['Losing hours in your head, then rushing', 'Bingeing on food, screens or noise when drained'],
    why: 'For {type}s, Se sits far from home base. It is easy to miss what your body or surroundings are telling you, or to misjudge it.' },
  'Fi:8': { summary: 'Surfaces under heavy stress. Develop it by naming what matters to you.' },
};
const roleContent = FNS.flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((p) => {
  const role = ROLE_NAMES[p - 1].toLowerCase();
  const m = MOCK_ROLE[`${f}:${p}`] ?? {};
  return {
    function: f, position: p, is_sample: true,
    summary: m.summary ?? `[Sample] What ${f} is like as your ${role}.`,
    watch_for: m.watch_for ?? [`[Sample] A sign of ${f} as your ${role} under strain`, `[Sample] Another sign to watch for`],
    why: m.why ?? `[Sample] For {type}s, ${f} is the ${role}. Why that matters, in a sentence or two.`,
  };
}));
// Added after the first seed: insert missing rows only (never overwrite), so this runs on its own too.
{
  const fc = await admin.from('function_content').upsert(functionContent, { onConflict: 'function', ignoreDuplicates: true }).select('function');
  if (fc.error) throw fc.error;
  const rl = await admin.from('role_content').upsert(roleContent, { onConflict: 'function,position', ignoreDuplicates: true }).select('function');
  if (rl.error) throw rl.error;
  // Mockup copy for experiments seeded before it was added (sample rows only).
  for (const e of [{ match: 'say thanks for one specific thing', set: { short_text: 'say thanks out loud for one specific thing' } },
                   ...FE_NOTICING_LOCKED.slice(0, 2).map((e) => ({ match: e.short_text, set: e })),
                   { match: 'checking in with someone who went quiet', set: FE_NOTICING_LOCKED[1] }]) {
    const u = await admin.from('experiments').update(e.set).eq('is_sample', true).eq('function', 'Fe').eq('short_text', e.match);
    if (u.error) throw u.error;
  }
  // short_title for the mockup experiments seeded before the column existed.
  for (const e of [...FE_NOTICING, ...FE_NOTICING_LOCKED].filter((e) => e.short_title)) {
    const u = await admin.from('experiments').update({ short_title: e.short_title }).eq('is_sample', true).eq('text', e.text);
    if (u.error) throw u.error;
  }
  console.log(`function_content: ${fc.data.length} added, role_content: ${rl.data.length} added`);
}


// Group 4 content, added after the first seed. Safe to run again: adds only what is missing.
const STAGE_LABELS = ['Unaware', 'Noticing', 'Practicing', 'Comfortable', 'Integrated'];
const MOCK_STAGE_LINES = { 'Fe:2': 'You often notice what others feel, but usually after the moment has passed.' };
// docs/mockups/Weekly check-in.png (one option per function).
const MOCK_CHECKIN = {
  stem: 'When something unexpected changed your plans this week, what did you do?',
  labels: {
    Fe: 'Checked how everyone else was taking it', Ne: 'Brainstormed other ways it could go',
    Si: 'Compared it with what worked last time', Ti: 'Worked out the logic of what happened',
    Se: 'Dealt with what was in front of me', Te: 'Made a new plan and got it moving',
    Ni: 'Sensed where it was heading long term', Fi: 'Checked whether it still fit what matters to me',
  },
};
const MORE_MOMENTS = [
  'with family', 'at a meal', 'when plans changed', 'when someone disagreed with you', 'when you were tired',
  'when you had free time', 'in a busy place', 'with someone new', 'when you got feedback', 'before a deadline',
  'when something went well', 'when you were waiting', 'on a phone call', 'when you had to choose quickly',
  'when someone asked for help', 'when you felt stuck', 'when you were outdoors', 'when a rule felt wrong',
  'when you started something', 'when you finished something', 'when you were alone with your thoughts',
];
async function topUpGroup4() {
  // Stage lines for the test result, one per stage.
  for (const f of FNS) {
    const lines = STAGE_LABELS.map((st, i) => MOCK_STAGE_LINES[`${f}:${i + 1}`] ?? `[Sample] What ${st} looks like for ${FN_NAMES[f]}.`);
    const u = await admin.from('function_content').update({ stage_lines: lines }).eq('function', f).eq('is_sample', true).eq('stage_lines', '{}');
    if (u.error) throw u.error;
  }
  // Fe test question from docs/mockups/Fe test question.png.
  const fe = await admin.from('items').update({ stem: 'When someone in a group goes quiet or seems uncomfortable, when do you usually notice?' })
    .eq('bank_version', 'sample').eq('kind', 'test').eq('stem', '[Sample Fe 1] When someone in a group goes quiet, when do you usually notice?');
  if (fe.error) throw fe.error;
  // Check-in bank: the mockup question plus samples, to the spec's 30.
  const wanted = [
    { function: 'Fe', kind: 'checkin', stem: MOCK_CHECKIN.stem, options: FNS.map((f) => ({ label: MOCK_CHECKIN.labels[f], function: f })), bank_version: 'sample' },
    ...MORE_MOMENTS.map((m, q) => ({
      function: FNS[q % 8], kind: 'checkin', stem: `[Sample] Think of a recent moment ${m}. What did you do?`,
      options: FNS.map((f) => ({ label: `[Sample] ${LEAN[f]}`, function: f })), bank_version: 'sample',
    })),
  ];
  const have = await admin.from('items').select('stem').eq('kind', 'checkin');
  if (have.error) throw have.error;
  const stems = new Set(have.data.map((r) => r.stem));
  const add = wanted.filter((w) => !stems.has(w.stem));
  if (add.length) {
    const r = await admin.from('items').insert(add);
    if (r.error) throw r.error;
  }
  console.log(`check-in questions added: ${add.length}`);
}

// Group 5: peer questions for the outside view. 6 per function; {name} is the inviter's first name.
// The first Fe question is docs/mockups/Invitee web form.png; the rest are samples.
const PEER_SCALE = ['Never', 'Rarely', 'Sometimes', 'Often', 'Almost always'].map((label, i) => ({ label, level: i }));
const PEER_MOCK = { Fe: 'When someone shares a problem, how often does {name} ask what would help before offering a fix?' };
async function topUpGroup5() {
  const wanted = FNS.flatMap((f) => SITUATION[f].concat(SITUATION[f]).map((sit, i) => ({
    function: f, kind: 'peer', options: PEER_SCALE, bank_version: 'sample',
    stem: i === 0 && PEER_MOCK[f] ? PEER_MOCK[f] : `[Sample ${f} ${i + 1}] When ${sit}, how often does {name} notice it in the moment?`,
  })));
  const have = await admin.from('items').select('stem').eq('kind', 'peer');
  if (have.error) throw have.error;
  const stems = new Set(have.data.map((r) => r.stem));
  const add = wanted.filter((w) => !stems.has(w.stem));
  // Insert one at a time so created_at keeps the mockup question first.
  for (const row of add) {
    const r = await admin.from('items').insert(row);
    if (r.error) throw r.error;
  }
  console.log(`peer questions added: ${add.length}`);
}

const existing = await admin.from('items').select('id', { count: 'exact', head: true }).eq('bank_version', 'sample');
if ((existing.count ?? 0) > 0) {
  console.log(`Items and experiments already present (${existing.count} items); left as they are.`);
  await topUpGroup4();
  await topUpGroup5();
  await topUpReset();
  process.exit(0);
}

const i = await admin.from('items').insert(items).select('kind');
if (i.error) throw i.error;
const e = await admin.from('experiments').insert(experiments).select('id');
if (e.error) throw e.error;
await topUpGroup4();
await topUpGroup5();
await topUpReset();

const byKind = i.data.reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + 1 }), {});
console.log(`Seeded sample content into ${url}`);
console.log(`  items: ${i.data.length}`, byKind);
console.log(`  experiments: ${e.data.length}`);
