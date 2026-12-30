# Clone Gap

[한국어](README.md) · [Catalog](../../README.md) · [Source](clone-gap.mjs)

A screenshot works on your machine. Will someone who clones the next commit see it? Clone Gap checks links against **the Git index**, including partially staged documents. It never edits or stages files.

```text
README.md:12  LOCAL_ONLY  docs/demo.png
SKILL.md:7  CASE  scripts/Run.js -> scripts/run.js
SKILL.md:14  MISSING  templates/a.md
Documents: 2 | Local links: 3 | Issues: 3
```

## Run

Use Git and Node.js 22+. The single [script](clone-gap.mjs) has no npm dependencies. From the root of this collection, run either command.

```sh
node tools/clone-gap/clone-gap.mjs
node tools/clone-gap/clone-gap.mjs --json "../my-project"
```

The default is the entire repository containing the current directory. Stage your document changes first. The JSON report contains `documents`, `checked` and `issues`. Each issue includes its source file, line number, repository-relative target and code. Case mismatches also include a suggested spelling.

| Code | What to do |
| --- | --- |
| `LOCAL_ONLY` | A target exists locally. Check whether it belongs in the repository before staging it. |
| `CASE` | Use the spelling shown after the arrow, including directory names. |
| `MISSING` | Check the path relative to the document’s directory. |
| `OUTSIDE` | Replace paths outside the repository with portable links. Windows drive paths and file URLs are redacted. |

Exit codes are `0` for a clean scan, `1` for link issues and `2` for usage or Git errors. A scan with zero documents also returns `0`. Check the document count if your pipeline requires coverage.

## Reproduce a local-only link

In an empty temporary directory, substitute the path to your copy of the script.

```sh
git init
echo "[Example](demo.md)" > README.md
echo "Example" > demo.md
git add -- README.md
node path/to/clone-gap.mjs
# README.md:1  LOCAL_ONLY  demo.md
git add -- demo.md
node path/to/clone-gap.mjs
# Documents: 1 | Local links: 1 | Issues: 0
```

## Scope

- Recursively checks README.md, localized files such as README.ko.md and SKILL.md, case-insensitively. Intent-to-add entries (`git add -N`) are excluded.
- Covers common single-line Markdown links, images, reference definitions and quoted HTML links and image sources. Paths starting with `/` resolve from the repository root. Handles directories, percent encoding, queries and fragments.
- Skips external URLs, anchor-only links, fenced examples and inline code. It does not verify headings, symlink destinations or submodule contents. Complex nesting and multiline markup may be missed.
- Run `node --test clone-gap.test.mjs` from this folder to execute the [integration suite](clone-gap.test.mjs) in disposable Git repositories.
