"use client";

import { X } from "lucide-react";
import { FeedbackColor } from "@/lib/game/constants";

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

const EXAMPLE_CHARS = ["1", "1", "1", "+", "3", "=", "1", "1", "5"];
const EXAMPLE_FEEDBACK: FeedbackColor[] = [
  "GREEN",
  "GREEN",
  "RED",
  "GREEN",
  "GREEN",
  "GREEN",
  "GREEN",
  "GREEN",
  "GREEN",
];

function tileStyle(color: FeedbackColor) {
  if (color === "GREEN") {
    return "bg-emerald-600/90 border-emerald-400/60 text-white";
  }
  if (color === "YELLOW") {
    return "bg-amber-500/90 border-amber-300/60 text-zinc-950";
  }
  return "bg-red-700/85 border-red-400/50 text-white";
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto scrollbar-thin rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <h2
            id="rules-modal-title"
            className="text-lg font-semibold tracking-tight text-zinc-100"
          >
            How to Play &amp; Rules
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 text-sm text-zinc-300 leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              1. Objective
            </h3>
            <p>
              Both players secretly build a mathematically valid{" "}
              <span className="text-zinc-100 font-medium">
                9-character equation
              </span>
              . Take turns simultaneously guessing your opponent&apos;s hidden
              equation. The first player to get all 9{" "}
              <span className="text-emerald-400 font-medium">GREEN</span>{" "}
              matches wins. If both solve it on the same turn,{" "}
              <span className="text-amber-400 font-medium">Sudden Death</span>{" "}
              begins with new equations.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              2. Traffic Light Feedback
            </h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/40 p-2.5">
                <div className="font-semibold text-emerald-400 mb-0.5">
                  GREEN
                </div>
                <div className="text-zinc-300">
                  Right character in the exact position.
                </div>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/40 p-2.5">
                <div className="font-semibold text-amber-400 mb-0.5">
                  YELLOW
                </div>
                <div className="text-zinc-300">
                  Exists in the equation, wrong position.
                </div>
              </div>
              <div className="rounded-lg border border-red-500/30 bg-red-950/40 p-2.5">
                <div className="font-semibold text-red-400 mb-0.5">RED</div>
                <div className="text-zinc-300">
                  Not in the equation, or excess duplicate.
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3 space-y-2">
              <div className="text-xs text-zinc-400">
                Example — Secret:{" "}
                <span className="font-mono text-zinc-200">112+3=115</span> |
                Guess:{" "}
                <span className="font-mono text-zinc-200">111+3=115</span>
              </div>
              <div className="grid grid-cols-9 gap-1">
                {EXAMPLE_CHARS.map((ch, idx) => (
                  <div
                    key={idx}
                    className={`aspect-square flex items-center justify-center rounded border font-mono text-sm font-bold ${tileStyle(
                      EXAMPLE_FEEDBACK[idx]
                    )}`}
                  >
                    {ch}
                  </div>
                ))}
              </div>
              <p className="text-xs text-zinc-400">
                The 3rd character (<span className="font-mono">1</span>) is{" "}
                <span className="text-red-400 font-medium">RED</span> because
                all four <span className="font-mono">1</span>s in the secret are
                already matched.
              </p>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              3. Equation Rules (Secret Creation)
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-zinc-300">
              <li>
                Exactly 9 characters from{" "}
                <span className="font-mono text-zinc-100">
                  0-9 + - × ÷ ^ =
                </span>
                .
              </li>
              <li>Exactly one equals sign (=) with valid expressions on both sides.</li>
              <li>
                Standard precedence: <span className="font-mono">^</span>{" "}
                first, then <span className="font-mono">× ÷</span>{" "}
                left-to-right, then <span className="font-mono">+ -</span>{" "}
                left-to-right.
              </li>
              <li>No consecutive operators, no leading zeros (e.g. 05), no division by zero.</li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              4. Strategic Guessing
            </h3>
            <p>
              Your guesses do <span className="text-zinc-100 font-medium">not</span>{" "}
              need to be mathematically valid equations—only 9 allowed
              characters. Use probing guesses to eliminate digits and operators
              fast. Each turn has a{" "}
              <span className="text-zinc-100 font-medium">5-minute</span>{" "}
              timer.
            </p>
          </section>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-zinc-100 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-white transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
