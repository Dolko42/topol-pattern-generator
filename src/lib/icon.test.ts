import { describe, expect, it } from "vitest";
import { isConnectedSet, isLegalSet } from "./geometry";
import {
  DEFAULT_ICON_CONFIG,
  everyRectTouchesCorner,
  generateIcon,
  hasNoSquareRects,
  touchedSides,
} from "./icon";
import type { Rect, Symmetry } from "./types";

function bounds(rects: ReturnType<typeof generateIcon>["rects"]) {
  return {
    minX: Math.min(...rects.map((r) => r.x)),
    minY: Math.min(...rects.map((r) => r.y)),
    maxX: Math.max(...rects.map((r) => r.x + r.w)),
    maxY: Math.max(...rects.map((r) => r.y + r.h)),
  };
}

function copiesForSymmetry(r: Rect, n: number, symmetry: Symmetry): Rect[] {
  if (symmetry === "horizontal") return [r, { ...r, x: n - r.x - r.w }];
  if (symmetry === "vertical") return [r, { ...r, y: n - r.y - r.h }];
  if (symmetry === "radial") {
    return [
      r,
      { ...r, x: n - r.x - r.w },
      { ...r, y: n - r.y - r.h },
      { ...r, x: n - r.x - r.w, y: n - r.y - r.h },
    ];
  }
  return [r];
}

function hasSymmetry(rects: readonly Rect[], n: number, symmetry: Symmetry): boolean {
  const keys = new Set(rects.map((r) => `${r.x},${r.y},${r.w},${r.h}`));
  return rects.every((r) =>
    copiesForSymmetry(r, n, symmetry).every((c) =>
      keys.has(`${c.x},${c.y},${c.w},${c.h}`),
    ),
  );
}

const SYMMETRIES: Symmetry[] = ["none", "horizontal", "vertical", "radial"];

describe("generateIcon", () => {
  it("produces a legal square icon", () => {
    const { config, rects } = generateIcon(DEFAULT_ICON_CONFIG);
    expect(config.cols).toBe(config.rows);
    expect(rects.length).toBeGreaterThan(1);
    expect(isLegalSet(rects)).toBe(true);
    expect(hasNoSquareRects(rects)).toBe(true);
    expect(everyRectTouchesCorner(rects)).toBe(true);
    expect(isConnectedSet(rects)).toBe(true);
  });

  it("touches at least three sides of the square", () => {
    const { config, rects } = generateIcon({ ...DEFAULT_ICON_CONFIG, seed: "SPAN" });
    expect(touchedSides(rects, config.cols)).toBeGreaterThanOrEqual(3);
    expect(bounds(rects).minX).toBeGreaterThanOrEqual(0);
    expect(bounds(rects).minY).toBeGreaterThanOrEqual(0);
    expect(bounds(rects).maxX).toBeLessThanOrEqual(config.cols);
    expect(bounds(rects).maxY).toBeLessThanOrEqual(config.rows);
  });

  it("honors the selected symmetry mode", () => {
    for (const symmetry of SYMMETRIES) {
      const { config, rects } = generateIcon({
        ...DEFAULT_ICON_CONFIG,
        seed: `MIRROR-${symmetry}`,
        symmetry,
      });
      expect(hasSymmetry(rects, config.cols, symmetry)).toBe(true);
    }
  });

  it("keeps every rectangle in one connected component across many seeds", () => {
    for (const symmetry of SYMMETRIES) {
      for (let i = 0; i < 20; i++) {
        const { rects } = generateIcon({
          ...DEFAULT_ICON_CONFIG,
          seed: `TOUCH-${symmetry}-${i}`,
          symmetry,
        });
        expect(isLegalSet(rects)).toBe(true);
        expect(hasNoSquareRects(rects)).toBe(true);
        expect(everyRectTouchesCorner(rects)).toBe(true);
        expect(isConnectedSet(rects)).toBe(true);
      }
    }
  });

  it("never creates square rectangles", () => {
    for (const symmetry of SYMMETRIES) {
      for (let i = 0; i < 30; i++) {
        const { rects } = generateIcon({
          ...DEFAULT_ICON_CONFIG,
          seed: `RECT-${symmetry}-${i}`,
          symmetry,
        });
        expect(hasNoSquareRects(rects)).toBe(true);
      }
    }
  });

  it("is deterministic for a given seed and config", () => {
    const a = generateIcon({ ...DEFAULT_ICON_CONFIG, seed: "SAME" });
    const b = generateIcon({ ...DEFAULT_ICON_CONFIG, seed: "SAME" });
    expect(b.rects).toEqual(a.rects);
  });
});
