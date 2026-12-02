// Checks every content CSV in content/final/ against content/schema.md and the launch minimums
// (docs/spec.md). Reads nothing from the database and writes nothing.
//
// Files: one per function for every content type with a `function` column, named
// <function>-<type>.csv (fe-test-items.csv), and one file for the others (checkin-questions.csv).
// Each function file may only hold rows for its own function.
//
// Run: node scripts/validate-content.mjs [--dir content/final] [--schema content/schema.md]
// Exit code 0 when everything passes, 1 when anything fails.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FUNCTIONS = ['Ti', 'Te', 'Fi', 'Fe', 'Ni', 'Ne', 'Si', 'Se'];
export const STAGES = ['Unaware', 'Noticing', 'Practicing', 'Comfortable', 'Integrated'];
const TYPES = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const OPPOSITE = { Ti: 'Fe', Fe: 'Ti', Te: 'Fi', Fi: 'Te', Ni: 'Se', Se: 'Ni', Ne: 'Si', Si: 'Ne' };

// Checks on every cell (content/schema.md "Checks on every cell").
const EM_DASH = /—/;
const DEFICIT = /\b(did not|failed to|should have)\b/i;
const FUNCTION_CODE = new RegExp(`\\b(${FUNCTIONS.join('|')})\\b`);
const TYPE_NAME = new RegExp(`\\b(${TYPES.join('|')})s?\\b`);
const PLACEHOLDER = /\{[^}]*\}/g;

// ---------------------------------------------------------------------------------------------
// CSV (RFC 4180: quoted cells may hold commas, doubled quotes and line breaks).

export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], cell = '', quoted = false, line = 1, rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else { if (ch === '\n') line++; cell += ch; }
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push({ cells: row, line: rowLine });
      row = []; cell = ''; line++; rowLine = line;
    } else cell += ch;
  }
  if (quoted) throw new Error(`a quoted cell starting on line ${rowLine} is never closed`);
  if (cell !== '' || row.length) { row.push(cell); rows.push({ cells: row, line: rowLine }); }
  return rows.filter((r) => r.cells.some((c) => c.trim() !== ''));
}

// ---------------------------------------------------------------------------------------------
// Schema: the "## <file>.csv" sections of content/schema.md ("## <function>-test-items.csv",
// "## checkin-questions.csv"), their Key line and column table. Each content type is keyed by its
// type name with underscores (test_items.csv), with `files` listing the real file for each function.

const splitTableRow = (line) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

function compileRule(text, column) {
  let m;
  const r = text.trim();
  if ((m = r.match(/^max (\d+) characters$/))) return { kind: 'each', test: (v) => v.length <= +m[1] || `is ${v.length} characters; the maximum is ${m[1]}` };
  if (r === 'function code') return { kind: 'each', test: (v) => FUNCTIONS.includes(v) || `"${v}" is not a function code (${FUNCTIONS.join(', ')})` };
  if (r === 'stage name') return { kind: 'each', test: (v) => STAGES.includes(v) || `"${v}" is not a stage name (${STAGES.join(', ')})` };
  if (r === 'true or false') return { kind: 'each', test: (v) => v === 'true' || v === 'false' || `"${v}" must be true or false` };
  if ((m = r.match(/^whole number from (\d+) to (\d+)$/))) {
    return { kind: 'each', test: (v) => (/^\d+$/.test(v) && +v >= +m[1] && +v <= +m[2]) || `"${v}" must be a whole number from ${m[1]} to ${m[2]}` };
  }
  if (r === 'ends with ?') return { kind: 'each', test: (v) => v.endsWith('?') || 'must end with a question mark' };
  if (r === 'starts with a capital letter') return { kind: 'each', test: (v) => /^[A-Z]/.test(v) || 'must start with a capital letter' };
  if (r === 'starts with a lowercase letter') return { kind: 'each', test: (v) => /^[a-z]/.test(v) || 'must start with a lowercase letter' };
  if (r === 'no trailing period') return { kind: 'each', test: (v) => !/\.\s*$/.test(v) || 'must not end with a period' };
  if (r === 'no function codes') return { kind: 'each', test: (v) => !FUNCTION_CODE.test(v) || `contains the function code "${v.match(FUNCTION_CODE)[1]}"` };
  if (r === 'no type names') return { kind: 'each', test: (v) => !TYPE_NAME.test(v) || `names the type "${v.match(TYPE_NAME)[1]}"; use {type}, since each row belongs to two types` };
  if ((m = r.match(/^contains (\{\w+\})$/))) return { kind: 'each', allow: m[1], test: (v) => v.includes(m[1]) || `must contain ${m[1]}` };
  if ((m = r.match(/^may contain (\{\w+\})$/))) return { kind: 'allow', allow: m[1] };
  if (r === 'list separated by |') return { kind: 'list' };
  if ((m = r.match(/^later stage than (\w+)$/))) {
    return { kind: 'row', test: (v, row) => !STAGES.includes(row[m[1]]) || STAGES.indexOf(v) > STAGES.indexOf(row[m[1]]) || `must be a later stage than ${m[1]} (${row[m[1]]})` };
  }
  if ((m = r.match(/^different from (\w+)$/))) return { kind: 'row', test: (v, row) => v !== row[m[1]] || `must differ from ${m[1]}` };
  throw new Error(`content/schema.md: unknown rule "${r}" for column ${column}`);
}

