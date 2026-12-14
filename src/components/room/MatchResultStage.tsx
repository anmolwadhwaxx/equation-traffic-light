"use client";

import { Check, Home, RotateCcw, Share2, Trophy, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EquationGridRow } from "@/components/EquationGrid";
import {
  LocalMatchOutcome,
  saveLocalMatchHistoryEntry,
} from "@/lib/client/history";
import { FeedbackColor } from "@/lib/game/constants";
import { ClientGameState } from "@/lib/game/types";

interface MatchResultStageProps {
  state: ClientGameState;
  onRematch: () => Promise<void>;
  busy: boolean;
}

function feedbackToEmoji(fb: FeedbackColor): string {
  if (fb === "GREEN") return "🟩";
  if (fb === "YELLOW") return "🟨";
  return "🟥";
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export function MatchResultStage({
  state,
  onRematch,
  busy,
}: MatchResultStageProps) {
  const [copied, setCopied] = useState(false);

  const {
    room,
    me,
    opponent,
    mySecretEquation,
    opponentSecretEquation,
    myGuesses,
  } = state;

  const isWinner = room.winner_player_id === me.id;
  const isSimultaneousWin = room.win_reason === "simultaneous_win";
  const isVictory = isWinner || isSimultaneousWin;
  const isDraw = room.winner_player_id === null && !isSimultaneousWin;

  const myAttempts = myGuesses.filter(
    (g) => g.sudden_death_round === room.sudden_death_round && !g.is_timeout
  ).length;

  const durationSeconds =
    room.match_started_at && room.match_ended_at
      ? Math.max(
          1,
          Math.round(
            (new Date(room.match_ended_at).getTime() -
              new Date(room.match_started_at).getTime()) /
              1000
          )
        )
      : 0;

  useEffect(() => {
    if (room.status !== "finished" || !room.match_ended_at) return;
    const outcome: LocalMatchOutcome = isSimultaneousWin
      ? "TIE"
      : isWinner
      ? "WIN"
      : isDraw
      ? "DRAW"
      : "LOSS";

    saveLocalMatchHistoryEntry({
      id: `${room.room_code}_${room.match_ended_at}`,
      roomCode: room.room_code,
      myName: me.display_name,
      opponentName: opponent?.display_name ?? "Opponent",
      outcome,
      rounds: room.current_round,
      durationSeconds,
      mySecret: mySecretEquation,
      opponentSecret: opponentSecretEquation,
      finishedAt: room.match_ended_at,
    });
  }, [
    durationSeconds,
    isDraw,
    isSimultaneousWin,
    isWinner,
    me.display_name,
    mySecretEquation,
    opponent?.display_name,
    opponentSecretEquation,
    room.current_round,
    room.match_ended_at,
    room.room_code,
    room.status,
  ]);

  async function handleShare() {
    const rows = myGuesses
      .filter((g) => g.feedback)
      .map((g) => g.feedback!.map(feedbackToEmoji).join(""))
      .join("\n");

    const headline = isSimultaneousWin
      ? `Equation Traffic Light — Simultaneous Win in ${myAttempts} round${
          myAttempts === 1 ? "" : "s"
        }!`
      : isWinner
      ? `Equation Traffic Light — Victory in ${myAttempts} round${
          myAttempts === 1 ? "" : "s"
        }!`
      : isDraw
      ? "Equation Traffic Light — Draw"
      : `Equation Traffic Light — Match vs ${opponent?.display_name ?? "Opponent"}`;

    const text = `${headline}\n${rows}\n\nPlay: ${window.location.origin}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-6 text-center space-y-3">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
            isVictory
              ? "border-emerald-500/40 bg-emerald-950/50 text-emerald-400"
              : isDraw
              ? "border-amber-500/40 bg-amber-950/40 text-amber-400"
              : "border-red-500/40 bg-red-950/40 text-red-400"
          }`}
        >
          {isVictory ? (
            <Trophy className="h-6 w-6" />
          ) : (
            <XCircle className="h-6 w-6" />
          )}
        </div>

        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-50">
            {isSimultaneousWin
              ? "YOU WON! (TIE)"
              : isWinner
              ? "VICTORY"
              : isDraw
              ? "MATCH DRAW"
              : "DEFEAT"}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            {room.win_reason === "forfeit_timeout"
              ? isWinner
                ? `${opponent?.display_name ?? "Opponent"} timed out during equation creation.`
                : "You timed out during equation creation."
              : isSimultaneousWin
              ? `You and ${opponent?.display_name ?? "opponent"} both solved each other's equation on the same turn!`
              : isWinner
              ? `You deduced ${opponent?.display_name ?? "opponent"}'s equation!`
              : isDraw
              ? "Neither player locked an equation in time."
              : `${opponent?.display_name ?? "Opponent"} deduced your equation first.`}
          </p>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className="rounded-xl border border-white/5 bg-zinc-950/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              Rounds
            </div>
            <div className="font-mono text-base font-bold text-zinc-100">
              {room.current_round}
            </div>
          </div>
          <div className="rounded-xl border border-white/5 bg-zinc-950/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              Your Guesses
            </div>
            <div className="font-mono text-base font-bold text-zinc-100">
              {myAttempts}
            </div>
          </div>
          <div className="rounded-xl border border-white/5 bg-zinc-950/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              Duration
            </div>
            <div className="font-mono text-base font-bold text-zinc-100">
              {formatDuration(durationSeconds)}
            </div>
          </div>
        </div>
      </div>

      {/* Revealed Equations */}
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-4 space-y-4">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-zinc-400">
            {opponent?.display_name ?? "Opponent"}&apos;s Secret Equation
          </div>
          {opponentSecretEquation ? (
            <EquationGridRow
              value={opponentSecretEquation}
              feedback={Array(9).fill("GREEN")}
              compact
            />
          ) : (
            <div className="text-xs text-zinc-500">Not submitted</div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-zinc-400">
            Your Secret Equation
          </div>
          {mySecretEquation ? (
            <EquationGridRow value={mySecretEquation} compact />
          ) : (
            <div className="text-xs text-zinc-500">Not submitted</div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2">
        <button
          type="button"
          disabled={busy || me.rematch_requested}
          onClick={onRematch}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-all"
        >
          <RotateCcw className="h-4 w-4" />
          <span>
            {me.rematch_requested
              ? `Waiting for ${opponent?.display_name ?? "opponent"}...`
              : opponent?.rematch_requested
              ? "Accept Rematch"
              : "Rematch"}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-zinc-400" />
                <span>Share Result</span>
              </>
            )}
          </button>

          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            <Home className="h-3.5 w-3.5 text-zinc-400" />
            <span>Main Lobby</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
