// Export utilities (browser-only): clipboard, file download, PNG raster, HTML snippet,
// JSON config. Each is small and isolated so new export formats are easy to add.

import { buildSvgString } from "./svg";
import { canvasSize } from "./svg";
import type { PatternConfig, Rect } from "./types";

/** Trigger a browser download of arbitrary text content. */
export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  downloadBlob(filename, blob);
}

/** Trigger a browser download of a Blob via a temporary object URL. */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next tick so the click has a chance to start.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Copy text to the clipboard. Resolves true on success. Falls back to a hidden
 * textarea + execCommand when the async clipboard API is unavailable (insecure
 * context, older browsers).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Rasterize an SVG string to a PNG Blob by drawing it onto an offscreen canvas.
 * `scale` multiplies the native pixel size (capped to protect memory).
 */
export function svgToPng(
  svg: string,
  width: number,
  height: number,
  scale = 2,
): Promise<Blob> {
  const safeScale = Math.max(1, Math.min(scale, 8));
  const outW = Math.round(width * safeScale);
  const outH = Math.round(height * safeScale);

  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas 2D context unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, outW, outH);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG encoding failed"));
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load SVG for rasterization"));
    };
    img.src = url;
  });
}

/** A self-contained HTML snippet wrapping the animated SVG (for embedding on the web). */
export function htmlSnippet(cfg: PatternConfig, rects: readonly Rect[]): string {
  const svg = buildSvgString(cfg, rects, { animated: true, pretty: true });
  return `<!-- Pattern: seed "${cfg.seed}", mode "${cfg.mode}" -->
<div class="pattern" style="display:inline-block;line-height:0">
${indent(svg, "  ")}
</div>`;
}

/** The full config as pretty JSON — re-import to reproduce the exact pattern. */
export function jsonConfig(cfg: PatternConfig): string {
  return JSON.stringify({ format: "corner-pattern@1", config: cfg }, null, 2);
}

/** Convenience: native pixel size of the pattern's SVG. */
export function patternPixelSize(cfg: PatternConfig) {
  return canvasSize(cfg);
}

function indent(text: string, pad: string): string {
  return text
    .split("\n")
    .map((line) => pad + line)
    .join("\n");
}
