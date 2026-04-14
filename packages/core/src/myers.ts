/**
 * Myers diff algorithm — finds the shortest edit script between two sequences.
 *
 * Returns an array of operations: 0 = equal, 1 = insert, -1 = delete.
 * Each operation corresponds to one element from old (delete/equal) or new (insert).
 */
export function myers<T>(
  oldSeq: readonly T[],
  newSeq: readonly T[],
  eq: (a: T, b: T) => boolean = (a, b) => a === b,
): Array<{ op: 0 | 1 | -1; oldIdx: number; newIdx: number }> {
  const n = oldSeq.length;
  const m = newSeq.length;

  // Short-circuit: both empty
  if (n === 0 && m === 0) return [];

  // Short-circuit: old is empty — all inserts
  if (n === 0) {
    return newSeq.map((_, i) => ({ op: 1 as const, oldIdx: -1, newIdx: i }));
  }

  // Short-circuit: new is empty — all deletes
  if (m === 0) {
    return oldSeq.map((_, i) => ({ op: -1 as const, oldIdx: i, newIdx: -1 }));
  }

  const max = n + m;
  const offset = max;
  const size = 2 * max + 1;

  const v = new Int32Array(size);
  v[1 + offset] = 0;

  // trace[d] = snapshot of v AFTER processing edit distance d
  const trace: Int32Array[] = [];

  let finalD = -1;
  outer: for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[k - 1 + offset] < v[k + 1 + offset])) {
        x = v[k + 1 + offset]; // down: insert
      } else {
        x = v[k - 1 + offset] + 1; // right: delete
      }

      let y = x - k;

      // Follow diagonal (matching elements are free)
      while (x < n && y < m && eq(oldSeq[x], newSeq[y])) {
        x++;
        y++;
      }

      v[k + offset] = x;

      if (x >= n && y >= m) {
        finalD = d;
        // Save snapshot AFTER this d completes
        trace.push(v.slice());
        break outer;
      }
    }
    // Save snapshot AFTER processing this d
    trace.push(v.slice());
  }

  // trace[d] contains v after edit distance d was fully processed
  // Backtrack from (n, m) to (0, 0)
  const ops: Array<{ op: 0 | 1 | -1; oldIdx: number; newIdx: number }> = [];
  let x = n;
  let y = m;

  for (let d = finalD; d > 0; d--) {
    const vPrev = trace[d - 1]; // v state after d-1 was processed
    const k = x - y;

    let prevK: number;
    if (k === -d || (k !== d && vPrev[k - 1 + offset] < vPrev[k + 1 + offset])) {
      prevK = k + 1; // came from insert (down move)
    } else {
      prevK = k - 1; // came from delete (right move)
    }

    const prevX = vPrev[prevK + offset];
    const prevY = prevX - prevK;

    // Emit diagonal (equal) moves
    while (x > prevX && y > prevY) {
      x--;
      y--;
      ops.push({ op: 0, oldIdx: x, newIdx: y });
    }

    // Emit the edit
    if (k - prevK === -1) {
      // Down move: insert
      y--;
      ops.push({ op: 1, oldIdx: -1, newIdx: y });
    } else {
      // Right move: delete
      x--;
      ops.push({ op: -1, oldIdx: x, newIdx: -1 });
    }
  }

  // Remaining diagonal at d=0
  while (x > 0 && y > 0) {
    x--;
    y--;
    ops.push({ op: 0, oldIdx: x, newIdx: y });
  }

  ops.reverse();
  return ops;
}

/**
 * Hash-based equality for strings — faster for long strings since
 * we compare 32-bit hashes first and only do full comparison on collision.
 */
export function hashEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  if (a.length < 64) return a === b;
  return fnv1aHash(a) === fnv1aHash(b) && a === b;
}

function fnv1aHash(s: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = (hash * 0x01000193) | 0;
  }
  return hash;
}
