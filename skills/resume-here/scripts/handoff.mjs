#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage = 'Usage: node scripts/handoff.mjs [--lang ko|en] <note.json | ->';
const languages = {
  ko: {
    titles: ['목표', '파일', '검증', '남은 의문', '다음 행동'],
    unknown: '미확인', unverified: '현재 미확인', exit: '종료', earlier: '이전', undated: '시점 미상',
  },
  en: {
    titles: ['Goal', 'Files', 'Checks', 'Open', 'Next'],
    unknown: 'Unknown', unverified: 'Unverified', exit: 'exit', earlier: 'previous', undated: 'undated',
  },
};

function oneLine(value, field) {
  const text = typeof value === 'string' ? value.replace(/[\s\x00-\x1f\x7f-\x9f]+/gu, ' ').trim() : '';
  if (!text) throw new Error('Missing text for ' + field);
  return text;
}

function fileSummary(file) {
  const path = file?.path;
  if (typeof path !== 'string' || !path.trim() || path !== path.trim() ||
      /^(?:[a-z]:|[~/])|[\\\p{Cc}\p{Zl}\p{Zp}]|(?:^|\/)\.\.(?:\/|$)/iu.test(path)) {
    throw new Error('Use repository-relative file paths with forward slashes.');
  }
  return path + ' (' + oneLine(file.change, 'change') + ')';
}

// Only an explicit current flag and a recorded result describe this revision.
function checkSummary(check, lang) {
  const command = oneLine(check?.command, 'command');
  const { current, exitCode } = check;
  if (current !== undefined && typeof current !== 'boolean') {
    throw new Error('current must be a boolean when provided.');
  }
  if (exitCode === undefined) return command + ' → ' + lang.unverified;
  if (!Number.isSafeInteger(exitCode) || exitCode < 0) {
    throw new Error('exitCode must be a non-negative integer.');
  }
  const result = lang.exit + ' ' + exitCode;
  if (current === true) return command + ' → ' + result;
  const timing = current === false ? lang.earlier : lang.undated;
  return command + ' → ' + timing + ' ' + result + ', ' + lang.unverified;
}

function format(note, lang) {
  if (!note || typeof note !== 'object' || Array.isArray(note)) throw new Error('Expected a JSON object.');
  const { goal, files = [], checks = [], open, next } = note;
  if (!Array.isArray(files) || !Array.isArray(checks)) throw new Error('files and checks must be arrays.');
  const rows = [
    oneLine(goal, 'goal'),
    files.map(fileSummary).join(' · ') || lang.unknown,
    checks.map(check => checkSummary(check, lang)).join(' · ') || lang.unverified,
    oneLine(open, 'open'),
    oneLine(next, 'next'),
  ];
  return rows.map((row, i) => '- **' + lang.titles[i] + '** ' + row).join('\n');
}

function main() {
  const { values, positionals } = parseArgs({
    options: { lang: { type: 'string', default: 'ko' }, help: { type: 'boolean', short: 'h' } },
    allowPositionals: true,
  });
  if (values.help) return console.log(usage);
  if (positionals.length !== 1 || !Object.hasOwn(languages, values.lang)) throw new Error(usage);
  let note;
  try {
    const input = readFileSync(positionals[0] === '-' ? 0 : positionals[0]);
    note = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(input));
  } catch {
    throw new Error('Provide a readable UTF-8 JSON file or pipe JSON to stdin with -.');
  }
  console.log(format(note, languages[values.lang]));
}

try {
  main();
} catch (error) {
  console.error('resume-here: ' + error.message);
  process.exitCode = 2;
}
