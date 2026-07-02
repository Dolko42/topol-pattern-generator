// Geometry & the corner-touch constraint.
//
// THE CORE RULE
// -------------
// Rectangles occupy whole grid cells. Two rectangles may NOT overlap and may NOT
// share an edge (be orthogonally adjacent). They MAY touch only diagonally, at a
// single corner point — like pixels connected at a corner.
//
// We enforce this with an occupancy grid (one byte per cell) plus a placement test
// that checks the candidate's own cells (overlap) and its 4-connected "plus" halo
// (shared edges). The four DIAGONAL corner cells around the rectangle are
// deliberately NOT part of the halo — that single exclusion is what permits corner
// contact while forbidding edge contact.

import type { Rect } from "./types";

/** Mutable occupancy state: 1 = a cell belongs to some placed rectangle. */
export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Uint8Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Uint8Array(cols * rows);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  get(x: number, y: number): number {
    if (!this.inBounds(x, y)) return 0;
    return this.cells[y * this.cols + x];
  }

  /** Mark every cell of a rectangle as occupied. Caller must validate first. */
  commit(r: Rect): void {
    for (let y = r.y; y < r.y + r.h; y++) {
      const base = y * this.cols;
      for (let x = r.x; x < r.x + r.w; x++) {
        this.cells[base + x] = 1;
      }
    }
  }
}

/** True if the rectangle lies fully within the grid bounds. */
export function isInsideGrid(r: Rect, cols: number, rows: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= cols && r.y + r.h <= rows;
}

/** True if two rectangles share at least one cell. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    b.x < a.x + a.w &&
    a.y < b.y + b.h &&
    b.y < a.y + a.h
  );
}

/**
 * True if two rectangles share an edge (are orthogonally adjacent along a segment
 * of non-zero length). Pure-geometry version of the rule, independent of the grid;
 * used by tests and as a reference implementation.
 *
 * Touching at a single corner point returns FALSE (allowed). Sharing a vertical or
 * horizontal border of length >= 1 returns TRUE (forbidden).
 */
export function rectsShareEdge(a: Rect, b: Rect): boolean {
  // Vertical edge contact: a's right == b's left (or vice versa) with overlapping
  // rows. Strictly-overlapping rows (not just a touching corner) means length >= 1.
  const touchVertical =
    (a.x + a.w === b.x || b.x + b.w === a.x) &&
    a.y < b.y + b.h &&
    b.y < a.y + a.h;

  // Horizontal edge contact: a's bottom == b's top (or vice versa) with overlapping cols.
  const touchHorizontal =
    (a.y + a.h === b.y || b.y + b.h === a.y) &&
    a.x < b.x + b.w &&
    b.x < a.x + a.w;

  return touchVertical || touchHorizontal;
}

/** True if the closures (including borders) of two rectangles intersect. */
function closuresIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.w &&
    b.x <= a.x + a.w &&
    a.y <= b.y + b.h &&
    b.y <= a.y + a.h
  );
}

/**
 * True if two rectangles touch at exactly a corner (single-point diagonal contact).
 * Defined as: their closures meet, but they neither overlap nor share an edge — which
 * for legal rectangles leaves only point contact. This is the relation used to decide
 * whether two rectangles are "connected".
 */
export function rectsTouchCorner(a: Rect, b: Rect): boolean {
  return closuresIntersect(a, b) && !rectsOverlap(a, b) && !rectsShareEdge(a, b);
}

/**
 * True if the rectangles form a single connected component under corner contact
 * (every rectangle is reachable from every other through corner touches). A set of
 * 0 or 1 rectangles is trivially connected. O(n^2) — used by tests and assertions.
 */
export function isConnectedSet(rects: readonly Rect[]): boolean {
  const n = rects.length;
  if (n <= 1) return true;

  const visited = new Array<boolean>(n).fill(false);
  const stack = [0];
  visited[0] = true;
  let seen = 1;

  while (stack.length) {
    const i = stack.pop()!;
    for (let j = 0; j < n; j++) {
      if (!visited[j] && rectsTouchCorner(rects[i], rects[j])) {
        visited[j] = true;
        seen++;
        stack.push(j);
      }
    }
  }
  return seen === n;
}

/**
 * Validate a candidate placement against the occupancy grid.
 *
 * Returns true iff the rectangle:
 *   1. lies inside the grid,
 *   2. overlaps no occupied cell, and
 *   3. has no occupied cell directly above/below/left/right of its border cells.
 *
 * The diagonal corner cells just outside the rectangle are intentionally skipped,
 * so a previously placed rectangle may touch this one at a corner.
 */
export function isValidPlacement(grid: Grid, r: Rect): boolean {
  if (!isInsideGrid(r, grid.cols, grid.rows)) return false;

  const x0 = r.x;
  const y0 = r.y;
  const x1 = r.x + r.w - 1; // inclusive right column
  const y1 = r.y + r.h - 1; // inclusive bottom row

  // (1 + 2) Overlap: any own cell already occupied?
  for (let y = y0; y <= y1; y++) {
    const base = y * grid.cols;
    for (let x = x0; x <= x1; x++) {
      if (grid.cells[base + x]) return false;
    }
  }

  // (3) Shared edges: scan the 4-connected halo (the "plus"), NOT the diagonal corners.
  // Left & right columns, over the rectangle's own row range only.
  for (let y = y0; y <= y1; y++) {
    if (grid.get(x0 - 1, y)) return false; // cell to the left
    if (grid.get(x1 + 1, y)) return false; // cell to the right
  }
  // Top & bottom rows, over the rectangle's own column range only.
  for (let x = x0; x <= x1; x++) {
    if (grid.get(x, y0 - 1)) return false; // cell above
    if (grid.get(x, y1 + 1)) return false; // cell below
  }
  // NOTE: cells (x0-1,y0-1), (x1+1,y0-1), (x0-1,y1+1), (x1+1,y1+1) are NOT checked —
  // those are the diagonal neighbours, and corner contact is allowed.

  return true;
}

/**
 * Reference validator over a list of rectangles (no grid). Confirms the whole set
 * obeys the rule: pairwise no overlap and no shared edge. Used by tests and as a
 * safety assertion. O(n^2) — fine for validation, not used in hot generation paths.
 */
export function isLegalSet(rects: readonly Rect[]): boolean {
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (rectsOverlap(rects[i], rects[j])) return false;
      if (rectsShareEdge(rects[i], rects[j])) return false;
    }
  }
  return true;
}
