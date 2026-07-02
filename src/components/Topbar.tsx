"use client";

// Top action bar above the canvas: quick global actions (new pattern, replay
// animation, copy / download SVG).

interface Props {
  seed: string;
  label: string;
  detail: string;
  animated?: boolean;
  onRandomize: () => void;
  onReplay?: () => void;
  onCopySvg: () => void;
  onDownloadSvg?: () => void;
  randomizeLabel?: string;
}

function Btn({
  children,
  onClick,
  primary,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={
        "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors " +
        (primary
          ? "border-accent/60 bg-accent/15 text-ink hover:bg-accent/25"
          : "border-line bg-panel-2 text-muted hover:border-line/80 hover:text-ink")
      }
    >
      {children}
    </button>
  );
}

export default function Topbar({
  seed,
  label,
  detail,
  animated = false,
  onRandomize,
  onReplay,
  onCopySvg,
  onDownloadSvg,
  randomizeLabel = "Randomize",
}: Props) {
  return (
    <header className="flex shrink-0 items-center justify-between border-b border-line bg-panel px-4 py-2.5">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="capitalize text-ink">{label}</span>
        <span className="text-line">·</span>
        <span>{detail}</span>
        <span className="text-line">·</span>
        <span className="font-mono">seed {seed}</span>
      </div>
      <div className="flex items-center gap-2">
        {animated && onReplay && (
          <Btn onClick={onReplay} title="Restart animation">
            ↻ Replay
          </Btn>
        )}
        <Btn onClick={onCopySvg} title="Copy SVG markup to clipboard">
          Copy SVG
        </Btn>
        {onDownloadSvg && (
          <Btn onClick={onDownloadSvg} title="Download .svg file">
            Download
          </Btn>
        )}
        <Btn primary onClick={onRandomize} title="Generate a new random result">
          ⟳ {randomizeLabel}
        </Btn>
      </div>
    </header>
  );
}
