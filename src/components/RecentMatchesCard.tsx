"use client";

import { History, Trash2 } from "lucide-react";
import {
  computeHistoryStats,
  LocalMatchHistoryEntry,
  LocalMatchOutcome,
} from "@/lib/client/history";

interface RecentMatchesCardProps {
  entries: LocalMatchHistoryEntry[];
  onClear: () => void;
}

function outcomeBadge(outcome: LocalMatchOutcome) {
  switch (outcome) {
    case "WIN":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    case "TIE":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-400/30";
    case "LOSS":
      return "bg-red-500/15 text-red-400 border-red-500/30";
    case "DRAW":
      return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  }
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function RecentMatchesCard({
  entries,
  onClear,
}: RecentMatchesCardProps) {
  if (entries.length === 0) return null;

  const stats = computeHistoryStats(entries);

  return (
    <section className="rounded-2xl border border-white/10 bg-[#121216] p-4 space-y-3 shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
          <History className="h-3.5 w-3.5 text-zinc-400" />
          <span>Match History</span>
        </div>
        <button
          type="button"
          onClick={onClear}
          title="Clear local match history"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-500 hover:bg-white/5 hover:text-zinc-300 transition-colors"
        >
          <Trash2 className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      {/* Chess-style W / L / Win% Strip */}
      <div className="grid grid-cols-4 gap-1.5 text-center">
        <div className="rounded-xl border border-white/5 bg-zinc-950/70 py-2">
          <div className="text-[10px] uppercase text-zinc-500">Played</div>
          <div className="font-mono text-sm font-bold text-zinc-100">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-zinc-950/70 py-2">
          <div className="text-[10px] uppercase text-zinc-500">Won</div>
          <div className="font-mono text-sm font-bold text-emerald-400">
            {stats.wins}
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-zinc-950/70 py-2">
          <div className="text-[10px] uppercase text-zinc-500">Lost</div>
          <div className="font-mono text-sm font-bold text-red-400">
            {stats.losses}
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-zinc-950/70 py-2">
          <div className="text-[10px] uppercase text-zinc-500">Win %</div>
          <div className="font-mono text-sm font-bold text-zinc-100">
            {stats.winRate}%
          </div>
        </div>
      </div>

      {/* Match Rows */}
      <div className="max-h-52 overflow-y-auto scrollbar-thin space-y-1.5 pr-0.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-zinc-950/60 px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${outcomeBadge(
                  entry.outcome
                )}`}
              >
                {entry.outcome}
              </span>
              <div className="min-w-0">
                <div className="text-zinc-200 font-medium truncate">
                  vs {entry.opponentName}
                </div>
                <div className="text-[11px] text-zinc-500 truncate">
                  {entry.rounds} rd{entry.rounds === 1 ? "" : "s"} ·{" "}
                  {formatDuration(entry.durationSeconds)}
                  {entry.opponentSecret ? (
                    <span className="ml-1.5 font-mono text-zinc-400">
                      ({entry.opponentSecret})
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right text-[10px] text-zinc-500">
              {formatShortDate(entry.finishedAt)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
