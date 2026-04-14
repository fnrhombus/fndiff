import { describe, it, expect } from "vitest";
import { diffLines, diffWords, diffChars, createPatch, applyPatch } from "fndiff";
import type { DiffChange } from "fndiff";

describe("diffLines", () => {
  it("detects basic insertions", () => {
    const result = diffLines("a\nb", "a\nb\nc");
    expect(result).toEqual([
      { type: "equal", value: "a\nb", count: 2 },
      { type: "insert", value: "c", count: 1 },
    ]);
  });

  it("detects basic deletions", () => {
    const result = diffLines("a\nb\nc", "a\nc");
    expect(result).toEqual([
      { type: "equal", value: "a", count: 1 },
      { type: "delete", value: "b", count: 1 },
      { type: "equal", value: "c", count: 1 },
    ]);
  });

  it("detects modifications (delete + insert)", () => {
    const result = diffLines("a\nold\nc", "a\nnew\nc");
    expect(result).toEqual([
      { type: "equal", value: "a", count: 1 },
      { type: "delete", value: "old", count: 1 },
      { type: "insert", value: "new", count: 1 },
      { type: "equal", value: "c", count: 1 },
    ]);
  });

  it("handles multiple changes", () => {
    const result = diffLines("a\nb\nc\nd\ne", "a\nX\nc\nY\ne");
    expect(result.filter((c) => c.type !== "equal")).toHaveLength(4);
    // Should have delete b, insert X, delete d, insert Y
    const nonEqual = result.filter((c) => c.type !== "equal");
    expect(nonEqual[0]).toMatchObject({ type: "delete", value: "b" });
    expect(nonEqual[1]).toMatchObject({ type: "insert", value: "X" });
    expect(nonEqual[2]).toMatchObject({ type: "delete", value: "d" });
    expect(nonEqual[3]).toMatchObject({ type: "insert", value: "Y" });
  });

  it("returns single equal change for identical texts", () => {
    const result = diffLines("hello\nworld", "hello\nworld");
    expect(result).toEqual([
      { type: "equal", value: "hello\nworld", count: 2 },
    ]);
  });

  it("returns all inserts when old is empty", () => {
    const result = diffLines("", "a\nb\nc");
    expect(result).toEqual([
      { type: "insert", value: "a\nb\nc", count: 3 },
    ]);
  });

  it("returns all deletes when new is empty", () => {
    const result = diffLines("a\nb\nc", "");
    expect(result).toEqual([
      { type: "delete", value: "a\nb\nc", count: 3 },
    ]);
  });

  it("handles single line texts", () => {
    const result = diffLines("old", "new");
    expect(result).toEqual([
      { type: "delete", value: "old", count: 1 },
      { type: "insert", value: "new", count: 1 },
    ]);
  });
});

describe("diffWords", () => {
  it("detects word-level changes", () => {
    const result = diffWords("the quick fox", "the slow fox");
    const nonEqual = result.filter((c) => c.type !== "equal");
    expect(nonEqual).toContainEqual(
      expect.objectContaining({ type: "delete", value: "quick" }),
    );
    expect(nonEqual).toContainEqual(
      expect.objectContaining({ type: "insert", value: "slow" }),
    );
  });

  it("detects added words", () => {
    const result = diffWords("a b", "a b c");
    expect(result.some((c) => c.type === "insert" && c.value.includes("c"))).toBe(
      true,
    );
  });

  it("handles identical text", () => {
    const result = diffWords("hello world", "hello world");
    expect(result).toEqual([
      { type: "equal", value: "hello world", count: 3 },
    ]);
  });
});

describe("diffChars", () => {
  it("detects character-level changes", () => {
    const result = diffChars("abc", "aXc");
    expect(result).toEqual([
      { type: "equal", value: "a", count: 1 },
      { type: "delete", value: "b", count: 1 },
      { type: "insert", value: "X", count: 1 },
      { type: "equal", value: "c", count: 1 },
    ]);
  });

  it("handles character insertions", () => {
    const result = diffChars("ac", "abc");
    expect(result).toEqual([
      { type: "equal", value: "a", count: 1 },
      { type: "insert", value: "b", count: 1 },
      { type: "equal", value: "c", count: 1 },
    ]);
  });

  it("handles unicode characters", () => {
    const result = diffChars("hello 🌍", "hello 🌎");
    const nonEqual = result.filter((c) => c.type !== "equal");
    expect(nonEqual).toContainEqual(
      expect.objectContaining({ type: "delete", value: "🌍" }),
    );
    expect(nonEqual).toContainEqual(
      expect.objectContaining({ type: "insert", value: "🌎" }),
    );
  });
});

