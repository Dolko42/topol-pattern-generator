// Pattern generator: seeded, deterministic, rejection-sampling placement.
//
// Strategy: repeatedly propose a rectangle (dimensions + anchor, both shaped by the
// composition mode), then accept it only if it satisfies the corner-touch rule
// (see geometry.ts). Symmetry is enforced by placing all mirror copies atomically.

import { Grid, isValidPlacement, isLegalSet } from "./geometry";
import { createRng, type Rng } from "./random";
import type { CompositionMode, PatternConfig, Rect, Symmetry } from "./types";

/** Clamp a value into [min, max]. */
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Return a config with all numeric fields coerced into sane, mutually-consistent
 * ranges (e.g. min <= max, dimensions no larger than the grid). The generator and
 * renderer should both consume the normalized config so they never disagree.
 */
export function normalizeConfig(cfg: PatternConfig): PatternConfig {
  const cols = clamp(Math.round(cfg.cols), 1, 400);
  const rows = clamp(Math.round(cfg.rows), 1, 400);

  let minW = clamp(Math.round(cfg.minW), 1, cols);
  let maxW = clamp(Math.round(cfg.maxW), 1, cols);
  if (minW > maxW) [minW, maxW] = [maxW, minW];

  let minH = clamp(Math.round(cfg.minH), 1, rows);
  let maxH = clamp(Math.round(cfg.maxH), 1, rows);
  if (minH > maxH) [minH, maxH] = [maxH, minH];

  return {
    ...cfg,
    cols,
    rows,
    cellSize: clamp(Math.round(cfg.cellSize), 1, 200),
    padding: clamp(Math.round(cfg.padding), 0, 2000),
    minW,
    maxW,
    minH,
    maxH,
    density: clamp(cfg.density, 0, 1),
    complexity: clamp(cfg.complexity, 0, 1),
    hvBias: clamp(cfg.hvBias, -1, 1),
    cornerRadius: clamp(cfg.cornerRadius, 0, 100),
    animationSpeed: clamp(cfg.animationSpeed, 0.2, 30),
    animationIntensity: clamp(cfg.animationIntensity, 0, 1),
  };
}

/** Per-mode runtime context (e.g. island cluster centers chosen once up front). */
interface GenContext {
  centers: { x: number; y: number }[];
}

/** Choose rectangle dimensions, shaped by mode and horizontal/vertical bias. */
function sampleDims(
  rng: Rng,
  cfg: PatternConfig,
  mode: CompositionMode,
): { w: number; h: number } {
  const { minW, maxW, minH, maxH, hvBias } = cfg;

  if (mode === "maze") {
    // Thin corridors: one dimension is minimal, the other extends.
    const horizontal = rng.chance(0.5 + hvBias * 0.5);
    if (horizontal) {
      return { w: rng.int(Math.max(minW, 2), maxW), h: minH };
    }
    return { w: minW, h: rng.int(Math.max(minH, 2), maxH) };
  }

  if (mode === "stripes") {
    // Long bars along the biased axis.
    const wide = hvBias >= 0;
    if (wide) {
      const lo = Math.max(minW, Math.ceil((minW + maxW) / 2));
      return { w: rng.int(lo, maxW), h: rng.int(minH, Math.max(minH, Math.min(maxH, minH + 1))) };
    }
    const lo = Math.max(minH, Math.ceil((minH + maxH) / 2));
    return { w: rng.int(minW, Math.max(minW, Math.min(maxW, minW + 1))), h: rng.int(lo, maxH) };
  }

  let w = rng.int(minW, maxW);
  let h = rng.int(minH, maxH);

  // Apply a soft horizontal/vertical bias by occasionally re-rolling one axis high/low.
  if (hvBias !== 0 && rng.chance(Math.abs(hvBias))) {
    if (hvBias > 0) {
      w = rng.int(Math.ceil((minW + maxW) / 2), maxW);
      h = rng.int(minH, Math.max(minH, Math.round((minH + maxH) / 2)));
    } else {
      h = rng.int(Math.ceil((minH + maxH) / 2), maxH);
      w = rng.int(minW, Math.max(minW, Math.round((minW + maxW) / 2)));
    }
  }
  return { w, h };
}

