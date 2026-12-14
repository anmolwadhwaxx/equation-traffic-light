"use client";

import { ArrowLeft, BookOpen, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { MatchResultStage } from "@/components/room/MatchResultStage";
import { GuessingArenaStage } from "@/components/room/GuessingArenaStage";
import { LobbyStage } from "@/components/room/LobbyStage";
import { SecretCreatorStage } from "@/components/room/SecretCreatorStage";
import { RulesModal } from "@/components/RulesModal";
import {
  apiGetState,
  apiJoinRoom,
  apiRequestRematch,
  apiSetReady,
  apiSubmitGuess,
  apiSubmitSecret,
  apiTriggerTimeout,
  getRoomToken,
  getSavedDisplayName,
  saveDisplayName,
  saveRoomToken,
} from "@/lib/client/session";
import { ClientGameState } from "@/lib/game/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-zinc-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}

function RoomContent() {
  const params = useParams<{ code: string }>();
  const roomCode = (params?.code ?? "").toUpperCase();

  const [token, setToken] = useState<string | null>(null);
  const [needsJoin, setNeedsJoin] = useState(false);
  const [joinName, setJoinName] = useState("");
  const [state, setState] = useState<ClientGameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const roomIdRef = useRef<string | null>(null);

  const refreshState = useCallback(
    async (activeToken: string) => {
      try {
        const next = await apiGetState(roomCode, activeToken);
        roomIdRef.current = next.room.id;
        setState(next);
        setError(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load room.";
        if (
          msg.includes("Unauthorized") ||
          msg.includes("Missing player session")
        ) {
          setNeedsJoin(true);
        } else {
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
    },
    [roomCode]
  );

  // Initial session hydration
  useEffect(() => {
    const savedName = getSavedDisplayName();
    if (savedName) setJoinName(savedName);

    const existingToken = getRoomToken(roomCode);
    if (!existingToken) {
      setNeedsJoin(true);
      setLoading(false);
      return;
    }

    setToken(existingToken);
    void refreshState(existingToken);
  }, [roomCode, refreshState]);

  // Supabase Realtime subscription + 3s fallback sync
  useEffect(() => {
    if (!token || needsJoin) return;

    const supabase = getSupabaseBrowserClient();
    const roomId = state?.room.id ?? roomIdRef.current;

    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;

    if (supabase && roomId) {
      channel = supabase
        .channel(`room-${roomId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "rooms",
            filter: `id=eq.${roomId}`,
          },
          () => void refreshState(token)
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "players",
            filter: `room_id=eq.${roomId}`,
          },
          () => void refreshState(token)
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "guesses",
            filter: `room_id=eq.${roomId}`,
          },
          () => void refreshState(token)
        )
        .subscribe();
    }

    const pollId = setInterval(() => {
      void refreshState(token);
    }, 3000);

    return () => {
      clearInterval(pollId);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [token, needsJoin, state?.room.id, refreshState]);

  async function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = joinName.trim();
    if (!cleanName) {
      setError("Please enter a display name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      saveDisplayName(cleanName);
      const res = await apiJoinRoom(roomCode, cleanName, getRoomToken(roomCode));
      saveRoomToken(res.room.room_code, res.sessionToken);
      setToken(res.sessionToken);
      setNeedsJoin(false);
      await refreshState(res.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleReady(ready: boolean) {
    if (!token) return;
    setBusy(true);
    try {
      const next = await apiSetReady(roomCode, token, ready);
      setState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update ready state.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitSecret(equation: string) {
    if (!token) return;
    setBusy(true);
    try {
      const next = await apiSubmitSecret(roomCode, token, equation);
      setState(next);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitGuess(guess: string) {
    if (!token) return;
    setBusy(true);
    try {
      const next = await apiSubmitGuess(roomCode, token, guess);
      setState(next);
    } finally {
      setBusy(false);
    }
  }

  const handleTimeout = useCallback(() => {
    if (!token) return;
    void apiTriggerTimeout(roomCode, token)
      .then((next) => setState(next))
      .catch(() => {});
  }, [roomCode, token]);

  async function handleRematch() {
    if (!token) return;
    setBusy(true);
    try {
      const next = await apiRequestRematch(roomCode, token);
      setState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request rematch.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact Top Navigation */}
      <header className="border-b border-white/10 bg-[#09090b]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 h-12 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Exit</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-mono text-xs font-bold tracking-wider text-zinc-200">
              {roomCode}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Rules</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center px-3 sm:px-4 py-4 sm:py-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 text-zinc-400 py-16">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-xs">Connecting to match room...</span>
          </div>
        ) : needsJoin ? (
          <div className="w-full max-w-sm mx-auto rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
            <div>
              <h1 className="text-lg font-semibold text-zinc-100">
                Join Room <span className="font-mono">{roomCode}</span>
              </h1>
              <p className="text-xs text-zinc-400 mt-1">
                Enter your display name to enter the match.
              </p>
            </div>

            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <input
                type="text"
                maxLength={24}
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="Your Display Name"
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
              />
              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-zinc-100 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 transition-colors"
              >
                {busy ? "Joining..." : "Join Match"}
              </button>
            </form>
          </div>
        ) : error && !state ? (
          <div className="w-full max-w-sm mx-auto rounded-2xl border border-red-500/30 bg-red-950/30 p-5 text-center space-y-3">
            <div className="text-sm font-medium text-red-300">{error}</div>
            <Link
              href="/"
              className="inline-block rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              Return Home
            </Link>
          </div>
        ) : state ? (
          <>
            {error && (
              <div className="w-full max-w-md mx-auto mb-3 rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            {state.room.status === "lobby" && (
              <LobbyStage
                state={state}
                onToggleReady={handleToggleReady}
                busy={busy}
              />
            )}

            {state.room.status === "creating_equations" && (
              <SecretCreatorStage
                state={state}
                onSubmitSecret={handleSubmitSecret}
                onTimeout={handleTimeout}
                busy={busy}
              />
            )}

            {state.room.status === "guessing" && (
              <GuessingArenaStage
                state={state}
                onSubmitGuess={handleSubmitGuess}
                onTimeout={handleTimeout}
                busy={busy}
              />
            )}

            {state.room.status === "finished" && (
              <MatchResultStage
                state={state}
                onRematch={handleRematch}
                busy={busy}
              />
            )}
          </>
        ) : null}
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