export function loadSchema(path) {
  const md = readFileSync(path, 'utf8').split('\n');
  const files = {};
  let cur = null;
  for (const line of md) {
    const h = line.match(/^## (<function>-)?([a-z]+(?:-[a-z]+)*)\.csv\s*$/);
    if (h) {
      const perFunction = Boolean(h[1]);
      cur = files[`${h[2].replaceAll('-', '_')}.csv`] = {
        columns: [], key: [], perFunction,
        files: perFunction ? FUNCTIONS.map((f) => ({ name: `${f.toLowerCase()}-${h[2]}.csv`, function: f })) : [{ name: `${h[2]}.csv`, function: null }],
      };
      continue;
    }
    if (/^## /.test(line)) { cur = null; continue; }
    if (!cur) continue;
    const k = line.match(/^Key: (.+)$/);
    if (k) { cur.key = [...k[1].matchAll(/`(\w+)`/g)].map((x) => x[1]); continue; }
    const cells = line.startsWith('| `') ? splitTableRow(line) : null;
    if (!cells) continue;
    const name = cells[0].replace(/`/g, '');
    if (!['required', 'optional'].includes(cells[1])) throw new Error(`content/schema.md: column ${name} must be "required" or "optional"`);
    const rules = cells[2].split(';').filter((r) => r.trim()).map((r) => compileRule(r, name));
    cur.columns.push({ name, required: cells[1] === 'required', rules });
  }
  for (const [file, s] of Object.entries(files)) {
    if (!s.columns.length) throw new Error(`content/schema.md: ${file} has no column table`);
    for (const k of s.key) if (!s.columns.some((c) => c.name === k)) throw new Error(`content/schema.md: ${file} key column ${k} is not in its table`);
    if (s.perFunction && !s.columns.some((c) => c.name === 'function')) throw new Error(`content/schema.md: ${file} is one file per function but has no function column`);
  }
  return files;
}

// ---------------------------------------------------------------------------------------------
// Validation.

export function validateContent({ dir = 'content/final', schemaPath = 'content/schema.md' } = {}) {
  const schema = loadSchema(schemaPath);
  const errors = [], warnings = [], info = [];
  const data = {};

  if (!existsSync(dir)) {
    errors.push(`${dir} does not exist`);
    return { errors, warnings, info, data };
  }
  const expectedFiles = new Set(Object.values(schema).flatMap((s) => s.files.map((f) => f.name)));
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.csv'))) {
    if (!expectedFiles.has(f)) warnings.push(`${f}: not a content file named in content/schema.md; ignored`);
  }

  for (const [type, spec] of Object.entries(schema)) {
    const rows = [];
    const keys = new Map();
    let complete = true;
    for (const { name: file, function: fileFunction } of spec.files) {
      const path = join(dir, file);
      if (!existsSync(path)) { errors.push(`${file}: missing`); complete = false; continue; }
      let parsed;
      try { parsed = parseCsv(readFileSync(path, 'utf8')); } catch (e) { errors.push(`${file}: ${e.message}`); complete = false; continue; }
      if (!parsed.length) { errors.push(`${file}: empty (no header row)`); complete = false; continue; }
      const header = parsed[0].cells.map((h) => h.trim());
      const err = (line, msg) => errors.push(`${file} line ${line}: ${msg}`);

      const expected = spec.columns.map((c) => c.name);
      const dupes = header.filter((h, i) => header.indexOf(h) !== i);
      const missing = expected.filter((c) => !header.includes(c));
      const unknown = header.filter((h) => !expected.includes(h));
      if (dupes.length) err(1, `repeated column ${[...new Set(dupes)].join(', ')}`);
      if (missing.length) err(1, `missing column ${missing.join(', ')}`);
      if (unknown.length) err(1, `unknown column ${unknown.join(', ')} (see content/schema.md)`);
      if (dupes.length || missing.length || unknown.length) { complete = false; continue; }

      for (const { cells, line } of parsed.slice(1)) {
        if (cells.length > header.length) { err(line, `${cells.length} cells but ${header.length} columns (an unquoted comma?)`); continue; }
        const row = Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? '').trim()]));
        if (fileFunction && row.function !== fileFunction && FUNCTIONS.includes(row.function)) {
          err(line, `function: ${row.function} row in the ${fileFunction} file`);
        }
        for (const col of spec.columns) {
          const v = row[col.name];
          const at = `${col.name}`;
          if (v === '') { if (col.required) err(line, `${at}: required`); continue; }
          if (EM_DASH.test(v)) err(line, `${at}: contains an em dash`);
          if (DEFICIT.test(v)) err(line, `${at}: contains "${v.match(DEFICIT)[1]}"; describe what happens, not what someone failed to do`);
          const allowed = new Set(col.rules.map((r) => r.allow).filter(Boolean));
          for (const p of v.match(PLACEHOLDER) ?? []) if (!allowed.has(p)) err(line, `${at}: placeholder ${p} is not allowed here`);
          const entries = col.rules.some((r) => r.kind === 'list') ? v.split('|').map((x) => x.trim()) : [v];
          if (entries.some((x) => x === '')) err(line, `${at}: empty entry in the list`);
          for (const rule of col.rules) {
            if (rule.kind === 'each') for (const x of entries.filter(Boolean)) { const r = rule.test(x); if (r !== true) err(line, `${at}: ${r}`); }
            if (rule.kind === 'row') { const r = rule.test(v, row); if (r !== true) err(line, `${at}: ${r}`); }
          }
        }
        if (spec.key.length) {
          const k = spec.key.map((c) => row[c].toLowerCase()).join(' / ');
          if (keys.has(k)) err(line, `same ${spec.key.join(' + ')} as ${keys.get(k)}`);
          else keys.set(k, `${file} line ${line}`);
        }
        rows.push({ ...row, _file: file, _line: line });
      }
    }
    // Minimums only run on a type whose files all loaded, so a missing file is reported once.
    if (complete) data[type] = rows;
  }

  minimums(data, errors, warnings, info);
  return { errors, warnings, info, data };
}

// Launch minimums (docs/spec.md "Item bank", "Weekly check-in nudges", "Type finder",
// "Content needed for launch", and content/schema.md "Minimums").
// File name for a content type, per function when given: fileName('test_items.csv', 'Ti') is ti-test-items.csv.
const fileName = (type, f) => `${f ? `${f.toLowerCase()}-` : ''}${type.replaceAll('_', '-')}`;

function minimums(data, errors, warnings, info) {
  const count = (rows, fn) => rows.reduce((m, r) => { const k = fn(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});

  const test = data['test_items.csv'];
  if (test) {
    const n = count(test, (r) => r.function);
    const eligible = count(test.filter((r) => r.baseline_eligible === 'true'), (r) => r.function);
    for (const f of FUNCTIONS) {
      if ((n[f] ?? 0) < 24) errors.push(`${fileName('test_items.csv', f)}: ${n[f] ?? 0} items; at least 24 needed`);
      if ((eligible[f] ?? 0) < 3) errors.push(`${fileName('test_items.csv', f)}: ${eligible[f] ?? 0} baseline_eligible items; 3 needed`);
      if ((eligible[f] ?? 0) > 3) warnings.push(`${fileName('test_items.csv', f)}: ${eligible[f]} baseline_eligible items; the baseline uses the first 3 in file order`);
    }
  }

  const checkin = data['checkin_questions.csv'];
  if (checkin) {
    if (checkin.length < 30) errors.push(`checkin-questions.csv: ${checkin.length} questions; at least 30 needed`);
    for (const r of checkin) {
      const labels = FUNCTIONS.map((f) => r[`option_${f}`].toLowerCase()).filter(Boolean);
      if (new Set(labels).size !== labels.length) errors.push(`${r._file} line ${r._line}: two options have the same text`);
    }
  }

  const peer = data['peer_questions.csv'];
  if (peer) {
    const n = count(peer, (r) => r.function);
    for (const f of FUNCTIONS) if ((n[f] ?? 0) < 6) errors.push(`${fileName('peer_questions.csv', f)}: ${n[f] ?? 0} questions; at least 6 needed`);
  }

  const finder = data['finder_questions.csv'];
  if (finder) {
    if (finder.length !== 16) errors.push(`finder-questions.csv: ${finder.length} questions; exactly 16 needed`);
    const n = count(finder.flatMap((r) => [r.option_1_function, r.option_2_function]), (f) => f);
    for (const f of FUNCTIONS) if ((n[f] ?? 0) !== 4) errors.push(`finder-questions.csv: ${f} is in ${n[f] ?? 0} options; exactly 4 needed`);
    const opposite = finder.filter((r) => OPPOSITE[r.option_1_function] === r.option_2_function).length;
    info.push(`finder-questions.csv: ${opposite} of ${finder.length} questions set opposite-axis functions against each other (the spec asks for about half)`);
  }

  const exps = data['experiments.csv'];
  if (exps) {
    const open = count(exps.filter((r) => !r.unlock_stage), (r) => `${r.function} ${r.stage}`);
    for (const f of FUNCTIONS) for (const s of STAGES) {
      if ((open[`${f} ${s}`] ?? 0) < 3) errors.push(`${fileName('experiments.csv', f)}: ${s} has ${open[`${f} ${s}`] ?? 0} experiments without unlock_stage; at least 3 needed`);
    }
  }

  const fc = data['function_content.csv'];
  if (fc) for (const f of FUNCTIONS) if (!fc.some((r) => r.function === f)) errors.push(`${fileName('function_content.csv', f)}: no row for ${f}`);

  const rc = data['role_content.csv'];
  if (rc) for (const f of FUNCTIONS) for (let p = 1; p <= 8; p++) {
    if (!rc.some((r) => r.function === f && r.position === String(p))) errors.push(`${fileName('role_content.csv', f)}: no row for position ${p}`);
  }

  const reset = data['reset_content.csv'];
  if (reset) for (const f of FUNCTIONS) if (!reset.some((r) => r.function === f)) errors.push(`${fileName('reset_content.csv', f)}: no row for ${f}`);
}

// ---------------------------------------------------------------------------------------------

export function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

export function report({ errors, warnings, info, data }) {
  for (const i of info) console.log(`  ${i}`);
  for (const w of warnings) console.log(`WARN ${w}`);
  for (const e of errors) console.log(`FAIL ${e}`);
  const rows = Object.entries(data).map(([f, r]) => `${f.replace('.csv', '').replaceAll('_', ' ')} ${r.length}`).join(', ');
  if (rows) console.log(`Rows: ${rows}`);
  console.log(errors.length ? `${errors.length} problem${errors.length === 1 ? '' : 's'}; content is not valid.` : 'Content is valid.');
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  try {
    const result = validateContent({ dir: arg('--dir', 'content/final'), schemaPath: arg('--schema', 'content/schema.md') });
    report(result);
    process.exit(result.errors.length ? 1 : 0);
  } catch (e) {
    console.error(`FAIL ${e.message}`);
    process.exit(1);
  }
}
