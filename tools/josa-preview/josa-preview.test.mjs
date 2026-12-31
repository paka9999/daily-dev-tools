import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./josa-preview.mjs', import.meta.url));
const example = fileURLToPath(new URL('./example.json', import.meta.url));

function run(args, input = '') {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

function scan(data, expectedStatus, ...options) {
  const result = run(['--json', ...options, '-'], JSON.stringify(data));
  assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

test('previews both endings and each of the six fixed particles', () => {
  const endings = [' 왔어요.', ' 준비 중입니다.', ' 초대했어요.'];
  const data = [...'이가은는을를'].map((p, i) => '{name}' + p + endings[Math.floor(i / 2)]);
  const { checked, issues, previews } = scan(data, 1);
  assert.equal(checked, 6);
  assert.equal(issues, 6);
  assert.equal(previews.length, 12);
  for (const [i, pair] of ['가이', '가이', '는은', '는은', '를을', '를을'].entries()) {
    const rows = previews.filter(row => row.path === '/' + i);
    const ending = endings[Math.floor(i / 2)];
    assert.deepEqual(rows.map(row => row.suggested), ['민수' + pair[0] + ending, '지민' + pair[1] + ending]);
    assert.equal(rows.filter(row => row.rendered === row.suggested).length, 1);
  }
});

test('reports JSON Pointer paths and repeated particles in order', () => {
  const data = { 'a/b~c': [false, null, 42, '{name}은 {name}을… {name}이?'] };
  const { checked, issues, previews } = scan(data, 1, '--name', '하루');
  assert.equal(checked, 3);
  assert.equal(issues, 3);
  assert.equal(previews[0].path, '/a~1b~0c/3');
  assert.equal(previews[0].rendered, '하루은 하루을… 하루이?');
  assert.equal(previews[0].suggested, '하루는 하루를… 하루가?');
  assert.deepEqual(previews[0].changes.map(c => [c.from, c.to]), [['은', '는'], ['을', '를'], ['이', '가']]);
});

test('skips unrelated endings, combined forms, other syntaxes and static text', () => {
  const examples = [
    '{name}입니다', '{name}이랑', '{name}이세요', '{name}님이', '{name}에게',
    '{name}이(가)', '{name}은/는', '{name}을(를)', '{{name}}이', '$' + '{name}이',
    '{user}이', '민수이', '{name} 이', '{name}가족', '{name}은혜',
  ];
  const result = scan(examples, 0);
  assert.equal(result.checked, 0);
  assert.deepEqual(result.previews, []);
});

test('handles custom keys, decomposed Hangul and repeated sample names', () => {
  const result = scan('{player}가 왔어요! {name}이', 1,
    '--key', 'player', '--name', '보라'.normalize('NFD'), '--name', '하늘');
  assert.equal(result.checked, 1);
  assert.equal(result.previews[0].path, '');
  assert.deepEqual(result.previews.map(row => row.suggested), ['보라가 왔어요! {name}이', '하늘이 왔어요! {name}이']);
});

test('a sample ending in a final consonant passes the example without modifying it', () => {
  const before = readFileSync(example);
  const good = run(['--name', '지민', example]);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /지민이 접속했습니다/);
  const both = run([example]);
  assert.equal(both.status, 1);
  assert.match(both.stdout, /민수이 접속했습니다\. → 민수가 접속했습니다\./);
  assert.deepEqual(readFileSync(example), before);
});

test('accepts a UTF-8 BOM and reports end-of-string particles', () => {
  const result = run(['--json', '-'], '\uFEFF{"message":"{name}를"}');
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).previews[1].suggested, '지민을');
});

test('renders bare slots but counts only fixed particles, keeping other fields intact', () => {
  const row = scan('안녕, {name}! {name}이 {item}을 찾았어요.', 1, '--name', '나리');
  assert.equal(row.checked, 1);
  assert.equal(row.previews[0].suggested, '안녕, 나리! 나리가 {item}을 찾았어요.');
  assert.equal(row.previews[0].changes[0].occurrence, 1);
});

test('text output keeps each preview on one line', () => {
  const result = run(['--name', '지민', '-'], JSON.stringify('공지\n{name}이 왔어요.'));
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim().split('\n').length, 2);
});

test('distinguishes invalid input and usage from particle findings', () => {
  for (const args of [[], ['--name', 'Alex', '-'], ['--name', '', '-'], ['--key', 'a.*', '-'], ['--bad'], [cli + '.missing']]) {
    const result = run(args, '{"welcome":"{name}이"}');
    assert.equal(result.status, 2);
    assert.ok(result.stderr.trim());
    assert.equal(result.stdout, '');
  }
  const broken = run(['--json', '-'], '{"private-example":}');
  assert.equal(broken.status, 2);
  assert.doesNotMatch(broken.stderr, /private-example/);
  assert.equal(run(['--help']).status, 0);
});
