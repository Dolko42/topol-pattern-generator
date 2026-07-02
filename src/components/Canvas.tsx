"use client";

// The central preview workspace: a neutral checkerboard surface with the pattern
// centered on it, supporting wheel-zoom and drag-to-pan plus a fit/reset control.

import { useCallback, useEffect, useRef, useState } from "react";
import PatternSvg from "./PatternSvg";
import { canvasSize } from "@/lib/svg";
import type { PatternConfig, Rect } from "@/lib/types";

interface Props {
  config: PatternConfig;
  rects: readonly Rect[];
  animationEpoch: number;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 12;

export default function Canvas({ config, rects, animationEpoch }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);

  const { width, height } = canvasSize(config);

  /** Scale + center the artwork to fit the container with a margin. */
  const fit = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    const margin = 64;
    const s = Math.min(
      (cw - margin) / width,
      (ch - margin) / height,
      MAX_SCALE,
    );
    const next = Math.max(MIN_SCALE, s);
    setScale(next);
    setTx((cw - width * next) / 2);
    setTy((ch - height * next) / 2);
  }, [width, height]);

  // Fit whenever the artwork's native size changes.
  useEffect(() => {
    fit();
  }, [fit]);

  // Re-fit on container resize.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const factor = Math.exp(-e.deltaY * 0.0015);
      setScale((prev) => {
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev * factor));
        const ratio = next / prev;
        // Keep the point under the cursor fixed while zooming.
        setTx((ptx) => px - (px - ptx) * ratio);
        setTy((pty) => py - (py - pty) * ratio);
        return next;
      });
    },
    [],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, tx, ty };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setTx(drag.current.tx + (e.clientX - drag.current.x));
    setTy(drag.current.ty + (e.clientY - drag.current.y));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        className="workspace-checker h-full w-full cursor-grab active:cursor-grabbing"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <div
          className="origin-top-left"
          style={{
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
            width,
            height,
            boxShadow: "0 10px 40px rgba(0,0,0,0.45)",
          }}
        >
          <PatternSvg
            config={config}
            rects={rects}
            animationEpoch={animationEpoch}
          />
        </div>
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-lg border border-line bg-panel/90 p-1 backdrop-blur">
        <ZoomButton onClick={() => setScale((s) => Math.max(MIN_SCALE, s / 1.2))}>
          −
        </ZoomButton>
        <button
          type="button"
          onClick={fit}
          className="px-2 text-xs tabular-nums text-muted hover:text-ink"
          title="Fit to screen"
        >
          {Math.round(scale * 100)}%
        </button>
        <ZoomButton onClick={() => setScale((s) => Math.min(MAX_SCALE, s * 1.2))}>
          +
        </ZoomButton>
      </div>

      <div className="pointer-events-none absolute bottom-4 right-4 rounded-md border border-line bg-panel/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
        {config.cols}×{config.rows} grid · {rects.length} rects
      </div>
    </div>
  );
}

function ZoomButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-7 w-7 rounded-md text-ink hover:bg-panel-3"
    >
      {children}
    </button>
  );
}
