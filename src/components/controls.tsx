"use client";

// Small, styled form primitives for the control sidebar. Kept deliberately plain and
// consistent so the sidebar reads like a design tool rather than a native form.

import { useId } from "react";

function Label({ children, value }: { children: React.ReactNode; value?: string }) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <span className="text-[11px] uppercase tracking-wider text-muted">{children}</span>
      {value !== undefined && (
        <span className="font-mono text-[11px] text-ink/80">{value}</span>
      )}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div>
      <Label value={format ? format(value) : String(value)}>{label}</Label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-md border border-line bg-panel-3 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent/60"
      />
    </div>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
}

/** Compact dropdown for longer option lists. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full cursor-pointer rounded-md border border-line bg-panel-3 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent/60"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Segmented button group for short enums (nicer than a dropdown). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 2,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  columns?: number;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))` }}
      >
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={
                "rounded-md border px-2 py-1.5 text-xs transition-colors " +
                (active
                  ? "border-accent/60 bg-accent/15 text-ink"
                  : "border-line bg-panel-3 text-muted hover:border-line/80 hover:text-ink")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex items-center gap-2 rounded-md border border-line bg-panel-3 px-2 py-1.5">
        <label
          htmlFor={id}
          className="h-6 w-6 shrink-0 cursor-pointer rounded border border-line"
          style={{ background: value }}
        />
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent font-mono text-sm text-ink outline-none"
          spellCheck={false}
        />
      </div>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-md border border-line bg-panel-3 px-2.5 py-1.5"
    >
      <span className="text-[11px] uppercase tracking-wider text-muted">{label}</span>
      <span
        className={
          "relative h-4 w-7 rounded-full transition-colors " +
          (checked ? "bg-accent/70" : "bg-line")
        }
      >
        <span
          className={
            "absolute top-0.5 h-3 w-3 rounded-full bg-ink transition-all " +
            (checked ? "left-3.5" : "left-0.5")
          }
        />
      </span>
    </button>
  );
}

export function SeedField({
  value,
  onChange,
  onRandomize,
}: {
  value: string;
  onChange: (v: string) => void;
  onRandomize: () => void;
}) {
  return (
    <div>
      <Label>Seed</Label>
      <div className="flex gap-1">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          className="w-full rounded-md border border-line bg-panel-3 px-2.5 py-1.5 font-mono text-sm text-ink outline-none focus:border-accent/60"
        />
        <button
          type="button"
          onClick={onRandomize}
          title="Random seed"
          className="shrink-0 rounded-md border border-line bg-panel-3 px-2.5 text-sm text-muted hover:border-accent/60 hover:text-ink"
        >
          ⟳
        </button>
      </div>
    </div>
  );
}
