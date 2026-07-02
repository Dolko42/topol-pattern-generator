import { describe, it, expect } from "vitest";
import { buildMorphState, rectMorphVars } from "./animation";
import { DEFAULT_CONFIG } from "./presets";
import type { PatternConfig, Rect } from "./types";

const cfg = (over: Partial<PatternConfig> = {}): PatternConfig => ({
  ...DEFAULT_CONFIG,
  animation: "morph",
  ...over,
});

function strictlyIncreasing(arr: number[]): boolean {
  for (let i = 1; i < arr.length; i++) if (arr[i] <= arr[i - 1]) return false;
  return true;
}

describe("buildMorphState (the breathing grid)", () => {
  const c = cfg({ cols: 16, rows: 12, cellSize: 20, padding: 30 });
  const s = buildMorphState(c);

  it("has one line per cell boundary on each axis", () => {
    expect(s.xBase).toHaveLength(c.cols + 1);
    expect(s.xBreathe).toHaveLength(c.cols + 1);
    expect(s.yBase).toHaveLength(c.rows + 1);
    expect(s.yBreathe).toHaveLength(c.rows + 1);
  });

  it("keeps every grid line strictly ordered (no cell collapses) — base AND breathing", () => {
    // This is the core invariant: a convex blend of two strictly-increasing line sets
    // is strictly increasing, so no overlap / edge-sharing is ever introduced.
    expect(strictlyIncreasing(s.xBase)).toBe(true);
    expect(strictlyIncreasing(s.xBreathe)).toBe(true);
    expect(strictlyIncreasing(s.yBase)).toBe(true);
    expect(strictlyIncreasing(s.yBreathe)).toBe(true);
  });

  it("pins the outer edges so the canvas size never changes", () => {
    expect(s.xBreathe[0]).toBeCloseTo(s.xBase[0]);
    expect(s.xBreathe[c.cols]).toBeCloseTo(s.xBase[c.cols]);
    expect(s.yBreathe[0]).toBeCloseTo(s.yBase[0]);
    expect(s.yBreathe[c.rows]).toBeCloseTo(s.yBase[c.rows]);
  });

  it("actually breathes (interior lines move)", () => {
    const moved = s.xBreathe.some((v, i) => Math.abs(v - s.xBase[i]) > 0.01);
    expect(moved).toBe(true);
  });

  it("is deterministic for a given seed", () => {
    expect(buildMorphState(c)).toEqual(buildMorphState(c));
  });
});

describe("rectMorphVars", () => {
  it("produces positive, finite scale factors", () => {
    const c = cfg({ cols: 16, rows: 12 });
    const s = buildMorphState(c);
    const samples: Rect[] = [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 3, y: 2, w: 4, h: 1 },
      { x: 10, y: 8, w: 2, h: 3 },
    ];
    for (const r of samples) {
      const v = rectMorphVars(s, r);
      expect(v.sx).toBeGreaterThan(0);
      expect(v.sy).toBeGreaterThan(0);
      expect(Number.isFinite(v.tx)).toBe(true);
      expect(Number.isFinite(v.ty)).toBe(true);
    }
  });
});
