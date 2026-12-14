"use client";

import { ArrowRight, BookOpen, Cpu, ShieldCheck, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { RecentMatchesCard } from "@/components/RecentMatchesCard";
import { RulesModal } from "@/components/RulesModal";
import {
  clearLocalMatchHistory,
  getLocalMatchHistory,
  LocalMatchHistoryEntry,
} from "@/lib/client/history";
import {
  apiCreateRoom,
  apiJoinRoom,
  getSavedDisplayName,
  saveDisplayName,
  saveRoomToken,
} from "@/lib/client/session";

export default function LandingPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState<"create" | "join">("create");
  const [enableTimer, setEnableTimer] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [history, setHistory] = useState<LocalMatchHistoryEntry[]>([]);

  useEffect(() => {
    const saved = getSavedDisplayName();
    if (saved) setDisplayName(saved);
    setHistory(getLocalMatchHistory());
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError("Enter a display name to continue.");
      return;
    }

    setLoading(true);
    try {
      saveDisplayName(trimmedName);
      if (mode === "create") {
        const res = await apiCreateRoom(trimmedName, enableTimer);
        saveRoomToken(res.room.room_code, res.sessionToken);
        router.push(`/room/${res.room.room_code}`);
      } else {
        const cleanCode = joinCode.trim().toUpperCase();
        if (cleanCode.length < 4) {
          setError("Enter a valid room code.");
          setLoading(false);
          return;
        }
        const res = await apiJoinRoom(cleanCode, trimmedName);
        saveRoomToken(res.room.room_code, res.sessionToken);
        router.push(`/room/${res.room.room_code}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Header / Brand */}
        <header className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/80 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span className="ml-1 text-[11px] font-medium uppercase tracking-widest text-zinc-400">
              1v1 Deduction Duel
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
            EQUATION TRAFFIC LIGHT
          </h1>
          <p className="text-sm font-medium tracking-wide text-emerald-400">
            Think. Deduce. Outsmart.
          </p>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-sm mx-auto">
            Craft a secret 9-character equation. Probe your opponent&apos;s
            hidden formula with simultaneous guesses and traffic-light clues.
          </p>
        </header>

        {/* Main Play Card */}
        <section className="rounded-2xl border border-white/10 bg-[#121216] p-5 shadow-2xl space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-950 p-1 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs sm:text-sm font-medium transition-colors ${
                mode === "create"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("join");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs sm:text-sm font-medium transition-colors ${
                mode === "join"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Join Room
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="display-name"
                className="block text-xs font-medium text-zinc-400"
              >
                Your Display Name
              </label>
              <input
                id="display-name"
                type="text"
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Strategist"
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
              />
            </div>

            {mode === "create" && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-medium text-zinc-200">
                    5-Minute Turn Timer
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {enableTimer
                      ? "5m per creation & guessing turn"
                      : "Unlimited time per turn"}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enableTimer}
                  onClick={() => setEnableTimer((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    enableTimer ? "bg-emerald-600" : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      enableTimer ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            )}

            {mode === "join" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-medium text-zinc-400"
                >
                  Room Code
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. K7M9P2"
                  className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 font-mono text-sm uppercase tracking-widest text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-100 py-3 text-sm font-semibold text-zinc-950 hover:bg-white active:scale-[0.99] disabled:opacity-50 transition-all"
            >
              <Users className="h-4 w-4" />
              <span>
                {loading
                  ? mode === "create"
                    ? "Creating Room..."
                    : "Joining Room..."
                  : mode === "create"
                  ? "Play with a Friend"
                  : "Enter Match"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Secondary actions: Practice Mode (future-ready) & How to Play */}
          <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900/80 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5 text-zinc-400" />
              <span>How to Play</span>
            </button>

            <div
              title="Solo AI Practice Mode is planned for an upcoming release"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-zinc-950/60 py-2.5 text-xs font-medium text-zinc-500 cursor-not-allowed"
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>Practice</span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                Soon
              </span>
            </div>
          </div>
        </section>

        {/* Browser-Saved Chess-Style Match History */}
        <RecentMatchesCard
          entries={history}
          onClear={() => {
            clearLocalMatchHistory();
            setHistory([]);
          }}
        />

        {/* Minimal Footer */}
        <footer className="flex items-center justify-center gap-2 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/70" />
          <span>Server-authoritative math &amp; secret isolation</span>
        </footer>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}
