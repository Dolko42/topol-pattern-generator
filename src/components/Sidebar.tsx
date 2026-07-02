"use client";

// The left control sidebar: every creative parameter, grouped into collapsible
// sections (Canvas · Geometry · Composition · Style · Animation · Export).

import ControlGroup from "./ControlGroup";
import {
  ColorField,
  NumberField,
  SeedField,
  Segmented,
  Select,
  Slider,
  Toggle,
} from "./controls";
import { applySizePreset } from "@/lib/presets";
import { isTransparentColor } from "@/lib/svg";
import type {
  CompositionMode,
  PatternConfig,
  SizePresetId,
  Symmetry,
} from "@/lib/types";

export interface ExportActions {
  copySvg: () => void;
  downloadSvg: () => void;
  downloadPng: () => void;
  downloadAnimatedSvg: () => void;
  copyHtml: () => void;
  downloadJson: () => void;
  pngScale: number;
  setPngScale: (s: number) => void;
  rectCount: number;
  animated: boolean;
}

interface Props {
  config: PatternConfig;
  patch: (p: Partial<PatternConfig>) => void;
  onRandomizeSeed: () => void;
  actions: ExportActions;
}

const MODE_OPTIONS: { value: CompositionMode; label: string }[] = [
  { value: "field", label: "Field" },
  { value: "glyph", label: "Glyph" },
  { value: "maze", label: "Maze" },
  { value: "frame", label: "Frame" },
  { value: "islands", label: "Islands" },
  { value: "stripes", label: "Stripes" },
];

const SYMMETRY_OPTIONS: { value: Symmetry; label: string }[] = [
  { value: "none", label: "None" },
  { value: "horizontal", label: "Mirror H" },
  { value: "vertical", label: "Mirror V" },
  { value: "radial", label: "Radial" },
];

const SIZE_OPTIONS: { value: SizePresetId; label: string }[] = [
  { value: "square", label: "Square" },
  { value: "landscape", label: "Land" },
  { value: "portrait", label: "Port" },
  { value: "custom", label: "Custom" },
];

function ExportButton({
  children,
  onClick,
  primary,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-md border px-2.5 py-2 text-xs transition-colors " +
        (primary
          ? "border-accent/60 bg-accent/15 text-ink hover:bg-accent/25"
          : "border-line bg-panel-3 text-muted hover:border-line/80 hover:text-ink")
      }
    >
      {children}
    </button>
  );
}

