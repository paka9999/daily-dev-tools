#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage = [
  'Usage: node josa-preview.mjs [--json] [--key name] [--name 민수 ...] <file.json | ->',
  'Preview fixed Korean particles after a {name} placeholder in JSON strings.',
  'Use - for stdin. Repeat --name to replace the two samples 민수 and 지민.',
  'Exit: 0 no mismatch, 1 mismatch found, 2 invalid arguments or input.',
].join('\n');

// The first syllable in each pair follows a final consonant, the second a vowel.
const pairs = ['이가', '은는', '을를'];

function* messages(value, path = '') {
  if (typeof value === 'string') {
    yield { path, text: value };
  } else if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      // JSON Pointer distinguishes a nested key from a literal slash in a key.
      const segment = key.replaceAll('~', '~0').replaceAll('/', '~1');
      yield* messages(child, path + '/' + segment);
    }
  }
}

function preview(data, key, names) {
  const report = { key, names, checked: 0, issues: 0, previews: [] };
  // Only count a stand-alone particle. Skip longer endings (이랑) and
  // paired forms (이(가), 은/는). Keep bare slots for the full sentence preview.
  const slot = /(?<![$\\{])\{([\p{L}_][\p{L}\p{N}_]*)\}(?!\})(?:([이가은는을를])(?=$|[\s.,!?…。，！？:;”’"'»)\]」』]))?/gu;

  for (const { path, text } of messages(data)) {
    const matches = [...text.matchAll(slot)].filter(match => match[1] === key);
    const count = matches.filter(match => match[2]).length;
    if (!count) continue;
    report.checked += count;

    for (const name of names) {
      // Precomposed Hangul syllables have 28 possible final slots, including none.
      const hasFinal = (name.charCodeAt(name.length - 1) - 0xac00) % 28 !== 0;
      const changes = [];
      let rendered = '';
      let suggested = '';
      let cursor = 0;
      let occurrence = 0;
      for (const match of matches) {
        const prefix = text.slice(cursor, match.index) + name;
        cursor = match.index + match[0].length;
        rendered += prefix;
        suggested += prefix;
        const from = match[2];
        if (!from) continue;
        occurrence++;
        const pair = pairs.find(pair => pair.includes(from));
        const to = pair[hasFinal ? 0 : 1];
        rendered += from;
        suggested += to;
        if (from !== to) changes.push({ occurrence, from, to });
      }
      rendered += text.slice(cursor);
      suggested += text.slice(cursor);
      report.issues += changes.length;
      report.previews.push({ path, name, rendered, suggested, changes });
    }
  }
  return report;
}

function printReport({ checked, issues, previews }) {
  for (const { path, rendered, suggested, changes } of previews) {
    const status = changes.length ? 'FIX' : 'OK';
    const correction = changes.length ? ' → ' + suggested : '';
    const line = status + '  ' + (path || '(root)') + '  ' + rendered + correction;
    console.log(line.replace(/[\x00-\x1f\x7f-\x9f]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')));
  }
  console.log('Particles: %d | Previews: %d | Mismatches: %d', checked, previews.length, issues);
}

function main() {
  const { values, positionals } = parseArgs({
    options: {
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      key: { type: 'string', default: 'name' },
      name: { type: 'string', multiple: true },
    },
    allowPositionals: true,
  });
  if (values.help) return console.log(usage);
  if (positionals.length !== 1) throw new Error(usage);
  if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(values.key)) throw new Error('Expected a simple --key such as player.');
  const names = (values.name ?? ['민수', '지민']).map(s => s.normalize('NFC'));
  if (names.some(s => !/^[가-힣]+$/u.test(s))) throw new Error('Use Hangul syllables for --name, e.g. 지민.');

  const bytes = readFileSync(positionals[0] === '-' ? 0 : positionals[0]);
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new Error('Expected valid UTF-8 JSON.');
  }

  const report = preview(data, values.key, names);
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
  process.exitCode = report.issues ? 1 : 0;
}

try {
  main();
} catch (error) {
  console.error('josa-preview: ' + error.message);
  process.exitCode = 2;
}
