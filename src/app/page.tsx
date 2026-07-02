"use client";

// Main application: holds the single source-of-truth config, derives the pattern
// deterministically, and wires the sidebar / canvas / topbar / export together.

import { useCallback, useMemo, useState } from "react";
import Canvas from "@/components/Canvas";
import Sidebar, { type ExportActions } from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { generate } from "@/lib/generator";
import { DEFAULT_ICON_CONFIG, generateIcon, type IconConfig } from "@/lib/icon";
import { randomSeed } from "@/lib/random";
import { buildSvgString } from "@/lib/svg";
import {
  copyText,
  downloadBlob,
  downloadText,
  htmlSnippet,
  jsonConfig,
  patternPixelSize,
  svgToPng,
} from "@/lib/export";
import { DEFAULT_CONFIG } from "@/lib/presets";
import type { PatternConfig, StudioMode } from "@/lib/types";

export default function Page() {
  const [studioMode, setStudioMode] = useState<StudioMode>("pattern");
  const [config, setConfig] = useState<PatternConfig>(DEFAULT_CONFIG);
  const [iconConfig, setIconConfig] = useState<IconConfig>(DEFAULT_ICON_CONFIG);
  const [pngScale, setPngScale] = useState(2);
  const [animationEpoch, setAnimationEpoch] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Deterministic: same config => same rects. Cheap enough to run on every change.
  const { config: norm, rects } = useMemo(() => generate(config), [config]);
  const { config: iconNorm, rects: iconRects } = useMemo(
    () => generateIcon(iconConfig),
    [iconConfig],
  );
  const animated = config.animation !== "none";

  const patch = useCallback((p: Partial<PatternConfig>) => {
    setConfig((c) => ({ ...c, ...p }));
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 1800);
  }, []);

  const randomizeSeed = useCallback(() => {
    patch({ seed: randomSeed() });
    setAnimationEpoch((e) => e + 1);
  }, [patch]);

  const patchIcon = useCallback((p: Partial<IconConfig>) => {
    setIconConfig((c) => ({ ...c, ...p }));
  }, []);

  const randomizeIcon = useCallback(() => {
    patchIcon({ seed: randomSeed() });
  }, [patchIcon]);

  const replay = useCallback(() => setAnimationEpoch((e) => e + 1), []);

  // ---- Exports (use the normalized config so output matches the preview) ----
  const baseName = `corner-${norm.seed}`;

  const copySvg = useCallback(async () => {
    const svg = buildSvgString(norm, rects, { animated: false });
    flash((await copyText(svg)) ? "SVG copied" : "Copy failed");
  }, [norm, rects, flash]);

  const downloadSvg = useCallback(() => {
    const svg = buildSvgString(norm, rects, { animated: false });
    downloadText(`${baseName}.svg`, svg, "image/svg+xml");
    flash("SVG downloaded");
  }, [norm, rects, baseName, flash]);

  const downloadAnimatedSvg = useCallback(() => {
    if (!animated) return flash("Pick an animation first");
    const svg = buildSvgString(norm, rects, { animated: true });
    downloadText(`${baseName}-animated.svg`, svg, "image/svg+xml");
    flash("Animated SVG downloaded");
  }, [norm, rects, baseName, animated, flash]);

  const downloadPng = useCallback(async () => {
    try {
      const svg = buildSvgString(norm, rects, { animated: false });
      const { width, height } = patternPixelSize(norm);
      const blob = await svgToPng(svg, width, height, pngScale);
      downloadBlob(`${baseName}@${pngScale}x.png`, blob);
      flash("PNG downloaded");
    } catch {
      flash("PNG export failed");
    }
  }, [norm, rects, baseName, pngScale, flash]);

  const copyHtml = useCallback(async () => {
    if (!animated) return flash("Pick an animation first");
    const html = htmlSnippet(norm, rects);
    flash((await copyText(html)) ? "HTML snippet copied" : "Copy failed");
  }, [norm, rects, animated, flash]);

  const downloadJson = useCallback(() => {
    downloadText(`${baseName}.json`, jsonConfig(config), "application/json");
    flash("Config saved");
  }, [config, baseName, flash]);

  const copyIconSvg = useCallback(async () => {
    const svg = buildSvgString(iconNorm, iconRects, { animated: false });
    flash((await copyText(svg)) ? "Icon SVG copied" : "Copy failed");
  }, [iconNorm, iconRects, flash]);

  const actions: ExportActions = {
    copySvg,
    downloadSvg,
    downloadPng,
    downloadAnimatedSvg,
    copyHtml,
    downloadJson,
    pngScale,
    setPngScale,
    rectCount: rects.length,
    animated,
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0f0f12] text-ink">
      <Sidebar
        studioMode={studioMode}
        onStudioModeChange={setStudioMode}
        config={config}
        patch={patch}
        onRandomizeSeed={randomizeSeed}
        actions={actions}
        iconConfig={iconConfig}
        patchIcon={patchIcon}
        onRandomizeIcon={randomizeIcon}
        onCopyIconSvg={copyIconSvg}
        iconRectCount={iconRects.length}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        {studioMode === "pattern" && (
          <Topbar
            seed={norm.seed}
            label="Pattern"
            detail={norm.mode}
            animated={animated}
            onRandomize={randomizeSeed}
            onReplay={replay}
            onCopySvg={copySvg}
            onDownloadSvg={downloadSvg}
          />
        )}
        {studioMode === "icon" && (
          <Topbar
            seed={iconNorm.seed}
            label="Icon"
            detail={`${iconNorm.cols}×${iconNorm.rows} square`}
            onRandomize={randomizeIcon}
            onCopySvg={copyIconSvg}
            randomizeLabel="Randomize"
          />
        )}
        {studioMode === "blog" && (
          <Topbar
            seed="next"
            label="Blog Cover"
            detail="not built yet"
            onRandomize={() => flash("Blog cover mode is next")}
            onCopySvg={() => flash("Blog cover export is next")}
            randomizeLabel="Randomize"
          />
        )}
        <div className="relative min-h-0 flex-1">
          {studioMode === "pattern" && (
            <Canvas config={norm} rects={rects} animationEpoch={animationEpoch} />
          )}
          {studioMode === "icon" && (
            <Canvas config={iconNorm} rects={iconRects} animationEpoch={0} />
          )}
          {studioMode === "blog" && (
            <div className="workspace-checker flex h-full w-full items-center justify-center">
              <div className="rounded-lg border border-line bg-panel/90 px-4 py-3 text-sm text-muted">
                Blog cover mode is ready as a tab. Generator coming next.
              </div>
            </div>
          )}
          {studioMode === "pattern" && rects.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-lg border border-line bg-panel/90 px-4 py-3 text-sm text-muted">
                No rectangles placed — try raising density or lowering min sizes.
              </div>
            </div>
          )}
          {toast && (
            <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-md border border-accent/40 bg-panel/95 px-3 py-1.5 text-xs text-ink shadow-lg backdrop-blur">
              {toast}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
