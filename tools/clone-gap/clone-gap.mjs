#!/usr/bin/env node
// Clone Gap — compare local links with Git's next commit, without staging files.
import { spawnSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { join, posix } from 'node:path';
import { parseArgs } from 'node:util';

const usage = [
  'Usage: node clone-gap.mjs [--json] [repository]',
  'Checks staged README.md, README.<locale>.md and SKILL.md files recursively.',
  'Defaults to the repository containing the current directory.',
  'Exit: 0 clean, 1 link issues, 2 usage or Git error.',
].join('\n');

function git(cwd, args, input) {
  const result = spawnSync('git', ['--no-optional-locks', ...args], {
    cwd, input, windowsHide: true, maxBuffer: 128 * 1024 * 1024,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString().trim() || 'Git failed');
  return result.stdout;
}

// git add -N creates an index entry indistinguishable from an empty file in ls-files.
// Compare the two cached views, so even an unstaged deletion cannot hide the flag.
function intentOnly(root) {
  const added = flag => git(root, [
    'diff', '--cached', '--name-only', '-z', '--no-ext-diff', '--no-renames', '--diff-filter=A', flag,
  ]).toString().split('\0');
  const all = new Set(added('--ita-visible-in-index'));
  for (const path of added('--ita-invisible-in-index')) all.delete(path);
  return all;
}

// Query by object ID, never by working-tree path. This also handles partial staging.
function readIndex(root) {
  const paths = new Map();
  const docs = new Map();
  const list = git(root, ['ls-files', '--stage', '-z']).toString();
  const pending = intentOnly(root);
  for (const row of list.split('\0')) {
    if (!row) continue;
    const tab = row.indexOf('\t');
    const [mode, oid, stage] = row.slice(0, tab).split(' ');
    const file = row.slice(tab + 1);
    if (stage !== '0') throw new Error('Resolve Git index conflicts before checking links.');
    if (pending.has(file)) continue;
    for (let p = file; p !== '.'; p = posix.dirname(p)) {
      const key = p.toLowerCase();
      if (!paths.has(key)) paths.set(key, new Set());
      paths.get(key).add(p);
    }
    if (mode.startsWith('100') && /^(?:readme(?:\.[\w-]+)?|skill)\.md$/i.test(posix.basename(file))) {
      docs.set(file, oid);
    }
  }
  return { paths, docs };
}

function readBlobs(root, docs) {
  const blobs = new Map();
  if (!docs.size) return blobs;
  const ids = [...new Set(docs.values())];
  const batch = git(root, ['cat-file', '--batch'], ids.join('\n') + '\n');
  let offset = 0;
  for (const id of ids) {
    const end = batch.indexOf(10, offset);
    const [oid, type, size] = batch.toString('ascii', offset, end).split(' ');
    if (id !== oid || type !== 'blob') throw new Error('Unable to read staged document ' + id);
    offset = end + 1;
    blobs.set(id, batch.toString('utf8', offset, offset + Number(size)));
    offset += Number(size) + 1;
  }
  return blobs;
}

// Common single-line Markdown destinations, reference definitions and HTML links.
// Keep line numbers intact when ignoring examples and comments.
function* links(text) {
  let fence = '';
  let comment = false;
  let line = 0;
  for (let source of text.split(/\r?\n/)) {
    line++;
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(source);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
      continue;
    }
    if (marker && !comment) {
      fence = marker[1];
      continue;
    }
    source = source.replace(/(\x60+).*?\1/g, ' ');
    let visible = '';
    while (source) {
      const index = source.indexOf(comment ? '-->' : '<!--');
      if (index === -1) {
        if (!comment) visible += source;
        break;
      }
      if (!comment) visible += source.slice(0, index) + ' ';
      source = source.slice(index + (comment ? 3 : 4));
      comment = !comment;
    }
    const pattern = /\]\(\s*(?:<([^>]+)>|((?:\\.|[^\\()\s]|\([^()]*\))+))(?:\s+["'][^"']*["'])?\s*\)|^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))|<(?:a|img|source|video|audio)\b[^>]*>/gi;
    for (const match of visible.matchAll(pattern)) {
      if (!match[0].startsWith('<')) {
        yield { line, url: match[1] ?? match[2] ?? match[3] ?? match[4] };
        continue;
      }
      for (const attr of match[0].matchAll(/\s(href|src|srcset|poster)\s*=\s*(["'])(.*?)\2/gi)) {
        if (attr[1].toLowerCase() === 'srcset') {
          if (/^\s*data:/i.test(attr[3])) continue;
          for (const item of attr[3].split(',')) yield { line, url: item.trim().split(/\s+/)[0] };
        } else {
          yield { line, url: attr[3] };
        }
      }
    }
  }
}

const absolutePath = Symbol('local path');

function resolveTarget(file, url) {
  let value = url.trim().split(/[?#]/, 1)[0];
  if (/^(?:[a-z]:[\\/]|file:|\\\\)/i.test(value)) return absolutePath;
  if (!value || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(value)) return null;
  value = value.replace(/\\([() ])/g, '$1').replaceAll('&amp;', '&');
  try { value = decodeURIComponent(value); } catch { /* A literal percent sign is valid in a filename. */ }
  const path = value.replaceAll('\\', '/');
  if (/^(?:[a-z]:|file:|\/\/)/i.test(path)) return absolutePath;
  const base = path.startsWith('/') ? '.' : posix.dirname(file);
  return posix.join(base, path).replace(/\/$/, '');
}

// Do not walk through a local symlink or probe outside the repository.
function onDisk(root, target) {
  let current = root;
  const parts = target.split('/');
  for (const [i, part] of parts.entries()) {
    current = join(current, part);
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (!stat || stat.isSymbolicLink()) return false;
    if (i < parts.length - 1 && !stat.isDirectory()) return false;
  }
  return true;
}

function scan(directory) {
  const root = git(directory, ['rev-parse', '--show-toplevel']).toString().replace(/\r?\n$/, '');
  const { paths, docs } = readIndex(root);
  const blobs = readBlobs(root, docs);
  const report = { documents: docs.size, checked: 0, issues: [] };
  for (const [file, oid] of docs) {
    for (const { line, url } of links(blobs.get(oid))) {
      const target = resolveTarget(file, url);
      if (!target) continue;
      report.checked++;
      if (target === absolutePath) {
        report.issues.push({ file, line, target: '<local path>', code: 'OUTSIDE' });
        continue;
      }
      const candidates = paths.get(target.toLowerCase());
      if (target === '.' || candidates?.has(target)) continue;
      const issue = { file, line, target };
      if (/^\.\.(?:\/|$)|^[a-z]:|^\.git(?:\/|$)|\0/i.test(target)) {
        issue.code = 'OUTSIDE';
      } else if (candidates) {
        issue.code = 'CASE';
        issue.suggestion = [...candidates][0];
      } else {
        issue.code = onDisk(root, target) ? 'LOCAL_ONLY' : 'MISSING';
      }
      report.issues.push(issue);
    }
  }
  return report;
}

function printReport({ documents, checked, issues }) {
  for (const item of issues) {
    const hint = item.suggestion ? ' -> ' + item.suggestion : '';
    const text = item.file + ':' + item.line + '  ' + item.code + '  ' + item.target + hint;
    console.log(text.replace(/[\x00-\x1f\x7f-\x9f]/g, '?'));
  }
  console.log('Documents: %d | Local links: %d | Issues: %d', documents, checked, issues.length);
}

try {
  const { values, positionals } = parseArgs({
    options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(usage);
  } else {
    if (positionals.length > 1) throw new Error(usage);
    const result = scan(positionals[0] ?? process.cwd());
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else printReport(result);
    process.exitCode = result.issues.length ? 1 : 0;
  }
} catch (error) {
  console.error('clone-gap: ' + error.message);
  process.exitCode = 2;
}
