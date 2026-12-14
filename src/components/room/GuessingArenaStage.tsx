"use client";

import { AlertCircle, Check, Eye, Lock, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CountdownTimer } from "@/components/CountdownTimer";
import { EquationGridRow } from "@/components/EquationGrid";
import { MathKeyboard } from "@/components/MathKeyboard";
import { EQUATION_LENGTH, FeedbackColor } from "@/lib/game/constants";
import { validateGuess } from "@/lib/game/math-engine";
import { ClientGameState, GuessRecord } from "@/lib/game/types";

interface GuessingArenaStageProps {
  state: ClientGameState;
  onSubmitGuess: (guess: string) => Promise<void>;
  onTimeout: () => void;
  busy: boolean;
}

const HINT_PRIORITY: Record<FeedbackColor, number> = {
  RED: 1,
  YELLOW: 2,
  GREEN: 3,
};

export function GuessingArenaStage({
  state,
  onSubmitGuess,
  onTimeout,
  busy,
}: GuessingArenaStageProps) {
  const [chars, setChars] = useState<string[]>(
    Array(EQUATION_LENGTH).fill("")
  );
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"mine" | "opponent">("mine");
  const [showSecret, setShowSecret] = useState(false);

  const myHistoryEndRef = useRef<HTMLDivElement>(null);

  const { room, me, opponent, mySecretEquation, myGuesses, opponentGuesses } =
    state;

  // Filter guesses for the current sudden_death_round
  const currentSdMyGuesses = useMemo(
    () =>
      myGuesses.filter((g) => g.sudden_death_round === room.sudden_death_round),
    [myGuesses, room.sudden_death_round]
  );

  const currentSdOppGuesses = useMemo(
    () =>
      opponentGuesses.filter(
        (g) => g.sudden_death_round === room.sudden_death_round
      ),
    [opponentGuesses, room.sudden_death_round]
  );

  const myCurrentRoundGuess = currentSdMyGuesses.find(
    (g) => g.round_number === room.current_round
  );
  const oppCurrentRoundGuess = currentSdOppGuesses.find(
    (g) => g.round_number === room.current_round
  );

  const hasSubmittedThisRound = Boolean(myCurrentRoundGuess);

  // Reset input when advancing to a new round
  useEffect(() => {
    setChars(Array(EQUATION_LENGTH).fill(""));
    setActiveIdx(0);
    setError(null);
  }, [room.current_round, room.sudden_death_round]);

  // Auto-scroll guess history to bottom on new resolved guesses
  useEffect(() => {
    myHistoryEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentSdMyGuesses.length]);

  const charHints = useMemo(() => {
    const hints: Record<string, FeedbackColor> = {};
    for (const g of currentSdMyGuesses) {
      if (!g.guess_string || !g.feedback) continue;
      for (let i = 0; i < EQUATION_LENGTH; i++) {
        const ch = g.guess_string[i];
        const fb = g.feedback[i];
        const prev = hints[ch];
        if (!prev || HINT_PRIORITY[fb] > HINT_PRIORITY[prev]) {
          hints[ch] = fb;
        }
      }
    }
    return hints;
  }, [currentSdMyGuesses]);

  const guessString = chars.join("");
  const isComplete = chars.every((c) => c !== "");

  const handleChar = useCallback(
    (ch: string) => {
      if (hasSubmittedThisRound) return;
      setError(null);
      setChars((prev) => {
        const next = [...prev];
        next[activeIdx] = ch;
        return next;
      });
      setActiveIdx((prev) => Math.min(EQUATION_LENGTH - 1, prev + 1));
    },
    [activeIdx, hasSubmittedThisRound]
  );

  const handleBackspace = useCallback(() => {
    if (hasSubmittedThisRound) return;
    setError(null);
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
  }, [activeIdx, hasSubmittedThisRound]);

  const handleClear = useCallback(() => {
    if (hasSubmittedThisRound) return;
    setError(null);
    setChars(Array(EQUATION_LENGTH).fill(""));
    setActiveIdx(0);
  }, [hasSubmittedThisRound]);

  const handleSubmit = useCallback(async () => {
    if (hasSubmittedThisRound || busy) return;
    if (!isComplete) {
      setError("Guess must have exactly nine characters.");
      return;
    }
    const check = validateGuess(guessString);
    if (!check.valid) {
      setError(check.error ?? "Invalid guess.");
      return;
    }
    setError(null);
    try {
      await onSubmitGuess(guessString);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit guess.");
    }
  }, [busy, guessString, hasSubmittedThisRound, isComplete, onSubmitGuess]);

  useEffect(() => {
    if (hasSubmittedThisRound) return;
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
  }, [handleBackspace, handleChar, handleSubmit, hasSubmittedThisRound]);

  const renderGuessHistory = (guesses: GuessRecord[], isOpponent: boolean) => {
    if (guesses.length === 0) {
      return (
        <div className="py-6 text-center text-xs text-zinc-500">
          {isOpponent
            ? `${opponent?.display_name ?? "Opponent"} has not completed a guess yet.`
            : "Submit your first 9-character probe to start deducing."}
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {guesses.map((g) => {
          const isPending = g.feedback === null && !g.is_timeout;
          return (
            <div key={g.id} className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                <span>ROUND {g.round_number}</span>
                <span>
                  {g.is_timeout
                    ? "TIMED OUT"
                    : isPending
                    ? "LOCKED"
                    : `${
                        g.feedback?.filter((c) => c === "GREEN").length ?? 0
                      }/9 GREEN`}
                </span>
              </div>
              <EquationGridRow
                value={g.guess_string ?? ""}
                feedback={g.feedback}
                masked={isOpponent && isPending}
                isTimeout={g.is_timeout}
                compact
                animateReveal={Boolean(g.feedback)}
              />
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-3">
      {/* Arena Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#121216] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-zinc-800 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-100">
            ROUND {room.current_round}
          </span>
          {room.sudden_death_round > 0 && (
            <span className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-2 py-1 text-[11px] font-semibold text-amber-300">
              SUDDEN DEATH
            </span>
          )}
        </div>

        <CountdownTimer
          phaseEndsAt={room.phase_ends_at}
          serverTime={state.serverTime}
          onExpire={onTimeout}
        />

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                hasSubmittedThisRound ? "bg-emerald-400" : "bg-zinc-500"
              }`}
            />
            <span className="text-zinc-200 font-medium truncate max-w-[90px]">
              {me.display_name}
            </span>
          </div>
          <span className="text-zinc-600">vs</span>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                oppCurrentRoundGuess ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
              }`}
            />
            <span className="text-zinc-300 truncate max-w-[90px]">
              {opponent?.display_name ?? "Opponent"}
            </span>
          </div>
        </div>
      </div>

      {/* Your Secret Reminder Toggle */}
      {mySecretEquation && (
        <div className="flex items-center justify-between rounded-xl border border-white/5 bg-zinc-950/60 px-3 py-1.5 text-xs">
          <span className="text-zinc-500">Your Secret Equation</span>
          <button
            type="button"
            onClick={() => setShowSecret((s) => !s)}
            className="inline-flex items-center gap-1.5 font-mono text-zinc-300 hover:text-white transition-colors"
          >
            <Eye className="h-3.5 w-3.5 text-zinc-500" />
            <span>{showSecret ? mySecretEquation : "•••••••••"}</span>
          </button>
        </div>
      )}

      {/* Mobile Board Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-zinc-950 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("mine")}
          className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
            mobileTab === "mine"
              ? "bg-zinc-800 text-zinc-100"
              : "text-zinc-400"
          }`}
        >
          Your Guesses ({currentSdMyGuesses.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("opponent")}
          className={`rounded-lg py-1.5 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
            mobileTab === "opponent"
              ? "bg-zinc-800 text-zinc-100"
              : "text-zinc-400"
          }`}
        >
          <span>{opponent?.display_name ?? "Opponent"}</span>
          {oppCurrentRoundGuess && (
            <Check className="h-3 w-3 text-emerald-400" />
          )}
        </button>
      </div>

      {/* Main Split Arena (Desktop: Side-by-Side, Mobile: Tabbed History + Sticky Input) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        {/* Left Column: Your Guess History + Active Input + Keyboard */}
        <div className="space-y-3">
          <div
            className={`rounded-2xl border border-white/10 bg-[#121216] p-3.5 ${
              mobileTab === "opponent" ? "hidden lg:block" : "block"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Your Guess History
              </h3>
              <span className="text-[11px] text-zinc-500">
                {currentSdMyGuesses.filter((g) => g.feedback).length} resolved
              </span>
            </div>
            <div className="max-h-48 sm:max-h-60 overflow-y-auto scrollbar-thin pr-1">
              {renderGuessHistory(currentSdMyGuesses, false)}
              <div ref={myHistoryEndRef} />
            </div>
          </div>

          {/* Active Input */}
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-3.5 space-y-3">
            {hasSubmittedThisRound ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-emerald-400">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Lock className="h-3.5 w-3.5" />
                    Round {room.current_round} Guess Locked
                  </span>
                  <span className="text-zinc-400">
                    Waiting for {opponent?.display_name ?? "opponent"}...
                  </span>
                </div>
                <EquationGridRow
                  value={myCurrentRoundGuess?.guess_string ?? ""}
                />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Round {room.current_round} Guess</span>
                  <span className="text-[11px] text-zinc-500">
                    Any 9 allowed chars
                  </span>
                </div>

                <EquationGridRow
                  value={guessString}
                  activeIndex={activeIdx}
                  onSelectCell={setActiveIdx}
                />

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <MathKeyboard
                  onChar={handleChar}
                  onBackspace={handleBackspace}
                  onClear={handleClear}
                  disabled={busy}
                  charHints={charHints}
                />

                <button
                  type="button"
                  disabled={busy || !isComplete}
                  onClick={handleSubmit}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-100 py-3 text-sm font-semibold text-zinc-950 hover:bg-white active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Send className="h-4 w-4" />
                  <span>{busy ? "Submitting..." : "Submit Guess"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right Column: Opponent Progress */}
        <div
          className={`rounded-2xl border border-white/10 bg-[#121216] p-3.5 ${
            mobileTab === "mine" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {opponent?.display_name ?? "Opponent"}&apos;s Board
            </h3>
            <span className="text-[11px] text-zinc-500">
              {oppCurrentRoundGuess ? "Submitted" : "Thinking..."}
            </span>
          </div>
          <div className="max-h-72 lg:max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
            {renderGuessHistory(currentSdOppGuesses, true)}
          </div>
        </div>
      </div>
    </div>
  );
}
