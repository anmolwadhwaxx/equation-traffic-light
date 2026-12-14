"use client";

import { AlertCircle, CheckCircle2, Lock, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CountdownTimer } from "@/components/CountdownTimer";
import { EquationGridRow } from "@/components/EquationGrid";
import { MathKeyboard } from "@/components/MathKeyboard";
import { EQUATION_LENGTH } from "@/lib/game/constants";
import { validateEquation } from "@/lib/game/math-engine";
import { ClientGameState } from "@/lib/game/types";

interface SecretCreatorStageProps {
  state: ClientGameState;
  onSubmitSecret: (equation: string) => Promise<void>;
  onTimeout: () => void;
  busy: boolean;
}

export function SecretCreatorStage({
  state,
  onSubmitSecret,
  onTimeout,
  busy,
}: SecretCreatorStageProps) {
  const [chars, setChars] = useState<string[]>(
    Array(EQUATION_LENGTH).fill("")
  );
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { room, me, opponent, mySecretEquation } = state;
  const alreadySubmitted = me.has_submitted_secret || Boolean(mySecretEquation);

  const equationString = chars.join("");
  const isComplete = chars.every((c) => c !== "");

  const liveValidation = useMemo(() => {
    if (!isComplete) return null;
    return validateEquation(equationString);
  }, [equationString, isComplete]);

  const handleChar = useCallback(
    (ch: string) => {
      if (alreadySubmitted) return;
      setSubmitError(null);
      setChars((prev) => {
        const next = [...prev];
        next[activeIdx] = ch;
        return next;
      });
      setActiveIdx((prev) => Math.min(EQUATION_LENGTH - 1, prev + 1));
    },
    [activeIdx, alreadySubmitted]
  );

  const handleBackspace = useCallback(() => {
    if (alreadySubmitted) return;
    setSubmitError(null);
    setChars((prev) => {
      const next = [...prev];
      if (next[activeIdx]) {
        next[activeIdx] = "";
        return next;
      }
      const prevIdx = Math.max(0, activeIdx - 1);
      next[prevIdx] = "";
      setActiveIdx(prevIdx);
      return next;
    });
  }, [activeIdx, alreadySubmitted]);

  const handleClear = useCallback(() => {
    if (alreadySubmitted) return;
    setSubmitError(null);
    setChars(Array(EQUATION_LENGTH).fill(""));
    setActiveIdx(0);
  }, [alreadySubmitted]);

  const handleSubmit = useCallback(async () => {
    if (alreadySubmitted || busy) return;
    if (!isComplete) {
      setSubmitError("Equation must have exactly nine characters.");
      return;
    }
    const check = validateEquation(equationString);
    if (!check.valid) {
      setSubmitError(check.error ?? "Invalid equation.");
      return;
    }
    setSubmitError(null);
    try {
      await onSubmitSecret(equationString);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit equation."
      );
    }
  }, [alreadySubmitted, busy, equationString, isComplete, onSubmitSecret]);

  // Physical keyboard support
  useEffect(() => {
    if (alreadySubmitted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= "0" && e.key <= "9") {
        handleChar(e.key);
      } else if (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "^") {
        handleChar(e.key);
      } else if (e.key === "*") {
        handleChar("×");
      } else if (e.key === "/") {
        e.preventDefault();
        handleChar("÷");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "ArrowLeft") {
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setActiveIdx((i) => Math.min(EQUATION_LENGTH - 1, i + 1));
      } else if (e.key === "Enter") {
        void handleSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alreadySubmitted, handleBackspace, handleChar, handleSubmit]);

  const filledCount = chars.filter(Boolean).length;

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      {room.sudden_death_round > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-300">
          <Zap className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>Sudden Death (Round {room.sudden_death_round}):</strong>{" "}
            Both players solved simultaneously! Create a new secret equation.
          </span>
        </div>
      )}

      {/* Stage Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-zinc-100">
            Create Secret Equation
          </h2>
          <p className="text-xs text-zinc-400">
            Hidden from {opponent?.display_name ?? "opponent"}
          </p>
        </div>
        <CountdownTimer
          phaseEndsAt={room.phase_ends_at}
          serverTime={state.serverTime}
          onExpire={onTimeout}
        />
      </div>

      {/* Equation Input Card */}
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>9-Cell Formula</span>
          <span className="font-mono tabular-nums">
            {alreadySubmitted ? "9 / 9" : `${filledCount} / 9`}
          </span>
        </div>

        <EquationGridRow
          value={alreadySubmitted ? mySecretEquation ?? "" : equationString}
          activeIndex={alreadySubmitted ? null : activeIdx}
          onSelectCell={alreadySubmitted ? undefined : setActiveIdx}
        />

        {/* Validation / Status Banner */}
        {alreadySubmitted ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/35 px-3 py-2.5 text-xs text-emerald-300">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Equation locked. Waiting for{" "}
              <strong className="text-emerald-200">
                {opponent?.display_name ?? "opponent"}
              </strong>
              ...
            </span>
          </div>
        ) : submitError ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        ) : liveValidation ? (
          liveValidation.valid ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Valid equation. Ready to lock in.</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{liveValidation.error}</span>
            </div>
          )
        ) : (
          <div className="text-[11px] text-zinc-500">
            Example: <span className="font-mono text-zinc-400">47=2^5+15</span>{" "}
            or <span className="font-mono text-zinc-400">91×9^0=91</span>
          </div>
        )}
      </div>

      {!alreadySubmitted && (
        <>
          <MathKeyboard
            onChar={handleChar}
            onBackspace={handleBackspace}
            onClear={handleClear}
            disabled={busy}
          />

          <button
            type="button"
            disabled={busy || !isComplete || !liveValidation?.valid}
            onClick={handleSubmit}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {busy ? "Locking Equation..." : "Lock Secret Equation"}
          </button>
        </>
      )}
    </div>
  );
}
