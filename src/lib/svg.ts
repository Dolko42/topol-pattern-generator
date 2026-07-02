// SVG geometry mapping + clean SVG string builder.
//
// The same cell -> pixel mapping (rectToPixel / canvasSize) is used by both the live
// React preview (PatternSvg) and the export string builder, guaranteeing that what
// you see is exactly what you export.

import {
  ANIM_CLASS,
  buildMorphCss,
  buildMorphState,
  isAnimated,
  morphVarsToCssText,
  rectMorphVars,
} from "./animation";
import type { PatternConfig, Rect } from "./types";

/** A background value that means "no fill" — the SVG/PNG is left transparent. */
export function isTransparentColor(color: string): boolean {
  const c = color.trim().toLowerCase();
  return c === "" || c === "transparent" || c === "none";
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Total SVG canvas size in pixels (grid + padding on all sides). */
export function canvasSize(cfg: PatternConfig): { width: number; height: number } {
  return {
    width: cfg.cols * cfg.cellSize + cfg.padding * 2,
    height: cfg.rows * cfg.cellSize + cfg.padding * 2,
  };
}

/** Map a cell-space rectangle into pixel-space for rendering. */
export function rectToPixel(cfg: PatternConfig, r: Rect): PixelRect {
  return {
    x: cfg.padding + r.x * cfg.cellSize,
    y: cfg.padding + r.y * cfg.cellSize,
    width: r.w * cfg.cellSize,
    height: r.h * cfg.cellSize,
  };
}

/** Clamp the corner radius so it never exceeds half of the smallest rectangle side. */
export function effectiveRadius(cfg: PatternConfig, p: PixelRect): number {
  if (cfg.cornerRadius <= 0) return 0;
  return Math.min(cfg.cornerRadius, p.width / 2, p.height / 2);
}

export interface BuildSvgOptions {
  /** Embed CSS keyframes so the exported SVG animates on its own. */
  animated?: boolean;
  /** Pretty-print with indentation/newlines (default true). */
  pretty?: boolean;
}

/**
 * Build a clean, standalone SVG document string for the given pattern.
 * Static export omits all animation markup for the tidiest possible output.
 */
export function buildSvgString(
  cfg: PatternConfig,
  rects: readonly Rect[],
  opts: BuildSvgOptions = {},
): string {
  const animated = !!opts.animated && isAnimated(cfg.animation);
  const pretty = opts.pretty !== false;
  const { width, height } = canvasSize(cfg);
  const nl = pretty ? "\n" : "";
  const ind = pretty ? "  " : "";

  // Crisp edges for sharp pixel-like rects; switch to default AA when rounding corners.
  const rendering = cfg.cornerRadius > 0 ? "auto" : "crispEdges";

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
      `viewBox="0 0 ${width} ${height}" shape-rendering="${rendering}">`,
  );

  // Precompute the breathing grid once; shared by every rectangle so contacts hold.
  const morph = animated ? buildMorphState(cfg) : null;

  if (animated) {
    parts.push(`${ind}<style>${buildMorphCss()}</style>`);
  }

  // Background — omitted entirely when transparent, leaving real alpha.
  if (!isTransparentColor(cfg.background)) {
    parts.push(
      `${ind}<rect x="0" y="0" width="${width}" height="${height}" fill="${cfg.background}"/>`,
    );
  }

  // Foreground rectangles grouped under a single fill (and shared morph duration).
  const groupStyle = animated ? ` style="--dur:${round(cfg.animationSpeed)}s"` : "";
  parts.push(`${ind}<g fill="${cfg.foreground}"${groupStyle}>`);
  rects.forEach((r) => {
    const p = rectToPixel(cfg, r);
    const radius = effectiveRadius(cfg, p);
    const rx = radius > 0 ? ` rx="${round(radius)}"` : "";

    let attrs = `x="${round(p.x)}" y="${round(p.y)}" width="${round(
      p.width,
    )}" height="${round(p.height)}"${rx}`;

    if (animated && morph) {
      const vars = rectMorphVars(morph, r);
      attrs += ` class="${ANIM_CLASS}" style="${morphVarsToCssText(vars)}"`;
    }

    parts.push(`${ind}${ind}<rect ${attrs}/>`);
  });
  parts.push(`${ind}</g>`);
  parts.push(`</svg>`);

  return parts.join(nl);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
