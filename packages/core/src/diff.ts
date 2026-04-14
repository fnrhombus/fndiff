import { myers, hashEq } from "./myers.js";
import type { DiffChange } from "./types.js";

/**
 * Compute a line-level diff between two texts.
 */
export function diffLines(oldText: string, newText: string): DiffChange[] {
  if (oldText === newText) {
    return oldText.length === 0
      ? []
      : [{ type: "equal", value: oldText, count: splitLines(oldText).length }];
  }
  if (oldText.length === 0) {
    return [{ type: "insert", value: newText, count: splitLines(newText).length }];
  }
  if (newText.length === 0) {
    return [{ type: "delete", value: oldText, count: splitLines(oldText).length }];
  }

  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const ops = myers(oldLines, newLines, hashEq);
  return compactOps(ops, oldLines, newLines, (lines) => lines.join("\n"));
}

/**
 * Compute a word-level diff between two texts.
 */
export function diffWords(oldText: string, newText: string): DiffChange[] {
  if (oldText === newText) {
    return oldText.length === 0
      ? []
      : [{ type: "equal", value: oldText, count: splitWords(oldText).length }];
  }
  if (oldText.length === 0) {
    return [{ type: "insert", value: newText, count: splitWords(newText).length }];
  }
  if (newText.length === 0) {
    return [{ type: "delete", value: oldText, count: splitWords(oldText).length }];
  }

  const oldTokens = splitWords(oldText);
  const newTokens = splitWords(newText);
  const ops = myers(oldTokens, newTokens);
  return compactOps(ops, oldTokens, newTokens, (tokens) => tokens.join(""));
}

/**
 * Compute a character-level diff between two texts.
 */
export function diffChars(oldText: string, newText: string): DiffChange[] {
  if (oldText === newText) {
    return oldText.length === 0
      ? []
      : [{ type: "equal", value: oldText, count: oldText.length }];
  }
  if (oldText.length === 0) {
    return [{ type: "insert", value: newText, count: newText.length }];
  }
  if (newText.length === 0) {
    return [{ type: "delete", value: oldText, count: oldText.length }];
  }

  const oldChars = [...oldText];
  const newChars = [...newText];
  const ops = myers(oldChars, newChars);
  return compactOps(ops, oldChars, newChars, (chars) => chars.join(""));
}

/**
 * Split text into lines, preserving the line content without the separator.
 */
function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  return text.split("\n");
}

/**
 * Split text into word tokens (words and whitespace/punctuation runs).
 * Keeps whitespace as separate tokens so the reconstructed text is faithful.
 */
function splitWords(text: string): string[] {
  if (text.length === 0) return [];
  return text.match(/\S+|\s+/g) ?? [];
}

/**
 * Compact raw Myers operations into DiffChange[] by merging consecutive
 * operations of the same type.
 */
function compactOps<T>(
  ops: Array<{ op: 0 | 1 | -1; oldIdx: number; newIdx: number }>,
  oldSeq: readonly T[],
  newSeq: readonly T[],
  join: (items: T[]) => string,
): DiffChange[] {
  const changes: DiffChange[] = [];
  let currentType: DiffChange["type"] | null = null;
  let currentItems: T[] = [];

  const flush = () => {
    if (currentType !== null && currentItems.length > 0) {
      changes.push({
        type: currentType,
        value: join(currentItems),
        count: currentItems.length,
      });
    }
    currentItems = [];
  };

  for (const { op, oldIdx, newIdx } of ops) {
    const type: DiffChange["type"] = op === 0 ? "equal" : op === 1 ? "insert" : "delete";
    const item = op === 1 ? newSeq[newIdx] : oldSeq[oldIdx];

    if (type !== currentType) {
      flush();
      currentType = type;
    }
    currentItems.push(item);
  }
  flush();

  return changes;
}
