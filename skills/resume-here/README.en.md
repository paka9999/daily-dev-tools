# Resume Here

[한국어](README.md) · [Catalog](../../README.md) · [Skill instructions](SKILL.md)

Give a new chat or teammate a five-line coding handoff. The skill separates current observations from previous test runs so the next person knows what to check first.

## In a conversation

Use `$resume-here` if your agent already recognizes the skill. If you just cloned the repository, point the agent to [SKILL.md](SKILL.md) directly. This workflow needs no Node.js installation.

> Follow skills/resume-here/SKILL.md. Turn my notes and the current search changes into a handoff for a new chat. The build succeeded today. I last ran tests before editing the search code.

Example based on a [fictional work log](example.json)

- **Goal** Keep product search working offline.
- **Files** src/search.ts trims the query. test/search.test.ts adds a whitespace case.
- **Checks** npm run build exited 0. The earlier node --test exited 0. Current tests are unverified.
- **Open** Does a whitespace-only search return all cached products?
- **Next** Search for a space offline and compare the result count with the cached count.

| Request | When to use this skill |
| --- | --- |
| “Summarize the changes and remaining checks for my teammate.” | Use it. Mark checks without evidence as unverified. |
| “Resume debugging and fix yesterday’s failing search test.” | Skip it. The user wants a code change. |
| “Write customer-facing release notes.” | Skip it. The audience and purpose are different. |

## Format an existing JSON note

The optional [formatter](scripts/handoff.mjs) uses Node.js 22+ with no additional packages. It reads only the supplied JSON. Commands in the note are inert text. Remove private paths and sensitive information before sharing the output.

Run these commands in this directory. The sample is in Korean. The language flag changes labels and status messages only.

```sh
node scripts/handoff.mjs --lang en example.json
node --test scripts/handoff.test.mjs
```

- Supply nonempty strings for `goal`, `open` and `next`. Line breaks collapse to spaces.
- Optional `files` entries contain a repository-relative `path` with forward slashes and a `change` summary. Missing files are marked unknown.
- Optional `checks` entries contain a `command`. Include a numeric `exitCode` only when observed. Set `current` to true only for the current changes. Older or undated results retain their exit codes, with the current state marked unverified. A missing run is also unverified.
- Use `-` for stdin and `--lang ko` for the default Korean labels. Exit code `0` means the note was formatted, even if it describes a failed check. Invalid input returns `2`.

The [tests](scripts/handoff.test.mjs) exercise the formatter. They cannot establish whether an agent selects the skill automatically or whether the supplied evidence is true.
