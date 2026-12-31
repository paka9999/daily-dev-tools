# Josa Preview

[한국어](README.md) · [Catalog](../../README.md) · [Source](josa-preview.mjs) · [Sample JSON](example.json)

A Korean sentence can sound right for 지민 and wrong for 민수. This read-only CLI previews a JSON message with both names and flags fixed Korean particles that depend on the last syllable.

| Role | Final consonant (지민) | Vowel (민수) |
| --- | --- | --- |
| Subject | 지민이 | 민수가 |
| Topic | 지민은 | 민수는 |
| Object | 지민을 | 민수를 |

## Try it

Run these commands from this directory with Node.js 22+. The [script](josa-preview.mjs) has no npm dependencies.

```sh
node josa-preview.mjs example.json
```

The first message produces these two previews.

```text
FIX  /lobby/join  민수이 접속했습니다. → 민수가 접속했습니다.
OK  /lobby/join  지민이 접속했습니다.
```

The example has three fixed particles and yields six previews, three mismatches and exit code `1`. Run `node josa-preview.mjs --name 지민 example.json` to see all three messages pass with exit code `0`.

**Each suggestion applies to one rendered name.** Substituting a different fixed particle would break the other name. Select the particle at runtime or, where an honorific fits, use a stable suffix as in `{name} 님이 접속했습니다.`.

## Check your own file

```sh
node josa-preview.mjs --json --key player --name 하늘 --name 보라 messages.json
```

- Supply a UTF-8 JSON file, or `-` for stdin. Strings in nested objects and arrays are included.
- `--key player` selects `{player}`. The default is `{name}`. Check one placeholder per run.
- Repeat `--name` to replace the default samples. Use Hangul syllables only.
- In JSON mode, `checked` counts particle positions and `issues` counts mismatches across all samples. Each preview contains a JSON Pointer `path` (empty for the root), `name`, `rendered`, `suggested` and `changes`. A change’s `occurrence` is the one-based position among checked particles in that string.

Exit codes are `0` for no mismatches, `1` for at least one mismatch and `2` for argument, file or JSON errors. A scan with no matching particles returns `0` too. Check `checked` for coverage.

## Scope

A fixed particle must immediately follow the placeholder and end at whitespace, common punctuation or the end of the string. Longer endings and alternate forms such as `{name}이랑`, `{name}이(가)`, `{name}은/는`, `{{name}}이` and `{name} 님이` are skipped. The tool does not infer how to pronounce numbers or Latin names, or check general grammar. Output includes the full matched sentences.

Run the [tests](josa-preview.test.mjs) with `node --test josa-preview.test.mjs`.
