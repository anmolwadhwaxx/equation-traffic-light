"use client";

import { Delete, RotateCcw } from "lucide-react";
import { FeedbackColor, KEYBOARD_ROWS } from "@/lib/game/constants";

interface MathKeyboardProps {
  onChar: (ch: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  disabled?: boolean;
  charHints?: Record<string, FeedbackColor>;
}

function getKeyHintStyle(hint?: FeedbackColor): string {
  if (hint === "GREEN") {
    return "border-emerald-500/60 bg-emerald-950/60 text-emerald-300";
  }
  if (hint === "YELLOW") {
    return "border-amber-500/50 bg-amber-950/50 text-amber-300";
  }
  if (hint === "RED") {
    return "border-white/5 bg-zinc-950/80 text-zinc-600";
  }
  return "border-white/12 bg-zinc-800/85 text-zinc-100 hover:bg-zinc-700/90 active:bg-zinc-600";
}

export function MathKeyboard({
  onChar,
  onBackspace,
  onClear,
  disabled = false,
  charHints,
}: MathKeyboardProps) {
  return (
    <div
      className="w-full space-y-1.5 select-none"
      role="group"
      aria-label="Mathematical keypad"
    >
      {KEYBOARD_ROWS.map((row, rIdx) => (
        <div key={rIdx} className="grid grid-cols-6 gap-1.5">
          {row.map((key) => {
            if (key === "BACKSPACE") {
              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={onBackspace}
                  aria-label="Backspace"
                  className="h-12 sm:h-12 flex items-center justify-center rounded-xl border border-white/12 bg-zinc-800/90 text-zinc-200 hover:bg-zinc-700 active:scale-[0.97] disabled:opacity-40 transition-all"
                >
                  <Delete className="h-5 w-5" />
                </button>
              );
            }

            if (key === "CLEAR") {
              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={onClear}
                  aria-label="Clear all"
                  className="h-12 sm:h-12 flex items-center justify-center rounded-xl border border-white/12 bg-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-40 transition-all"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              );
            }

            const isOp = ["+", "-", "×", "÷", "^", "="].includes(key);
            const hint = charHints?.[key];

            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                onClick={() => onChar(key)}
                className={`h-12 sm:h-12 flex items-center justify-center rounded-xl border font-mono text-lg font-semibold active:scale-[0.96] disabled:opacity-40 transition-all ${
                  hint
                    ? getKeyHintStyle(hint)
                    : isOp
                    ? "border-white/15 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                    : "border-white/12 bg-zinc-800/85 text-zinc-100 hover:bg-zinc-700/90"
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
