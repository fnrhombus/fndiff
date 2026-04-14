import { diffLines } from "./diff.js";
import type { DiffChange, PatchOptions } from "./types.js";

/**
 * Create a unified diff patch string.
 */
export function createPatch(
  fileName: string,
  oldText: string,
  newText: string,
  options?: PatchOptions,
): string {
  const contextLines = options?.context ?? 3;
  const oldHeader = options?.oldHeader ?? `a/${fileName}`;
  const newHeader = options?.newHeader ?? `b/${fileName}`;

  const changes = diffLines(oldText, newText);

  // If texts are identical, return empty patch
  if (changes.length === 1 && changes[0].type === "equal") {
    return "";
  }

  // Expand changes into per-line entries
  const lines = expandToLines(changes);

  // Group into hunks
  const hunks = buildHunks(lines, contextLines);

  // Format output
  const out: string[] = [];
  out.push(`--- ${oldHeader}`);
  out.push(`+++ ${newHeader}`);

  for (const hunk of hunks) {
    out.push(formatHunkHeader(hunk));
    for (const line of hunk.lines) {
      out.push(line.text);
    }
  }

  return out.join("\n") + "\n";
}

/**
 * Apply a unified diff patch to the old text, producing the new text.
 */
export function applyPatch(oldText: string, patch: string): string {
  const patchLines = patch.split("\n");
  const oldLines = oldText.length === 0 ? [] : oldText.split("\n");
  const result: string[] = [];

  let oldIdx = 0;
  let i = 0;

  // Skip file headers
  while (i < patchLines.length && !patchLines[i].startsWith("@@")) {
    i++;
  }

  while (i < patchLines.length) {
    const line = patchLines[i];

    if (line.startsWith("@@")) {
      // Parse hunk header: @@ -oldStart,oldCount +newStart,newCount @@
      const match = line.match(/@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
      if (!match) {
        throw new Error(`Invalid hunk header: ${line}`);
      }
      const oldStart = parseInt(match[1], 10);

      // Copy lines before this hunk
      while (oldIdx < oldStart - 1) {
        result.push(oldLines[oldIdx]);
        oldIdx++;
      }

      i++;
      continue;
    }

    if (line.startsWith(" ")) {
      // Context line
      result.push(oldLines[oldIdx]);
      oldIdx++;
      i++;
    } else if (line.startsWith("-")) {
      // Deletion — skip old line
      oldIdx++;
      i++;
    } else if (line.startsWith("+")) {
      // Insertion — add new content
      result.push(line.slice(1));
      i++;
    } else if (line === "") {
      // Could be end of patch or empty context line
      i++;
    } else {
      i++;
    }
  }

  // Copy remaining old lines
  while (oldIdx < oldLines.length) {
    result.push(oldLines[oldIdx]);
    oldIdx++;
  }

  return result.join("\n");
}

// --- Internal helpers ---

interface PatchLine {
  type: "context" | "insert" | "delete";
  text: string;
  oldLineNo: number; // -1 for inserts
  newLineNo: number; // -1 for deletes
}

interface Hunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: PatchLine[];
}

function expandToLines(changes: DiffChange[]): PatchLine[] {
  const lines: PatchLine[] = [];
  let oldLine = 1;
  let newLine = 1;

  for (const change of changes) {
    const parts = change.value.split("\n");
    // If the value ends with \n, split produces a trailing empty string — skip it
    // But for diff purposes, each element from split is a line
    for (const part of parts) {
      switch (change.type) {
        case "equal":
          lines.push({
            type: "context",
            text: ` ${part}`,
            oldLineNo: oldLine++,
            newLineNo: newLine++,
          });
          break;
        case "delete":
          lines.push({
            type: "delete",
            text: `-${part}`,
            oldLineNo: oldLine++,
            newLineNo: -1,
          });
          break;
        case "insert":
          lines.push({
            type: "insert",
            text: `+${part}`,
            oldLineNo: -1,
            newLineNo: newLine++,
          });
          break;
      }
    }
  }

  return lines;
}

function buildHunks(lines: PatchLine[], contextLines: number): Hunk[] {
  // Find ranges of changed lines, then expand with context
  const changeIndices: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].type !== "context") {
      changeIndices.push(i);
    }
  }

  if (changeIndices.length === 0) return [];

  // Group changes into hunks (merge if context overlaps)
  const groups: Array<{ start: number; end: number }> = [];
  let groupStart = changeIndices[0];
  let groupEnd = changeIndices[0];

  for (let i = 1; i < changeIndices.length; i++) {
    if (changeIndices[i] - groupEnd <= contextLines * 2 + 1) {
      groupEnd = changeIndices[i];
    } else {
      groups.push({ start: groupStart, end: groupEnd });
      groupStart = changeIndices[i];
      groupEnd = changeIndices[i];
    }
  }
  groups.push({ start: groupStart, end: groupEnd });

  // Build hunks with context
  return groups.map((group) => {
    const hunkStart = Math.max(0, group.start - contextLines);
    const hunkEnd = Math.min(lines.length - 1, group.end + contextLines);
    const hunkLines = lines.slice(hunkStart, hunkEnd + 1);

    let oldStart = Infinity;
    let newStart = Infinity;
    let oldCount = 0;
    let newCount = 0;

    for (const line of hunkLines) {
      if (line.type === "context") {
        if (line.oldLineNo < oldStart) oldStart = line.oldLineNo;
        if (line.newLineNo < newStart) newStart = line.newLineNo;
        oldCount++;
        newCount++;
      } else if (line.type === "delete") {
        if (line.oldLineNo < oldStart) oldStart = line.oldLineNo;
        oldCount++;
      } else {
        if (line.newLineNo < newStart) newStart = line.newLineNo;
        newCount++;
      }
    }

    // If no old lines found, start at 0
    if (oldStart === Infinity) oldStart = 0;
    if (newStart === Infinity) newStart = 0;

    return { oldStart, oldCount, newStart, newCount, lines: hunkLines };
  });
}

function formatHunkHeader(hunk: Hunk): string {
  const oldPart =
    hunk.oldCount === 1
      ? `-${hunk.oldStart}`
      : `-${hunk.oldStart},${hunk.oldCount}`;
  const newPart =
    hunk.newCount === 1
      ? `+${hunk.newStart}`
      : `+${hunk.newStart},${hunk.newCount}`;
  return `@@ ${oldPart} ${newPart} @@`;
}
