import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./clone-gap.mjs', import.meta.url));

// A test started by a Git hook must never inherit the caller's index.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
env.GIT_CONFIG_GLOBAL = '/dev/null';
env.GIT_CONFIG_NOSYSTEM = '1';

function fixture(t) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'clone-gap-test-'));
  t.after(() => {
    assert.equal(realpathSync(root), root);
    rmSync(root, { recursive: true, maxRetries: 3 });
  });
  const options = { cwd: root, env, encoding: 'utf8' };
  const git = (...args) => execFileSync('git', args, options);
  git('init', '--quiet');

  function write(path, text = 'fixture') {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  function run(...args) {
    const result = spawnSync(process.execPath, [cli, ...args], options);
    if (result.error) throw result.error;
    return result;
  }

  function scan(expectedStatus, ...args) {
    const { status, stdout, stderr } = run('--json', ...args);
    assert.equal(status, expectedStatus, stderr || stdout);
    return JSON.parse(stdout);
  }

  return { root, git, write, run, scan };
}

test('resolves nested, localized and encoded links from each document', (t) => {
  const { root, write, git, scan } = fixture(t);
  write('docs/사진 1.png');
  write('skills/demo/SKILL.md', '![sample](../../docs/사진%201.png#preview)');
  write('readme.ko.md', '[demo](skills/demo/SKILL.md?raw=1#usage)');
  write('notes.md', '[out of scope](missing.md)');
  git('add', '--', 'docs/사진 1.png', 'skills/demo/SKILL.md', 'readme.ko.md', 'notes.md');

  const report = scan(0, join(root, 'skills'));
  assert.equal(report.documents, 2);
  assert.equal(report.checked, 2);
  assert.deepEqual(report.issues, []);
});

test('reports case mismatches, missing files and escapes with their line numbers', (t) => {
  const { write, git, scan } = fixture(t);
  write('icons/Star.png');
  write('guide/README.md', [
    '# Icons',
    '![icon](../icons/star.png)',
    '[manual](manual.md)',
    '[outside](../../outside.md)',
  ].join('\r\n'));
  git('add', '--', 'icons/Star.png', 'guide/README.md');

  const { issues } = scan(1);
  assert.deepEqual(issues.map(({ line, code }) => [line, code]), [
    [2, 'CASE'], [3, 'MISSING'], [4, 'OUTSIDE'],
  ]);
  assert.ok(issues.every(issue => issue.file === 'guide/README.md'));
  assert.equal(issues[0].target, 'icons/star.png');
  assert.equal(issues[0].suggestion, 'icons/Star.png');
  assert.equal(issues[1].target, 'guide/manual.md');
});

test('reads the staged document, leaves Git untouched and notices the next git add', (t) => {
  const { write, git, scan } = fixture(t);
  write('README.md', '![demo](demo.png)');
  write('demo.png');
  write('.gitignore', 'demo.png\n');
  git('add', '--', 'README.md', '.gitignore');
  write('README.md', '[unstaged edit](wrong.md)');

  const before = git('ls-files', '--stage');
  const { issues } = scan(1);
  assert.deepEqual(issues.map(i => [i.code, i.target]), [['LOCAL_ONLY', 'demo.png']]);
  assert.equal(git('ls-files', '--stage'), before);
  git('add', '--force', '--', 'demo.png');
  assert.deepEqual(scan(0).issues, []);
});

test('checks HTML image sources and skips anchors, external links and code examples', (t) => {
  const { write, git, scan } = fixture(t);
  write('README.md', [
    '[top](#top) [web](https://example.org/) [email](mailto:demo@example.org)',
    '`[example](inline.md)`',
    '```md',
    '![example](fenced.png)',
    '```',
    '<source srcset="dark.png">',
    '<img src="light.png" alt="Example">',
  ].join('\n'));
  git('add', '--', 'README.md');

  const { checked, issues } = scan(1);
  assert.equal(checked, 2);
  assert.deepEqual(issues.map(i => [i.line, i.target]), [[6, 'dark.png'], [7, 'light.png']]);
});

test('distinguishes a bad repository path from broken links', (t) => {
  const { root, run } = fixture(t);
  const result = run(join(root, 'does-not-exist'));
  assert.equal(result.status, 2);
  assert.ok(result.stderr.trim());
});

test('flags a staged deletion even if the target still exists on disk', (t) => {
  const { write, git, run, scan } = fixture(t);
  write('README.md', '[icon](icon.svg)');
  write('icon.svg');
  git('add', '--', 'README.md', 'icon.svg');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'Fixture');
  assert.equal(scan(0).checked, 1);
  git('rm', '--cached', '--', 'icon.svg');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /README\.md:1  LOCAL_ONLY  icon\.svg/);
});

test('an empty repository reports zero coverage and invalid arguments fail clearly', (t) => {
  const { run, scan } = fixture(t);
  assert.deepEqual(scan(0), { documents: 0, checked: 0, issues: [] });
  assert.equal(run('--help').status, 0);
  assert.equal(run('--not-an-option').status, 2);
});

test('an intent-to-add entry differs from a staged empty file', (t) => {
  const { write, git, scan } = fixture(t);
  write('README.md', '[next](next.md) [empty](empty.md)');
  write('next.md');
  write('empty.md', '');
  git('add', '--', 'README.md', 'empty.md');
  git('add', '-N', '--', 'next.md');
  assert.deepEqual(scan(1).issues.map(i => [i.code, i.target]), [['LOCAL_ONLY', 'next.md']]);
  git('add', '--', 'next.md');
  assert.equal(scan(0).checked, 2);
});

test('rejects machine-specific paths and keeps scanning past a file used as a folder', (t) => {
  const { write, git, scan } = fixture(t);
  write('guide.txt');
  write('README.md', [
    '[drive](D:/personal/local.md)',
    '[file](file:///home/private/data.png)',
    '[invalid](guide.txt/page.md)',
    '[works](guide.txt)',
  ].join('\n'));
  git('add', '--', 'guide.txt', 'README.md');
  const report = scan(1);
  assert.equal(report.checked, 4);
  assert.deepEqual(report.issues.map(i => i.code), ['OUTSIDE', 'OUTSIDE', 'MISSING']);
  assert.doesNotMatch(JSON.stringify(report), /personal|private/);
});

test('recognizes directory links, image variants and common Markdown syntax', (t) => {
  const { write, git, scan } = fixture(t);
  write('pics/example (1).png');
  write('pics/cover.png');
  write('docs/README.md', [
    '[see](/pics/) [a](<../pics/example (1).png> "Title")',
    '[cover]: ../pics/cover.png',
    '<source srcset="../pics/cover.png 1x, ../pics/large.png 2x">',
    '<!-- [hidden](no.md)',
    '![not visible](hidden.png) -->',
    '~~~md',
    '[example](example.md)',
    '~~~',
  ].join('\n'));
  git('add', '--', 'docs/README.md', 'pics');
  const result = scan(1);
  assert.equal(result.checked, 5);
  assert.deepEqual(result.issues.map(i => i.target), ['pics/large.png']);
});
