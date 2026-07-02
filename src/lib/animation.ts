// Animation: the "Morph" effect.
//
// Rectangles continuously ease their widths/heights — yet every corner contact is
// preserved exactly, never breaking the connected web. The trick: don't animate
// rectangles independently. Instead define a second "breathing" set of GRID LINE
// positions and morph each rectangle from the base grid to the breathing grid and
// back.
//
// Why contacts can never break:
//   - Every rectangle edge sits on a shared grid line; every corner contact is a
//     shared grid-line intersection.
//   - Each rectangle is transformed so its edges map from base line positions to
//     breathing line positions. Two rectangles meeting at an intersection both map
//     that point to the same destination, so they stay coincident.
//   - The transform is translate + non-uniform scale (no rotation), which CSS
//     interpolates component-wise linearly. A point's position is therefore linear
//     in the timeline variable t, so a shared corner stays shared for ALL t — and a
//     single shared, eased t keeps every rectangle in lock-step.
//   - The interpolated line positions are a convex blend of two strictly-increasing
//     sequences, hence still strictly increasing: no cell collapses, no overlap or
//     edge-sharing is ever introduced.

import { createRng } from "./random";
import type { AnimationKind, PatternConfig, Rect } from "./types";

/** Class applied to every animated rectangle. */
export const ANIM_CLASS = "rkit";

/** Whether a kind animates at all. */
export function isAnimated(kind: AnimationKind): boolean {
  return kind !== "none";
}

/** Per-axis base + breathing grid-line positions (pixel coordinates). */
export interface MorphState {
  xBase: number[]; // length cols + 1
  xBreathe: number[];
  yBase: number[]; // length rows + 1
  yBreathe: number[];
}

/**
 * Build the breathing grid. `xBase`/`yBase` are the regular lines; `xBreathe`/
 * `yBreathe` are a seeded perturbation where each cell is scaled by a random factor,
 * then renormalized so the overall canvas size is unchanged (lines stay pinned at the
 * padding edges). Deterministic for a given seed.
 */
export function buildMorphState(cfg: PatternConfig): MorphState {
  const rng = createRng(`${cfg.seed}::morph`);
  // Intensity 0..1 -> how far cells stretch/squash (kept < 1 so a cell never hits 0).
  const amp = 0.12 + cfg.animationIntensity * 0.7;

  const axis = (n: number): { base: number[]; breathe: number[] } => {
    const base: number[] = [];
    for (let i = 0; i <= n; i++) base.push(cfg.padding + i * cfg.cellSize);

    // Random positive factor per cell, then renormalize so the total span matches.
    const factors: number[] = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const f = 1 + (rng.next() * 2 - 1) * amp; // in (1-amp, 1+amp), always > 0
      factors.push(f);
      sum += f;
    }
    const span = n * cfg.cellSize;
    const breathe: number[] = [cfg.padding];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      acc += (factors[i] / sum) * span;
      breathe.push(cfg.padding + acc);
    }
    return { base, breathe };
  };

  const x = axis(cfg.cols);
  const y = axis(cfg.rows);
  return { xBase: x.base, xBreathe: x.breathe, yBase: y.base, yBreathe: y.breathe };
}

/**
 * The translate/scale a rectangle needs to go from its base geometry to its breathing
 * geometry. Returned as plain numbers; consumers turn them into CSS custom properties.
 */
export interface MorphVars {
  tx: number; // translate x (px) at full breathe
  ty: number;
  sx: number; // scale x at full breathe
  sy: number;
}

export function rectMorphVars(state: MorphState, r: Rect): MorphVars {
  const ax = state.xBase[r.x];
  const aw = state.xBase[r.x + r.w] - ax;
  const ay = state.yBase[r.y];
  const ah = state.yBase[r.y + r.h] - ay;

  const bx = state.xBreathe[r.x];
  const bw = state.xBreathe[r.x + r.w] - bx;
  const by = state.yBreathe[r.y];
  const bh = state.yBreathe[r.y + r.h] - by;

  return {
    tx: round(bx - ax),
    ty: round(by - ay),
    sx: round(aw === 0 ? 1 : bw / aw),
    sy: round(ah === 0 ? 1 : bh / ah),
  };
}

/**
 * The shared CSS for the morph animation: a registered custom property `--t` eased
 * 0 -> 1 -> 0, and the transform every rectangle applies from its own `--tx/--ty/
 * --sx/--sy` custom properties. `--dur` controls the cycle length.
 */
export function buildMorphCss(): string {
  return `@property --t{syntax:"<number>";inherits:false;initial-value:0;}
@keyframes rk-morph{0%{--t:0}50%{--t:1}100%{--t:0}}
.${ANIM_CLASS}{transform-box:fill-box;transform-origin:0 0;will-change:transform;` +
    `transform:translate(calc(var(--tx,0)*var(--t)*1px),calc(var(--ty,0)*var(--t)*1px)) ` +
    `scale(calc(1 + (var(--sx,1) - 1)*var(--t)),calc(1 + (var(--sy,1) - 1)*var(--t)));` +
    `animation:rk-morph var(--dur,6s) ease-in-out infinite;}`;
}

/** Inline CSS-variable declarations for one rectangle (for SVG string export). */
export function morphVarsToCssText(v: MorphVars): string {
  return `--tx:${v.tx};--ty:${v.ty};--sx:${v.sx};--sy:${v.sy};`;
}

/** Inline CSS-variable declarations as a React style object. */
export function morphVarsToReactStyle(v: MorphVars): React.CSSProperties {
  return {
    ["--tx" as string]: String(v.tx),
    ["--ty" as string]: String(v.ty),
    ["--sx" as string]: String(v.sx),
    ["--sy" as string]: String(v.sy),
  } as React.CSSProperties;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
