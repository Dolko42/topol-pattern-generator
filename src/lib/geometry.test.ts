import { describe, it, expect } from "vitest";
import {
  Grid,
  isConnectedSet,
  isInsideGrid,
  isLegalSet,
  isValidPlacement,
  rectsOverlap,
  rectsShareEdge,
  rectsTouchCorner,
} from "./geometry";
import type { Rect } from "./types";

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

describe("rectsOverlap", () => {
  it("detects overlap", () => {
    expect(rectsOverlap(r(0, 0, 2, 2), r(1, 1, 2, 2))).toBe(true);
  });
  it("does not flag separated rects", () => {
    expect(rectsOverlap(r(0, 0, 2, 2), r(3, 3, 2, 2))).toBe(false);
  });
  it("does not flag edge-adjacent rects as overlapping", () => {
    expect(rectsOverlap(r(0, 0, 2, 2), r(2, 0, 2, 2))).toBe(false);
  });
});

describe("rectsShareEdge", () => {
  it("flags horizontally adjacent rects (shared vertical edge)", () => {
    expect(rectsShareEdge(r(0, 0, 2, 2), r(2, 0, 2, 2))).toBe(true);
  });
  it("flags vertically adjacent rects (shared horizontal edge)", () => {
    expect(rectsShareEdge(r(0, 0, 2, 2), r(0, 2, 2, 2))).toBe(true);
  });
  it("flags partial edge overlap", () => {
    expect(rectsShareEdge(r(0, 0, 2, 2), r(2, 1, 2, 2))).toBe(true);
  });
  it("does NOT flag corner-only contact", () => {
    // (0,0)-(1,1) and (2,2)-(3,3) meet only at the point (2,2).
    expect(rectsShareEdge(r(0, 0, 2, 2), r(2, 2, 2, 2))).toBe(false);
  });
  it("does NOT flag fully separated rects", () => {
    expect(rectsShareEdge(r(0, 0, 2, 2), r(4, 4, 2, 2))).toBe(false);
  });
});

describe("rectsTouchCorner", () => {
  it("recognizes diagonal corner contact", () => {
    expect(rectsTouchCorner(r(0, 0, 2, 2), r(2, 2, 1, 1))).toBe(true);
  });
  it("does not treat edge-adjacency as corner contact", () => {
    expect(rectsTouchCorner(r(0, 0, 2, 2), r(2, 0, 2, 2))).toBe(false);
  });
});

describe("isInsideGrid", () => {
  it("accepts in-bounds rects", () => {
    expect(isInsideGrid(r(0, 0, 4, 4), 4, 4)).toBe(true);
  });
  it("rejects out-of-bounds rects", () => {
    expect(isInsideGrid(r(-1, 0, 2, 2), 4, 4)).toBe(false);
    expect(isInsideGrid(r(3, 3, 2, 2), 4, 4)).toBe(false);
  });
});

describe("isValidPlacement (the corner-touch rule)", () => {
  it("accepts a placement into empty space", () => {
    const g = new Grid(6, 6);
    expect(isValidPlacement(g, r(0, 0, 2, 2))).toBe(true);
  });

  it("rejects overlapping placement", () => {
    const g = new Grid(6, 6);
    g.commit(r(0, 0, 2, 2));
    expect(isValidPlacement(g, r(1, 1, 2, 2))).toBe(false);
  });

  it("rejects an edge-sharing placement (right neighbor)", () => {
    const g = new Grid(6, 6);
    g.commit(r(0, 0, 2, 2));
    expect(isValidPlacement(g, r(2, 0, 2, 2))).toBe(false);
  });

  it("rejects an edge-sharing placement (below)", () => {
    const g = new Grid(6, 6);
    g.commit(r(0, 0, 2, 2));
    expect(isValidPlacement(g, r(0, 2, 2, 2))).toBe(false);
  });

  it("ACCEPTS a diagonal corner-touch placement", () => {
    const g = new Grid(6, 6);
    g.commit(r(0, 0, 2, 2)); // occupies cells (0,0)-(1,1)
    // (2,2) touches the existing rect only at the corner point (2,2) -> allowed.
    expect(isValidPlacement(g, r(2, 2, 2, 2))).toBe(true);
  });

  it("rejects placement outside the grid", () => {
    const g = new Grid(6, 6);
    expect(isValidPlacement(g, r(5, 5, 2, 2))).toBe(false);
  });
});

describe("checkerboard is the densest legal pattern", () => {
  it("every other cell filled is a legal set and all placements validate", () => {
    const n = 8;
    const g = new Grid(n, n);
    const rects: Rect[] = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if ((x + y) % 2 === 0) {
          const rect = r(x, y, 1, 1);
          // Each 1x1 cell touches its diagonal neighbors only at corners.
          expect(isValidPlacement(g, rect)).toBe(true);
          g.commit(rect);
          rects.push(rect);
        }
      }
    }
    expect(rects.length).toBe((n * n) / 2);
    expect(isLegalSet(rects)).toBe(true);
  });
});

describe("isConnectedSet", () => {
  it("treats 0 or 1 rectangles as connected", () => {
    expect(isConnectedSet([])).toBe(true);
    expect(isConnectedSet([r(0, 0, 2, 2)])).toBe(true);
  });
  it("recognizes a corner-linked chain as connected", () => {
    // Each step attaches diagonally to the previous one.
    expect(
      isConnectedSet([r(0, 0, 2, 2), r(2, 2, 2, 2), r(4, 4, 2, 2)]),
    ).toBe(true);
  });
  it("detects a floating rectangle as disconnected", () => {
    expect(
      isConnectedSet([r(0, 0, 2, 2), r(2, 2, 2, 2), r(10, 10, 2, 2)]),
    ).toBe(false);
  });
});

describe("isLegalSet", () => {
  it("rejects a set containing an edge-sharing pair", () => {
    expect(isLegalSet([r(0, 0, 2, 2), r(2, 0, 2, 2)])).toBe(false);
  });
  it("accepts a corner-touching set", () => {
    expect(isLegalSet([r(0, 0, 2, 2), r(2, 2, 2, 2)])).toBe(true);
  });
});
