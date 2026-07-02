"use client";

// Collapsible section used to group sidebar controls (Canvas, Geometry, etc.).

import { useState } from "react";

export default function ControlGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line/70">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
          {title}
        </span>
        <span className={"text-muted transition-transform " + (open ? "rotate-90" : "")}>
          ›
        </span>
      </button>
      {open && <div className="flex flex-col gap-3.5 px-4 pb-4">{children}</div>}
    </section>
  );
}
