"use client";

import { EQUATION_LENGTH, FeedbackColor } from "@/lib/game/constants";

interface EquationGridRowProps {
  value: string;
  feedback?: FeedbackColor[] | null;
  activeIndex?: number | null;
  onSelectCell?: (index: number) => void;
  masked?: boolean;
  isTimeout?: boolean;
  compact?: boolean;
  animateReveal?: boolean;
}

function getFeedbackClasses(color: FeedbackColor) {
  switch (color) {
    case "GREEN":
      return "bg-emerald-600/90 border-emerald-400/70 text-white shadow-[0_0_12px_rgba(16,185,129,0.2)]";
    case "YELLOW":
      return "bg-amber-500/90 border-amber-300/70 text-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.18)]";
    case "RED":
      return "bg-red-700/85 border-red-400/55 text-white";
  }
}

export function EquationGridRow({
  value,
  feedback,
  activeIndex = null,
  onSelectCell,
  masked = false,
  isTimeout = false,
  compact = false,
  animateReveal = false,
}: EquationGridRowProps) {
  const cells = Array.from({ length: EQUATION_LENGTH }, (_, i) => value[i] ?? "");

  if (isTimeout) {
    return (
      <div className="grid grid-cols-9 gap-1 sm:gap-1.5">
        {cells.map((_, i) => (
          <div
            key={i}
            className={`${
              compact ? "h-8 text-xs" : "h-11 sm:h-12 text-base"
            } flex items-center justify-center rounded-lg border border-white/5 bg-zinc-900/40 font-mono text-zinc-600`}
          >
            —
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-9 gap-1 sm:gap-1.5">
      {cells.map((ch, idx) => {
        const fb = feedback?.[idx];
        const isActive = activeIndex === idx;
        const hasChar = ch.length > 0;

        let styleClass =
          "border-white/12 bg-zinc-900/90 text-zinc-100";

        if (fb) {
          styleClass = getFeedbackClasses(fb);
        } else if (masked) {
          styleClass = "border-white/10 bg-zinc-800/70 text-zinc-400";
        } else if (isActive) {
          styleClass =
            "border-white/60 bg-zinc-800/90 text-white ring-1 ring-white/25 animate-active-cell";
        } else if (hasChar) {
          styleClass = "border-white/25 bg-zinc-900 text-white animate-cell-pop";
        }

        const Tag = onSelectCell ? "button" : "div";

        return (
          <Tag
            key={idx}
            type={onSelectCell ? "button" : undefined}
            onClick={onSelectCell ? () => onSelectCell(idx) : undefined}
            style={
              animateReveal && fb
                ? { animationDelay: `${idx * 45}ms` }
                : undefined
            }
            className={`aspect-square w-full ${
              compact ? "text-xs sm:text-sm rounded-md" : "text-base sm:text-lg rounded-lg"
            } flex items-center justify-center border font-mono font-bold select-none transition-colors ${styleClass} ${
              animateReveal && fb ? "animate-tile-reveal" : ""
            }`}
          >
            {masked ? "•" : ch}
          </Tag>
        );
      })}
    </div>
  );
}
