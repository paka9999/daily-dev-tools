import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./handoff.mjs', import.meta.url));
const example = fileURLToPath(new URL('../example.json', import.meta.url));
const note = { goal: 'Search the cache', open: 'Empty query?', next: 'Check for all rows' };

function run(input, args = ['-']) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8', input: typeof input === 'string' ? input : JSON.stringify(input),
  });
  if (result.error) throw result.error;
  return result;
}

function lines(input, args) {
  const result = run(input, args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const rows = result.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, 5);
  return rows;
}

test('the sample separates a current build from an earlier test result', () => {
  const before = readFileSync(example);
  const rows = lines('', [example]);
  assert.match(rows[1], /src\/search.ts.*test\/search.test.ts/);
  assert.match(rows[2], /npm run build.*종료 0.*node --test.*미확인/);
  assert.deepEqual(readFileSync(example), before);
});

test('no recorded files or runs gives an explicit unknown in English', () => {
  const rows = lines(note, ['--lang', 'en', '-']);
  assert.match(rows[1], /unknown/i);
  assert.match(rows[2], /unverified/i);
  assert.ok(rows[4].endsWith(note.next));
});

test('a planned command, an undated result and a stale result cannot establish a pass', () => {
  for (const check of [{}, { current: true }, { exitCode: 0 }, { current: false, exitCode: 0 }]) {
    const rows = lines({ ...note, checks: [{ command: 'test', ...check }] });
    assert.match(rows[2], /미확인/);
    assert.doesNotMatch(rows[2], /성공|통과/);
  }
});

test('current and earlier failures stay distinguishable, and commands remain inert text', () => {
  const checks = [
    { command: 'node --unknown-option', current: true, exitCode: 7 },
    { command: 'integration', current: false, exitCode: 1 },
  ];
  const rows = lines({ ...note, checks }, ['--lang', 'en', '-']);
  assert.match(rows[2], /node --unknown-option.*exit 7.*integration.*exit 1.*unverified/i);
});

test('pasted multiline text cannot append a sixth line', () => {
  const rows = lines({ ...note, goal: 'Search\n  the cache', open: 'Empty\u2028query?', next: 'Try\r\nit' });
  assert.ok(rows[0].endsWith('Search the cache'));
  assert.ok(rows[3].endsWith('Empty query?'));
  assert.ok(rows[4].endsWith('Try it'));
});

test('invalid path and evidence fields fail without producing a partial handoff', () => {
  for (const bad of [
    { files: [{ path: '../outside', change: 'edit' }] },
    { files: [{ path: '/absolute', change: 'edit' }] },
    { checks: [{ command: 'test', current: 'true', exitCode: 0 }] },
    { checks: [{ command: 'test', current: true, exitCode: '0' }] },
    { checks: [{ command: 'test', current: true, exitCode: -1 }] },
    { open: '\u0000' },
    { next: ' ' },
  ]) {
    const result = run({ ...note, ...bad });
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.trim());
  }
});

test('malformed input is never echoed and unsupported switches fail', () => {
  const result = run('{"sample-private-text":}');
  assert.equal(result.status, 2);
  assert.doesNotMatch(result.stderr, /sample-private-text/);
  assert.equal(run(note, ['--lang', 'other', '-']).status, 2);
  assert.equal(run('', ['--help']).status, 0);
});