/** Choose a top-left anchor for a rectangle of given size, shaped by mode. */
function sampleAnchor(
  rng: Rng,
  cfg: PatternConfig,
  mode: CompositionMode,
  w: number,
  h: number,
  ctx: GenContext,
): { x: number; y: number } {
  const { cols, rows } = cfg;
  const maxX = Math.max(0, cols - w);
  const maxY = Math.max(0, rows - h);

  switch (mode) {
    case "glyph": {
      // Bias toward the center with a gaussian falloff.
      const cx = (cols - w) / 2;
      const cy = (rows - h) / 2;
      const x = Math.round(cx + rng.gaussian() * (cols / 3));
      const y = Math.round(cy + rng.gaussian() * (rows / 3));
      return { x: clamp(x, 0, maxX), y: clamp(y, 0, maxY) };
    }
    case "frame": {
      // Concentrate near the perimeter: keep resampling until the anchor falls in
      // the border band, then give up to uniform after a few tries.
      const band = Math.max(1, Math.round(Math.min(cols, rows) * 0.16));
      for (let i = 0; i < 6; i++) {
        const x = rng.int(0, maxX);
        const y = rng.int(0, maxY);
        const nearEdge =
          x <= band ||
          y <= band ||
          x >= cols - w - band ||
          y >= rows - h - band;
        if (nearEdge) return { x, y };
      }
      return { x: rng.int(0, maxX), y: rng.int(0, maxY) };
    }
    case "islands": {
      // Cluster around one of the precomputed centers (fall back to grid center when
      // none were provided, e.g. when picking a single connected-growth seed).
      const c = ctx.centers.length
        ? rng.pick(ctx.centers)
        : { x: cols / 2, y: rows / 2 };
      const spread = Math.max(2, Math.min(cols, rows) * 0.18);
      const x = Math.round(c.x - w / 2 + rng.gaussian() * spread);
      const y = Math.round(c.y - h / 2 + rng.gaussian() * spread);
      return { x: clamp(x, 0, maxX), y: clamp(y, 0, maxY) };
    }
    case "field":
    case "maze":
    case "stripes":
    default:
      return { x: rng.int(0, maxX), y: rng.int(0, maxY) };
  }
}

/**
 * Constrain an anchor to the symmetry "source region" (left half / top half /
 * top-left quadrant) so that mirror copies mostly land on the opposite side and the
 * acceptance rate stays high. Correctness never depends on this — atomic validation
 * below still rejects any illegal mirror set — it only improves yield.
 */
function clampToSourceRegion(
  x: number,
  y: number,
  w: number,
  h: number,
  cfg: PatternConfig,
): { x: number; y: number } {
  const halfX = Math.max(0, Math.ceil(cfg.cols / 2) - w);
  const halfY = Math.max(0, Math.ceil(cfg.rows / 2) - h);
  let nx = x;
  let ny = y;
  if (cfg.symmetry === "horizontal" || cfg.symmetry === "radial") {
    nx = clamp(x, 0, halfX);
  }
  if (cfg.symmetry === "vertical" || cfg.symmetry === "radial") {
    ny = clamp(y, 0, halfY);
  }
  return { x: nx, y: ny };
}

