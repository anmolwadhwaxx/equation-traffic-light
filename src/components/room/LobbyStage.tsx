"use client";

import { Check, Copy, Link2, Loader2, Shield, UserCheck } from "lucide-react";
import { useState } from "react";
import { ClientGameState } from "@/lib/game/types";

interface LobbyStageProps {
  state: ClientGameState;
  onToggleReady: (ready: boolean) => Promise<void>;
  busy: boolean;
}

export function LobbyStage({ state, onToggleReady, busy }: LobbyStageProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const { room, me, opponent } = state;

  async function copyCode() {
    await navigator.clipboard.writeText(room.room_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  async function copyInviteLink() {
    const url = `${window.location.origin}/room/${room.room_code}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  const bothConnected = Boolean(opponent);
  const bothReady = me.is_ready && Boolean(opponent?.is_ready);

  return (
    <div className="w-full max-w-md mx-auto space-y-5">
      {/* Room Code & Invite Card */}
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 text-center space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
          Private Match Room
        </div>
        <div className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] text-zinc-50">
          {room.room_code}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={copyCode}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            {copiedCode ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Code Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-zinc-400" />
                <span>Copy Code</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={copyInviteLink}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-zinc-400" />
                <span>Invite Link</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Players List */}
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-3">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold uppercase tracking-wider">
            Competitors ({opponent ? "2/2" : "1/2"})
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-500">
            <Shield className="h-3.5 w-3.5" />
            <span>
              {room.config.guess_seconds ? "5m Turn Timer" : "No Time Limit"}
            </span>
          </span>
        </div>

        <div className="space-y-2.5">
          {/* Me */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div className="truncate">
                <div className="text-sm font-medium text-zinc-100 truncate">
                  {me.display_name}{" "}
                  <span className="text-xs text-zinc-500">(You)</span>
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                me.is_ready
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-zinc-800 text-zinc-400"
              }`}
            >
              {me.is_ready ? "Ready" : "Not Ready"}
            </span>
          </div>

          {/* Opponent */}
          {opponent ? (
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
                <div className="truncate">
                  <div className="text-sm font-medium text-zinc-100 truncate">
                    {opponent.display_name}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  opponent.is_ready
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >
                {opponent.is_ready ? "Ready" : "Not Ready"}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-white/10 bg-zinc-950/30 px-3.5 py-3 text-zinc-500">
              <div className="flex items-center gap-2.5 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-zinc-500" />
                <span>Waiting for opponent to join...</span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy || !bothConnected || bothReady}
          onClick={() => onToggleReady(!me.is_ready)}
          className={`mt-2 w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-all disabled:opacity-50 ${
            me.is_ready
              ? "border border-white/15 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
              : "bg-emerald-600 text-white hover:bg-emerald-500"
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>
            {bothReady
              ? "Starting Match..."
              : !bothConnected
              ? "Waiting for Opponent"
              : me.is_ready
              ? "Cancel Ready"
              : "Ready to Play"}
          </span>
        </button>
      </div>
    </div>
  );
}
