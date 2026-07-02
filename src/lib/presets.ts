// Default configuration and canvas size presets.

import type { PatternConfig, SizePresetId } from "./types";

/** A good-looking first render — a balanced brutalist field. */
export const DEFAULT_CONFIG: PatternConfig = {
  // Canvas
  cols: 24,
  rows: 24,
  cellSize: 22,
  padding: 32,
  sizePreset: "square",

  // Geometry
  minW: 1,
  maxW: 5,
  minH: 1,
  maxH: 5,

  // Composition
  mode: "field",
  density: 0.5,
  complexity: 0.6,
  hvBias: 0,
  symmetry: "none",
  connected: true,
  seed: "TOPOL1",

  // Style
  background: "transparent",
  foreground: "#16161a",
  cornerRadius: 0,

  // Animation
  animation: "none",
  animationSpeed: 6,
  animationIntensity: 0.5,
};

/** Column/row targets for each non-custom size preset (keeps a sensible aspect). */
export const SIZE_PRESETS: Record<
  Exclude<SizePresetId, "custom">,
  { cols: number; rows: number }
> = {
  square: { cols: 24, rows: 24 },
  landscape: { cols: 36, rows: 20 },
  portrait: { cols: 20, rows: 36 },
};

/** Apply a size preset to a config (no-op for "custom"). */
export function applySizePreset(
  cfg: PatternConfig,
  preset: SizePresetId,
): PatternConfig {
  if (preset === "custom") return { ...cfg, sizePreset: "custom" };
  const { cols, rows } = SIZE_PRESETS[preset];
  return { ...cfg, sizePreset: preset, cols, rows };
}
