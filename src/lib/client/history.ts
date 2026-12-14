export type LocalMatchOutcome = "WIN" | "LOSS" | "TIE" | "DRAW";

export interface LocalMatchHistoryEntry {
  id: string; // `${roomCode}_${matchEndedAt}`
  roomCode: string;
  myName: string;
  opponentName: string;
  outcome: LocalMatchOutcome;
  rounds: number;
  durationSeconds: number;
  mySecret: string | null;
  opponentSecret: string | null;
  finishedAt: string;
}

const HISTORY_KEY = "etl_match_history";
const MAX_HISTORY_ENTRIES = 50;

export function getLocalMatchHistory(): LocalMatchHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LocalMatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalMatchHistoryEntry(
  entry: LocalMatchHistoryEntry
): LocalMatchHistoryEntry[] {
  if (typeof window === "undefined") return [];
  const existing = getLocalMatchHistory();
  if (existing.some((item) => item.id === entry.id)) {
    return existing;
  }
  const updated = [entry, ...existing].slice(0, MAX_HISTORY_ENTRIES);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

export function clearLocalMatchHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(HISTORY_KEY);
}

export function computeHistoryStats(entries: LocalMatchHistoryEntry[]) {
  const total = entries.length;
  const wins = entries.filter(
    (e) => e.outcome === "WIN" || e.outcome === "TIE"
  ).length;
  const losses = entries.filter((e) => e.outcome === "LOSS").length;
  const draws = entries.filter((e) => e.outcome === "DRAW").length;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  let currentStreak = 0;
  for (const e of entries) {
    if (e.outcome === "WIN" || e.outcome === "TIE") {
      currentStreak += 1;
    } else {
      break;
    }
  }

  return { total, wins, losses, draws, winRate, currentStreak };
}
