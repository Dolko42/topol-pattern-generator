import { describe, it, expect } from "vitest";
import { buildSvgString, isTransparentColor } from "./svg";
import { DEFAULT_CONFIG } from "./presets";
import type { Rect } from "./types";

const rects: Rect[] = [{ x: 0, y: 0, w: 2, h: 2 }];

describe("isTransparentColor", () => {
  it("treats transparent / none / empty as transparent", () => {
    expect(isTransparentColor("transparent")).toBe(true);
    expect(isTransparentColor("none")).toBe(true);
    expect(isTransparentColor("")).toBe(true);
    expect(isTransparentColor("  TRANSPARENT ")).toBe(true);
  });
  it("treats real colors as opaque", () => {
    expect(isTransparentColor("#ffffff")).toBe(false);
    expect(isTransparentColor("#000")).toBe(false);
  });
});

describe("buildSvgString background handling", () => {
  it("omits the background rect when transparent (default)", () => {
    const svg = buildSvgString({ ...DEFAULT_CONFIG, background: "transparent" }, rects);
    // The only <rect> elements should be the foreground rectangle(s), no full-canvas fill.
    const rectCount = (svg.match(/<rect /g) || []).length;
    expect(rectCount).toBe(rects.length);
    expect(svg).not.toContain('fill="transparent"');
  });

  it("includes a background rect when a color is set", () => {
    const svg = buildSvgString({ ...DEFAULT_CONFIG, background: "#f4f1ea" }, rects);
    expect(svg).toContain('fill="#f4f1ea"');
    const rectCount = (svg.match(/<rect /g) || []).length;
    expect(rectCount).toBe(rects.length + 1); // background + foreground
  });
});
