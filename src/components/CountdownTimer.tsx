"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface CountdownTimerProps {
  phaseEndsAt: string | null;
  serverTime: string;
  onExpire?: () => void;
  label?: string;
}

export function CountdownTimer({
  phaseEndsAt,
  serverTime,
  onExpire,
  label,
}: CountdownTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const expiredFiredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecondsLeft(0);
      return;
    }

    const serverOffsetMs = new Date(serverTime).getTime() - Date.now();
    const targetMs = new Date(phaseEndsAt).getTime();

    const update = () => {
      const nowServerMs = Date.now() + serverOffsetMs;
      const diffSec = Math.max(0, Math.ceil((targetMs - nowServerMs) / 1000));
      setSecondsLeft(diffSec);

      if (diffSec === 0 && expiredFiredRef.current !== phaseEndsAt) {
        expiredFiredRef.current = phaseEndsAt;
        onExpire?.();
      }
    };

    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [phaseEndsAt, serverTime, onExpire]);

  if (!phaseEndsAt) {
    return (
      <div
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900/60 px-2.5 py-1 text-xs font-medium text-zinc-400"
        aria-label="No time limit"
      >
        <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
        <span>No Limit</span>
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(
    2,
    "0"
  )}`;

  const urgencyClass =
    secondsLeft <= 15
      ? "border-red-500/40 bg-red-950/40 text-red-400"
      : secondsLeft <= 60
      ? "border-amber-500/40 bg-amber-950/30 text-amber-400"
      : "border-white/10 bg-zinc-900/80 text-zinc-200";

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs sm:text-sm font-semibold tabular-nums transition-colors ${urgencyClass}`}
      aria-label="Round countdown timer"
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      {label ? <span className="text-[11px] font-sans font-normal opacity-80">{label}</span> : null}
      <span>{formatted}</span>
    </div>
  );
}
