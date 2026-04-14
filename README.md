# fndiff

**Diff text. Ship patches. Zero dependencies.**

[![npm version](https://img.shields.io/npm/v/fndiff)](https://www.npmjs.com/package/fndiff)
[![bundle size](https://img.shields.io/bundlephobia/minzip/fndiff)](https://bundlephobia.com/package/fndiff)
[![license](https://img.shields.io/npm/l/fndiff)](https://github.com/fnrhombus/fndiff/blob/main/LICENSE)

```ts
import { diffLines, createPatch } from "fndiff";

const changes = diffLines(
  "the quick brown fox\njumps over\nthe lazy dog",
  "the quick red fox\njumps over\nthe happy dog",
);
// [
//   { type: "delete", value: "the quick brown fox", count: 1 },
//   { type: "insert", value: "the quick red fox", count: 1 },
//   { type: "equal",  value: "jumps over", count: 1 },
//   { type: "delete", value: "the lazy dog", count: 1 },
//   { type: "insert", value: "the happy dog", count: 1 },
// ]

const patch = createPatch("story.txt", oldText, newText);
// --- a/story.txt
// +++ b/story.txt
// @@ -1,3 +1,3 @@
// -the quick brown fox
// +the quick red fox
//  jumps over
// -the lazy dog
// +the happy dog
```

## The problem

The [`diff`](https://www.npmjs.com/package/diff) package has **7M+ weekly downloads** -- but it ships no native TypeScript types, has no ESM build, and its API carries decades of cruft.

`fndiff` is Myers diff done right:

- **Pure TypeScript** -- native `.d.ts` declarations, no `@types/` needed
- **ESM + CJS** dual publish -- works everywhere
- **Zero dependencies** -- nothing to audit
- **Myers algorithm** -- the same algorithm git uses, guaranteeing the shortest edit script

## Install

```bash
npm install fndiff
```

## API

### `diffLines(oldText, newText): DiffChange[]`

Line-level diff. Splits on `\n` and returns the shortest edit script.

```ts
import { diffLines } from "fndiff";

const changes = diffLines("line one\nline two", "line one\nline THREE");
// [
//   { type: "equal",  value: "line one", count: 1 },
//   { type: "delete", value: "line two", count: 1 },
//   { type: "insert", value: "line THREE", count: 1 },
// ]
```

### `diffWords(oldText, newText): DiffChange[]`

Word-level diff. Splits on word boundaries (preserving whitespace).

```ts
import { diffWords } from "fndiff";

const changes = diffWords("the quick fox", "the slow fox");
```

### `diffChars(oldText, newText): DiffChange[]`

Character-level diff.

```ts
import { diffChars } from "fndiff";

const changes = diffChars("abc", "aXc");
// [
//   { type: "equal",  value: "a", count: 1 },
//   { type: "delete", value: "b", count: 1 },
//   { type: "insert", value: "X", count: 1 },
//   { type: "equal",  value: "c", count: 1 },
// ]
```

### `createPatch(fileName, oldText, newText, options?): string`

Generate a unified diff patch (the format `git diff` produces).

```ts
import { createPatch } from "fndiff";

const patch = createPatch("file.ts", oldCode, newCode, { context: 3 });
```

**Options:**

| Option | Type | Default | Description |
|---|---|---|---|
| `context` | `number` | `3` | Lines of context around changes |
| `oldHeader` | `string` | `a/{fileName}` | Header for the old file |
| `newHeader` | `string` | `b/{fileName}` | Header for the new file |

### `applyPatch(oldText, patch): string`

Apply a unified diff patch to recover the new text.

```ts
import { createPatch, applyPatch } from "fndiff";

const patch = createPatch("file.ts", oldText, newText);
const recovered = applyPatch(oldText, patch);
// recovered === newText
```

### Types

```ts
interface DiffChange {
  type: "equal" | "insert" | "delete";
  value: string;
  count: number; // number of lines/words/chars
}

interface PatchOptions {
  context?: number;
  oldHeader?: string;
  newHeader?: string;
}
```

## Comparison

| Feature | fndiff | diff | jsdiff |
|---|---|---|---|
| Native TypeScript types | :white_check_mark: | :x: | :x: |
| ESM export | :white_check_mark: | :x: | :white_check_mark: |
| CJS export | :white_check_mark: | :white_check_mark: | :white_check_mark: |
| Zero dependencies | :white_check_mark: | :white_check_mark: | :white_check_mark: |
| Myers algorithm | :white_check_mark: | :white_check_mark: | :white_check_mark: |
| Unified diff patches | :white_check_mark: | :white_check_mark: | :white_check_mark: |
| Tree-shakeable | :white_check_mark: | :x: | :x: |
| Line/word/char diff | :white_check_mark: | :white_check_mark: | :white_check_mark: |

## Support

If `fndiff` saves you time, consider supporting development:

- [GitHub Sponsors](https://github.com/sponsors/fnrhombus)
- [Buy Me a Coffee](https://buymeacoffee.com/fnrhombus)

## License

MIT