/** Build the full set of mirror copies for a base rectangle (deduplicated). */
function mirrorSet(base: Rect, symmetry: Symmetry, cols: number, rows: number): Rect[] {
  const out: Rect[] = [base];
  const mirrorX = (r: Rect): Rect => ({ ...r, x: cols - r.x - r.w });
  const mirrorY = (r: Rect): Rect => ({ ...r, y: rows - r.y - r.h });

  if (symmetry === "horizontal") {
    out.push(mirrorX(base));
  } else if (symmetry === "vertical") {
    out.push(mirrorY(base));
  } else if (symmetry === "radial") {
    out.push(mirrorX(base), mirrorY(base), mirrorX(mirrorY(base)));
  }

  // Deduplicate copies that coincide (e.g. a rectangle straddling the axis).
  const seen = new Set<string>();
  return out.filter((r) => {
    const key = `${r.x},${r.y},${r.w},${r.h}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Position a new rectangle of size (w,h) so that ONE of its corners sits diagonally
 * against a corner of the anchor rectangle. `dir` selects which corner of the anchor:
 * 0 = top-right, 1 = top-left, 2 = bottom-right, 3 = bottom-left.
 *
 * The resulting rectangle shares exactly a corner point with the anchor (its catty-
 * corner cell is diagonally adjacent to the anchor's corner cell). isValidPlacement
 * still rejects it if it would overlap or edge-touch anything, but on success the
 * corner contact — and therefore connectivity to the anchor — is guaranteed.
 */
function cornerCandidate(a: Rect, w: number, h: number, dir: number): Rect {
  switch (dir) {
    case 0:
      return { x: a.x + a.w, y: a.y - h, w, h }; // off the anchor's top-right corner
    case 1:
      return { x: a.x - w, y: a.y - h, w, h }; // top-left
    case 2:
      return { x: a.x + a.w, y: a.y + a.h, w, h }; // bottom-right
    default:
      return { x: a.x - w, y: a.y + a.h, w, h }; // bottom-left
  }
}

/** Choose which already-placed rectangle to grow from next, biased by mode. */
function pickAnchor(
  rng: Rng,
  placed: readonly Rect[],
  cfg: PatternConfig,
): Rect {
  const { mode, cols, rows } = cfg;
  if (mode === "maze") {
    // Grow mostly off the most recent rectangles to snake into corridors.
    const tail = placed.slice(-6);
    return rng.pick(tail);
  }
  if (mode === "frame") {
    // Prefer rectangles near the border so growth hugs the perimeter.
    const band = Math.max(1, Math.round(Math.min(cols, rows) * 0.2));
    const near = placed.filter(
      (r) =>
        r.x <= band ||
        r.y <= band ||
        r.x + r.w >= cols - band ||
        r.y + r.h >= rows - band,
    );
    return rng.pick(near.length ? near : placed);
  }
  return rng.pick(placed);
}

/** A rectangle (w,h) of the given parity, invariant under the active symmetry. */
function centeredSeed(
  rng: Rng,
  cfg: PatternConfig,
): Rect | null {
  const { symmetry, cols, rows, minW, maxW, minH, maxH } = cfg;
  const needCx = symmetry === "horizontal" || symmetry === "radial";
  const needCy = symmetry === "vertical" || symmetry === "radial";

  // For a rect to be centered on an axis with integer cells, its size must match the
  // grid's parity on that axis (e.g. an even grid needs an even span).
  const pickParity = (lo: number, hi: number, parity: number): number | null => {
    const opts: number[] = [];
    for (let v = lo; v <= hi; v++) if (v % 2 === parity) opts.push(v);
    return opts.length ? opts[rng.int(0, opts.length - 1)] : null;
  };

  const w = needCx ? pickParity(minW, maxW, cols % 2) : rng.int(minW, maxW);
  const h = needCy ? pickParity(minH, maxH, rows % 2) : rng.int(minH, maxH);
  if (w === null || h === null) return null;

  const x = needCx ? (cols - w) / 2 : rng.int(0, Math.max(0, cols - w));
  const y = needCy ? (rows - h) / 2 : rng.int(0, Math.max(0, rows - h));
  return { x, y, w, h };
}

/** Pick the initial seed rectangle for growth, shaped by mode/symmetry. */
function makeSeed(rng: Rng, cfg: PatternConfig): Rect {
  if (cfg.symmetry !== "none") {
    const c = centeredSeed(rng, cfg);
    if (c) return c;
  }
  const { w, h } = sampleDims(rng, cfg, cfg.mode);
  // Glyph starts dead center; everything else starts somewhere reasonable.
  if (cfg.mode === "glyph") {
    return {
      x: Math.round((cfg.cols - w) / 2),
      y: Math.round((cfg.rows - h) / 2),
      w,
      h,
    };
  }
  return sampleAnchorRect(rng, cfg, w, h);
}

/** Helper: a full rect from a mode-shaped anchor (island centers not needed for seeds). */
function sampleAnchorRect(
  rng: Rng,
  cfg: PatternConfig,
  w: number,
  h: number,
): Rect {
  const { x, y } = sampleAnchor(rng, cfg, cfg.mode, w, h, { centers: [] });
  return { x, y, w, h };
}

/** Commit a base rectangle plus its symmetry mirrors, if the whole set is legal. */
function tryPlaceSet(
  grid: Grid,
  out: Rect[],
  base: Rect,
  cfg: PatternConfig,
): boolean {
  if (cfg.symmetry === "none") {
    if (!isValidPlacement(grid, base)) return false;
    grid.commit(base);
    out.push(base);
    return true;
  }
  const copies = mirrorSet(base, cfg.symmetry, cfg.cols, cfg.rows);
  for (const c of copies) if (!isValidPlacement(grid, c)) return false;
  if (!isLegalSet(copies)) return false;
  for (const c of copies) {
    grid.commit(c);
    out.push(c);
  }
  return true;
}

export interface GenerateResult {
  /** Normalized config actually used (clamped). */
  config: PatternConfig;
  /** Placed rectangles, in placement order (important for reveal animations). */
  rects: Rect[];
}

/**
 * Generate a pattern. Pure and deterministic: identical (normalized config) always
 * yields identical rectangles.
 */
export function generate(rawConfig: PatternConfig): GenerateResult {
  const config = normalizeConfig(rawConfig);
  const { cols, rows, mode, density, complexity } = config;
  const rng = createRng(config.seed);
  const grid = new Grid(cols, rows);
  const rects: Rect[] = [];

  // Island centers are fixed once so clusters stay stable for a given seed.
  const ctx: GenContext = { centers: [] };
  if (mode === "islands") {
    const count = clamp(Math.round(2 + complexity * 6), 2, 10);
    for (let i = 0; i < count; i++) {
      ctx.centers.push({ x: rng.int(0, cols - 1), y: rng.int(0, rows - 1) });
    }
  }

  // Target rectangle count derived from density & complexity, bounded by attempts.
  const avgArea = Math.max(
    1,
    ((config.minW + config.maxW) / 2) * ((config.minH + config.maxH) / 2),
  );
  const totalCells = cols * rows;
  const target = Math.max(
    1,
    Math.ceil((totalCells / avgArea) * density * (0.5 + 0.5 * complexity)),
  );
  // Generous attempt budget so dense / constrained configs still fill in, but capped
  // to keep generation fast even on large grids.
  const maxAttempts = Math.min(300000, target * 40 + 500);

  if (config.connected) {
    growConnected(grid, rects, config, rng, target, maxAttempts);
  } else {
    placeFree(grid, rects, config, rng, ctx, target, maxAttempts);
  }

  return { config, rects };
}

/**
 * Connected generation: grow outward from a seed so every rectangle corner-touches
 * one already placed. The result is a single connected web by construction — no
 * isolated rectangles. (Symmetric placement keeps the mirror copies legal too, and a
 * self-symmetric seed merges the mirrored halves into one component.)
 */
function growConnected(
  grid: Grid,
  rects: Rect[],
  cfg: PatternConfig,
  rng: Rng,
  target: number,
  maxAttempts: number,
): void {
  // Place the seed (retry a few times in case the centered/biased spot is blocked).
  let seeded = false;
  for (let i = 0; i < 200 && !seeded; i++) {
    seeded = tryPlaceSet(grid, rects, makeSeed(rng, cfg), cfg);
  }
  if (!seeded) return; // grid too small for even one rectangle

  let attempts = 0;
  while (rects.length < target && attempts < maxAttempts) {
    attempts++;
    const anchor = pickAnchor(rng, rects, cfg);
    const { w, h } = sampleDims(rng, cfg, cfg.mode);
    const base = cornerCandidate(anchor, w, h, rng.int(0, 3));
    tryPlaceSet(grid, rects, base, cfg);
  }
}

/**
 * Free generation: rectangles are placed at independent, mode-shaped positions. They
 * still obey the corner-touch rule but may form several separate clusters (used when
 * the "connected" option is off, e.g. for true Islands).
 */
function placeFree(
  grid: Grid,
  rects: Rect[],
  cfg: PatternConfig,
  rng: Rng,
  ctx: GenContext,
  target: number,
  maxAttempts: number,
): void {
  let attempts = 0;
  while (rects.length < target && attempts < maxAttempts) {
    attempts++;
    const { w, h } = sampleDims(rng, cfg, cfg.mode);
    let { x, y } = sampleAnchor(rng, cfg, cfg.mode, w, h, ctx);
    if (cfg.symmetry !== "none") {
      ({ x, y } = clampToSourceRegion(x, y, w, h, cfg));
    }
    tryPlaceSet(grid, rects, { x, y, w, h }, cfg);
  }
}
