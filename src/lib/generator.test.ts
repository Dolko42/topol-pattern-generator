import { describe, it, expect } from "vitest";
import { generate, normalizeConfig } from "./generator";
import { isConnectedSet, isLegalSet } from "./geometry";
import { DEFAULT_CONFIG } from "./presets";
import type { CompositionMode, PatternConfig, Symmetry } from "./types";

const cfg = (over: Partial<PatternConfig> = {}): PatternConfig => ({
  ...DEFAULT_CONFIG,
  ...over,
});

const MODES: CompositionMode[] = [
  "field",
  "glyph",
  "maze",
  "frame",
  "islands",
  "stripes",
];
const SYMS: Symmetry[] = ["none", "horizontal", "vertical", "radial"];

describe("generate: legality (no overlaps, no shared edges) across all modes", () => {
  for (const mode of MODES) {
    it(`produces a legal set in "${mode}" mode`, () => {
      const { rects } = generate(cfg({ mode, seed: `seed-${mode}` }));
      expect(rects.length).toBeGreaterThan(0);
      expect(isLegalSet(rects)).toBe(true);
    });
  }
});

describe("generate: legality across all symmetry options", () => {
  for (const symmetry of SYMS) {
    it(`produces a legal set with "${symmetry}" symmetry`, () => {
      const { rects } = generate(cfg({ symmetry, seed: `sym-${symmetry}` }));
      expect(isLegalSet(rects)).toBe(true);
    });
  }
});

describe("generate: connectivity (connected=true, the default)", () => {
  for (const mode of MODES) {
    it(`every rectangle is corner-connected into one web in "${mode}" mode`, () => {
      const { rects } = generate(cfg({ mode, connected: true, seed: `con-${mode}` }));
      expect(rects.length).toBeGreaterThan(1);
      expect(isLegalSet(rects)).toBe(true);
      expect(isConnectedSet(rects)).toBe(true);
    });
  }

  for (const symmetry of SYMS) {
    it(`stays one connected web with "${symmetry}" symmetry`, () => {
      const { rects } = generate(
        cfg({ symmetry, connected: true, seed: `consym-${symmetry}` }),
      );
      expect(rects.length).toBeGreaterThan(1);
      expect(isLegalSet(rects)).toBe(true);
      expect(isConnectedSet(rects)).toBe(true);
    });
  }
});

describe("generate: free mode (connected=false) stays legal", () => {
  it("produces a legal set even when not forcing connectivity", () => {
    const { rects } = generate(cfg({ connected: false, mode: "islands", seed: "FREE" }));
    expect(rects.length).toBeGreaterThan(0);
    expect(isLegalSet(rects)).toBe(true);
  });
});

describe("generate: determinism", () => {
  it("same seed + config => identical output", () => {
    const a = generate(cfg({ seed: "REPRO" }));
    const b = generate(cfg({ seed: "REPRO" }));
    expect(b.rects).toEqual(a.rects);
  });

  it("different seeds => (very likely) different output", () => {
    const a = generate(cfg({ seed: "AAA" }));
    const b = generate(cfg({ seed: "ZZZ" }));
    expect(b.rects).not.toEqual(a.rects);
  });
});

describe("generate: rectangles stay within the grid", () => {
  it("no rectangle exceeds the bounds", () => {
    const c = cfg({ cols: 20, rows: 16, seed: "BOUNDS" });
    const { rects, config } = generate(c);
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(config.cols);
      expect(r.y + r.h).toBeLessThanOrEqual(config.rows);
    }
  });
});

describe("normalizeConfig", () => {
  it("swaps inverted min/max dimensions", () => {
    const n = normalizeConfig(cfg({ minW: 5, maxW: 2, minH: 6, maxH: 1 }));
    expect(n.minW).toBeLessThanOrEqual(n.maxW);
    expect(n.minH).toBeLessThanOrEqual(n.maxH);
  });
  it("clamps dimensions to the grid size", () => {
    const n = normalizeConfig(cfg({ cols: 5, rows: 5, maxW: 50, maxH: 50 }));
    expect(n.maxW).toBeLessThanOrEqual(5);
    expect(n.maxH).toBeLessThanOrEqual(5);
  });
});

describe("generate: stays performant and terminates on large dense grids", () => {
  it("completes a large dense field quickly", () => {
    const t0 = Date.now();
    const { rects } = generate(
      cfg({ cols: 120, rows: 120, density: 1, complexity: 1, seed: "BIG" }),
    );
    expect(isLegalSet(rects)).toBe(true);
    expect(Date.now() - t0).toBeLessThan(4000);
  });
});