describe("createPatch", () => {
  it("produces valid unified diff format", () => {
    const oldText = "line 1\nline 2\nline 3\nline 4\nline 5";
    const newText = "line 1\nnew line 2\nline 3\nline 4\nline 5";
    const patch = createPatch("test.txt", oldText, newText);

    expect(patch).toContain("--- a/test.txt");
    expect(patch).toContain("+++ b/test.txt");
    expect(patch).toContain("@@");
    expect(patch).toContain("-line 2");
    expect(patch).toContain("+new line 2");
  });

  it("includes context lines", () => {
    const oldText = "a\nb\nc\nd\ne\nf\ng";
    const newText = "a\nb\nc\nX\ne\nf\ng";
    const patch = createPatch("test.txt", oldText, newText, { context: 2 });

    // Should have context around the change
    expect(patch).toContain(" b");
    expect(patch).toContain(" c");
    expect(patch).toContain("-d");
    expect(patch).toContain("+X");
    expect(patch).toContain(" e");
    expect(patch).toContain(" f");
  });

  it("returns empty string for identical texts", () => {
    const patch = createPatch("test.txt", "same", "same");
    expect(patch).toBe("");
  });

  it("uses custom headers when provided", () => {
    const patch = createPatch("file.ts", "old", "new", {
      oldHeader: "before/file.ts",
      newHeader: "after/file.ts",
    });
    expect(patch).toContain("--- before/file.ts");
    expect(patch).toContain("+++ after/file.ts");
  });
});

describe("applyPatch", () => {
  it("round-trips: createPatch then applyPatch recovers new text", () => {
    const oldText = "line 1\nline 2\nline 3\nline 4\nline 5";
    const newText = "line 1\nmodified line 2\nline 3\nadded line\nline 4\nline 5";

    const patch = createPatch("file.txt", oldText, newText);
    const result = applyPatch(oldText, patch);

    expect(result).toBe(newText);
  });

  it("round-trips with deletions", () => {
    const oldText = "a\nb\nc\nd\ne";
    const newText = "a\nc\ne";

    const patch = createPatch("file.txt", oldText, newText);
    const result = applyPatch(oldText, patch);

    expect(result).toBe(newText);
  });

  it("round-trips with pure insertions", () => {
    const oldText = "a\nb";
    const newText = "a\nx\ny\nb";

    const patch = createPatch("file.txt", oldText, newText);
    const result = applyPatch(oldText, patch);

    expect(result).toBe(newText);
  });
});

describe("edge cases", () => {
  it("handles both texts empty", () => {
    expect(diffLines("", "")).toEqual([]);
    expect(diffWords("", "")).toEqual([]);
    expect(diffChars("", "")).toEqual([]);
  });

  it("handles trailing newlines", () => {
    const result = diffLines("a\n", "a\nb\n");
    // Should detect the addition
    expect(result.some((c) => c.type === "insert")).toBe(true);
  });
});

describe("correctness: minimum edit distance", () => {
  it("finds the shortest edit script for a known case", () => {
    // "ABCABBA" -> "CBABAC" — classic Myers example
    const result = diffChars("ABCABBA", "CBABAC");
    const edits = result.filter((c) => c.type !== "equal");
    const editCount = edits.reduce((sum, c) => sum + c.count, 0);
    // Minimum edit distance is 5 (verified by hand)
    expect(editCount).toBe(5);
  });

  it("finds optimal diff for simple case", () => {
    const result = diffChars("abc", "abc");
    expect(result).toEqual([{ type: "equal", value: "abc", count: 3 }]);
  });

  it("finds optimal diff for complete replacement", () => {
    const result = diffChars("aaa", "bbb");
    const edits = result.filter((c) => c.type !== "equal");
    const editCount = edits.reduce((sum, c) => sum + c.count, 0);
    // All 3 deleted + all 3 inserted = 6
    expect(editCount).toBe(6);
  });
});