export default function Sidebar({ config, patch, onRandomizeSeed, actions }: Props) {
  return (
    <aside className="thin-scroll flex h-full w-[300px] shrink-0 flex-col overflow-y-auto border-r border-line bg-panel">
      <div className="flex items-center gap-2 border-b border-line px-4 py-4">
        <div className="grid grid-cols-2 gap-0.5">
          <span className="block h-2.5 w-2.5 bg-ink" />
          <span className="block h-2.5 w-2.5 bg-transparent" />
          <span className="block h-2.5 w-2.5 bg-transparent" />
          <span className="block h-2.5 w-2.5 bg-ink" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-wide text-ink">CORNER</div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted">
            pattern studio
          </div>
        </div>
      </div>

      <ControlGroup title="Canvas">
        <Segmented<SizePresetId>
          label="Size preset"
          value={config.sizePreset}
          options={SIZE_OPTIONS}
          columns={4}
          onChange={(v) => patch(applySizePreset(config, v))}
        />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Columns"
            value={config.cols}
            min={1}
            max={400}
            onChange={(v) => patch({ cols: v, sizePreset: "custom" })}
          />
          <NumberField
            label="Rows"
            value={config.rows}
            min={1}
            max={400}
            onChange={(v) => patch({ rows: v, sizePreset: "custom" })}
          />
        </div>
        <Slider
          label="Cell size"
          value={config.cellSize}
          min={2}
          max={60}
          onChange={(v) => patch({ cellSize: v })}
          format={(v) => `${v}px`}
        />
        <Slider
          label="Padding"
          value={config.padding}
          min={0}
          max={160}
          onChange={(v) => patch({ padding: v })}
          format={(v) => `${v}px`}
        />
      </ControlGroup>

      <ControlGroup title="Geometry">
        <div className="grid grid-cols-2 gap-2">
          <Slider
            label="Min width"
            value={config.minW}
            min={1}
            max={config.cols}
            onChange={(v) => patch({ minW: v })}
          />
          <Slider
            label="Max width"
            value={config.maxW}
            min={1}
            max={config.cols}
            onChange={(v) => patch({ maxW: v })}
          />
          <Slider
            label="Min height"
            value={config.minH}
            min={1}
            max={config.rows}
            onChange={(v) => patch({ minH: v })}
          />
          <Slider
            label="Max height"
            value={config.maxH}
            min={1}
            max={config.rows}
            onChange={(v) => patch({ maxH: v })}
          />
        </div>
        <Slider
          label="Horizontal ↔ Vertical bias"
          value={config.hvBias}
          min={-1}
          max={1}
          step={0.05}
          onChange={(v) => patch({ hvBias: v })}
          format={(v) =>
            v === 0 ? "neutral" : v > 0 ? `wide ${v.toFixed(2)}` : `tall ${(-v).toFixed(2)}`
          }
        />
      </ControlGroup>

      <ControlGroup title="Composition">
        <Segmented<CompositionMode>
          label="Mode"
          value={config.mode}
          options={MODE_OPTIONS}
          columns={3}
          onChange={(v) => patch({ mode: v })}
        />
        <Segmented<Symmetry>
          label="Symmetry"
          value={config.symmetry}
          options={SYMMETRY_OPTIONS}
          columns={4}
          onChange={(v) => patch({ symmetry: v })}
        />
        <Toggle
          label="Connected web (corner-linked)"
          checked={config.connected}
          onChange={(v) => patch({ connected: v })}
        />
        {!config.connected && config.mode !== "islands" && (
          <p className="-mt-1 text-[11px] leading-relaxed text-muted">
            Off: rectangles may float as separate clusters.
          </p>
        )}
        <Slider
          label="Density"
          value={config.density}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => patch({ density: v })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <Slider
          label="Complexity"
          value={config.complexity}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => patch({ complexity: v })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <SeedField
          value={config.seed}
          onChange={(v) => patch({ seed: v })}
          onRandomize={onRandomizeSeed}
        />
      </ControlGroup>

      <ControlGroup title="Style">
        <Toggle
          label="Transparent background"
          checked={isTransparentColor(config.background)}
          onChange={(v) => patch({ background: v ? "transparent" : "#f4f1ea" })}
        />
        {!isTransparentColor(config.background) && (
          <ColorField
            label="Background"
            value={config.background}
            onChange={(v) => patch({ background: v })}
          />
        )}
        <ColorField
          label="Rectangles"
          value={config.foreground}
          onChange={(v) => patch({ foreground: v })}
        />
        <Slider
          label="Corner radius"
          value={config.cornerRadius}
          min={0}
          max={40}
          onChange={(v) => patch({ cornerRadius: v })}
          format={(v) => `${v}px`}
        />
      </ControlGroup>

      <ControlGroup title="Animation" defaultOpen={false}>
        <Toggle
          label="Morph (breathing rectangles)"
          checked={config.animation === "morph"}
          onChange={(v) => patch({ animation: v ? "morph" : "none" })}
        />
        <p className="-mt-1 text-[11px] leading-relaxed text-muted">
          Widths &amp; heights ease in and out while every corner stays connected.
        </p>
        {config.animation === "morph" && (
          <>
            <Slider
              label="Cycle duration"
              value={config.animationSpeed}
              min={1}
              max={20}
              step={0.5}
              onChange={(v) => patch({ animationSpeed: v })}
              format={(v) => `${v.toFixed(1)}s`}
            />
            <Slider
              label="Intensity"
              value={config.animationIntensity}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => patch({ animationIntensity: v })}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </>
        )}
      </ControlGroup>

      <ControlGroup title="Export" defaultOpen={false}>
        <div className="text-[11px] text-muted">
          {actions.rectCount} rectangles
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ExportButton primary onClick={actions.copySvg}>
            Copy SVG
          </ExportButton>
          <ExportButton onClick={actions.downloadSvg}>Download SVG</ExportButton>
          <ExportButton onClick={actions.downloadPng}>Download PNG</ExportButton>
          <ExportButton
            onClick={actions.downloadAnimatedSvg}
          >
            Animated SVG
          </ExportButton>
          <ExportButton onClick={actions.copyHtml}>Copy HTML</ExportButton>
          <ExportButton onClick={actions.downloadJson}>Save JSON</ExportButton>
        </div>
        <Select
          label="PNG scale"
          value={String(actions.pngScale)}
          options={[
            { value: "1", label: "1× (native)" },
            { value: "2", label: "2×" },
            { value: "3", label: "3×" },
            { value: "4", label: "4×" },
          ]}
          onChange={(v) => actions.setPngScale(Number(v))}
        />
        {!actions.animated && (
          <p className="text-[11px] leading-relaxed text-muted">
            Choose an animation type to enable Animated SVG / HTML export.
          </p>
        )}
      </ControlGroup>
    </aside>
  );
}
