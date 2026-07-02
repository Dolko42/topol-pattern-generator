// Shared domain types for the rectangle pattern generator.
//
// Coordinate systems used throughout:
//  - "cell" coordinates: integer grid positions (column / row indices).
//  - "pixel" coordinates: SVG user-space units = cell coords * cellSize + padding.
// The generator works entirely in cell space; the renderer maps to pixel space.

export type CompositionMode =
  | "field" // uniform random field
  | "glyph" // centered, symbol-like
  | "maze" // thin corridors, alternating orientation
  | "frame" // dense near the border, sparse interior
  | "islands" // clustered blobs
  | "stripes"; // long bars biased to one axis

export type StudioMode = "pattern" | "icon" | "blog";

export type Symmetry =
  | "none"
  | "horizontal" // mirror left/right across vertical centerline
  | "vertical" // mirror top/bottom across horizontal centerline
  | "radial"; // 4-fold (both axes)

export type AnimationKind =
  | "none"
  | "morph"; // rectangles ease their width/height while corners keep touching

export type SizePresetId = "square" | "landscape" | "portrait" | "custom";

/** A rectangle in CELL coordinates. x,y = top-left cell; w,h = span in cells (>= 1). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The complete, serializable description of a pattern. Seed + config = deterministic output. */
export interface PatternConfig {
  // Canvas
  cols: number;
  rows: number;
  cellSize: number;
  padding: number; // margin around the grid, in pixels
  sizePreset: SizePresetId;

  // Geometry
  minW: number;
  maxW: number;
  minH: number;
  maxH: number;

  // Composition
  mode: CompositionMode;
  density: number; // 0..1 target fill ratio
  complexity: number; // 0..1 scales rectangle count / variety
  hvBias: number; // -1 (tall) .. 0 (neutral) .. 1 (wide)
  symmetry: Symmetry;
  /** When true, every rectangle is corner-connected into a single web (no floaters). */
  connected: boolean;
  seed: string;

  // Style
  background: string;
  foreground: string;
  cornerRadius: number; // pixels; 0 = sharp

  // Animation
  animation: AnimationKind;
  animationSpeed: number; // seconds for one full morph cycle
  animationIntensity: number; // 0..1 how strongly cells stretch/squash
}
