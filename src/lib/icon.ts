import { isConnectedSet, isLegalSet, rectsTouchCorner } from "./geometry";
import { createRng, type Rng } from "./random";
import type { PatternConfig, Rect, Symmetry } from "./types";

export interface IconConfig {
  gridSize: number;
  cellSize: number;
  padding: number;
  seed: string;
  background: string;
  foreground: string;
  cornerRadius: number;
  symmetry: Symmetry;
}

export const DEFAULT_ICON_CONFIG: IconConfig = {
  gridSize: 12,
  cellSize: 32,
  padding: 0,
  seed: "ICON1",
  background: "transparent",
  foreground: "#ffffff",
  cornerRadius: 0,
  symmetry: "horizontal",
};

export interface IconGenerateResult {
  config: PatternConfig;
  rects: Rect[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeIconConfig(cfg: IconConfig): IconConfig {
  let gridSize = clamp(Math.round(cfg.gridSize), 8, 32);
  if (gridSize % 2 !== 0) gridSize += gridSize >= 32 ? -1 : 1;

  return {
    ...cfg,
    gridSize,
    cellSize: clamp(Math.round(cfg.cellSize), 8, 96),
    padding: clamp(Math.round(cfg.padding), 0, 256),
    cornerRadius: clamp(Math.round(cfg.cornerRadius), 0, 100),
  };
}

function toPatternConfig(cfg: IconConfig): PatternConfig {
  return {
    cols: cfg.gridSize,
    rows: cfg.gridSize,
    cellSize: cfg.cellSize,
    padding: cfg.padding,
    sizePreset: "square",
    minW: 1,
    maxW: Math.ceil(cfg.gridSize / 3),
    minH: 1,
    maxH: Math.ceil(cfg.gridSize / 3),
    mode: "glyph",
    density: 0.35,
    complexity: 0.35,
    hvBias: 0,
    symmetry: cfg.symmetry,
    connected: true,
    seed: cfg.seed,
    background: cfg.background,
    foreground: cfg.foreground,
    cornerRadius: cfg.cornerRadius,
    animation: "none",
    animationSpeed: 6,
    animationIntensity: 0,
  };
}

function mirrorX(r: Rect, n: number): Rect {
  return { ...r, x: n - r.x - r.w };
}

function mirrorY(r: Rect, n: number): Rect {
  return { ...r, y: n - r.y - r.h };
}

function copiesForSymmetry(r: Rect, n: number, symmetry: Symmetry): Rect[] {
  if (symmetry === "horizontal") return dedupe([r, mirrorX(r, n)]);
  if (symmetry === "vertical") return dedupe([r, mirrorY(r, n)]);
  if (symmetry === "radial") {
    return dedupe([r, mirrorX(r, n), mirrorY(r, n), mirrorX(mirrorY(r, n), n)]);
  }
  return [r];
}

function dedupe(rects: Rect[]): Rect[] {
  const seen = new Set<string>();
  return rects.filter((r) => {
    const key = `${r.x},${r.y},${r.w},${r.h}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function touchedSides(rects: readonly Rect[], n: number): number {
  let sides = 0;
  if (rects.some((r) => r.x === 0)) sides++;
  if (rects.some((r) => r.y === 0)) sides++;
  if (rects.some((r) => r.x + r.w === n)) sides++;
  if (rects.some((r) => r.y + r.h === n)) sides++;
  return sides;
}

export function everyRectTouchesCorner(rects: readonly Rect[]): boolean {
  return rects.every((rect, i) =>
    rects.some((other, j) => i !== j && rectsTouchCorner(rect, other)),
  );
}

export function hasNoSquareRects(rects: readonly Rect[]): boolean {
  return rects.every((r) => r.w !== r.h);
}

function hasConfiguredSymmetry(
  rects: readonly Rect[],
  n: number,
  symmetry: Symmetry,
): boolean {
  const keys = new Set(rects.map((r) => `${r.x},${r.y},${r.w},${r.h}`));
  return rects.every((r) =>
    copiesForSymmetry(r, n, symmetry).every((c) =>
      keys.has(`${c.x},${c.y},${c.w},${c.h}`),
    ),
  );
}

function partition(rng: Rng, total: number, count: number): number[] {
  let remaining = total;
  const out: number[] = [];

  for (let i = 0; i < count; i++) {
    const left = count - i - 1;
    if (left === 0) {
      out.push(remaining);
      break;
    }
    const max = remaining - left;
    const average = remaining / (left + 1);
    const next = rng.int(1, Math.max(1, Math.min(max, Math.ceil(average * 1.8))));
    out.push(next);
    remaining -= next;
  }

  return out;
}

type Corner = "tl" | "tr" | "bl" | "br";

function transformFromTopLeft(r: Rect, n: number, corner: Corner): Rect {
  if (corner === "tr") return mirrorX(r, n);
  if (corner === "bl") return mirrorY(r, n);
  if (corner === "br") return mirrorX(mirrorY(r, n), n);
  return r;
}

function pathToCorner(
  rng: Rng,
  n: number,
  targetX: number,
  targetY: number,
  corner: Corner,
): Rect[] {
  const steps = rng.int(1, Math.min(3, targetX, targetY));
  const widths = partition(rng, targetX, steps);
  const heights = partition(rng, targetY, steps);
  const rects: Rect[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < steps; i++) {
    rects.push(transformFromTopLeft({ x, y, w: widths[i], h: heights[i] }, n, corner));
    x += widths[i];
    y += heights[i];
  }
  return rects;
}

function centerRect(rng: Rng, n: number, symmetry: Symmetry): Rect {
  const wideCenter = rng.chance(0.5);
  const w = wideCenter ? 4 : 2;
  const h = wideCenter ? 2 : 4;
  const centeredX = symmetry === "horizontal" || symmetry === "radial";
  const centeredY = symmetry === "vertical" || symmetry === "radial";
  return {
    x: centeredX ? n / 2 - w / 2 : rng.int(2, n - w - 2),
    y: centeredY ? n / 2 - h / 2 : rng.int(2, n - h - 2),
    w,
    h,
  };
}

function buildCandidate(rng: Rng, n: number, symmetry: Symmetry): Rect[] {
  const center = centerRect(rng, n, symmetry);
  const base: Rect[] = [center];

  if (symmetry === "horizontal") {
    base.push(...pathToCorner(rng, n, center.x, center.y, "tl"));
    base.push(...pathToCorner(rng, n, center.x, n - center.y - center.h, "bl"));
  } else if (symmetry === "vertical") {
    base.push(...pathToCorner(rng, n, center.x, center.y, "tl"));
    base.push(...pathToCorner(rng, n, n - center.x - center.w, center.y, "tr"));
  } else if (symmetry === "radial") {
    base.push(...pathToCorner(rng, n, center.x, center.y, "tl"));
  } else {
    base.push(...pathToCorner(rng, n, center.x, center.y, "tl"));
    base.push(...pathToCorner(rng, n, n - center.x - center.w, n - center.y - center.h, "br"));
  }

  return dedupe(base.flatMap((r) => copiesForSymmetry(r, n, symmetry)));
}

function fallback(n: number, symmetry: Symmetry): Rect[] {
  const center: Rect = { x: n / 2 - 1, y: n / 2 - 2, w: 2, h: 4 };
  const base = [
    center,
    { x: 0, y: 0, w: center.x, h: center.y },
    { x: 0, y: center.y + center.h, w: center.x, h: n - center.y - center.h },
  ];
  return dedupe(base.flatMap((r) => copiesForSymmetry(r, n, symmetry)));
}

export function generateIcon(rawConfig: IconConfig): IconGenerateResult {
  const iconConfig = normalizeIconConfig(rawConfig);
  const n = iconConfig.gridSize;
  const rng = createRng(`${iconConfig.seed}::icon-symbol::${iconConfig.symmetry}`);

  for (let attempt = 0; attempt < 400; attempt++) {
    const rects = buildCandidate(rng, n, iconConfig.symmetry);
    if (
      rects.length >= 4 &&
      isLegalSet(rects) &&
      touchedSides(rects, n) >= 3 &&
      hasNoSquareRects(rects) &&
      everyRectTouchesCorner(rects) &&
      isConnectedSet(rects) &&
      hasConfiguredSymmetry(rects, n, iconConfig.symmetry)
    ) {
      return { config: toPatternConfig(iconConfig), rects };
    }
  }

  return { config: toPatternConfig(iconConfig), rects: fallback(n, iconConfig.symmetry) };
}
