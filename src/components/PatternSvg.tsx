"use client";

// Live React render of a pattern. Uses the same geometry mapping and morph helpers as
// the SVG string exporter, so the preview is pixel-identical to exports.

import { useMemo } from "react";
import {
  ANIM_CLASS,
  buildMorphCss,
  buildMorphState,
  isAnimated,
  morphVarsToReactStyle,
  rectMorphVars,
} from "@/lib/animation";
import {
  canvasSize,
  effectiveRadius,
  isTransparentColor,
  rectToPixel,
} from "@/lib/svg";
import type { PatternConfig, Rect } from "@/lib/types";

interface Props {
  config: PatternConfig;
  rects: readonly Rect[];
  /** Re-mount key to restart animations on demand (e.g. after regenerate). */
  animationEpoch?: number;
}

export default function PatternSvg({ config, rects, animationEpoch = 0 }: Props) {
  const { width, height } = canvasSize(config);
  const animated = isAnimated(config.animation);

  // Breathing grid + shared morph CSS are recomputed only when relevant inputs change.
  const morph = useMemo(
    () => (animated ? buildMorphState(config) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [animated, config.seed, config.cols, config.rows, config.cellSize, config.padding, config.animationIntensity],
  );
  const css = useMemo(() => (animated ? buildMorphCss() : ""), [animated]);

  const groupStyle = animated
    ? ({ ["--dur" as string]: `${config.animationSpeed}s` } as React.CSSProperties)
    : undefined;

  return (
    <svg
      key={animationEpoch}
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering={config.cornerRadius > 0 ? "auto" : "crispEdges"}
      style={{ display: "block", maxWidth: "100%", height: "auto" }}
    >
      {animated && <style>{css}</style>}
      {!isTransparentColor(config.background) && (
        <rect x={0} y={0} width={width} height={height} fill={config.background} />
      )}
      <g fill={config.foreground} style={groupStyle}>
        {rects.map((r, i) => {
          const p = rectToPixel(config, r);
          const radius = effectiveRadius(config, p);
          const vars = animated && morph ? rectMorphVars(morph, r) : null;
          return (
            <rect
              key={i}
              x={p.x}
              y={p.y}
              width={p.width}
              height={p.height}
              rx={radius || undefined}
              className={vars ? ANIM_CLASS : undefined}
              style={vars ? morphVarsToReactStyle(vars) : undefined}
            />
          );
        })}
      </g>
    </svg>
  );
}
