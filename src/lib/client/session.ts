import { ClientGameState } from "../game/types";

const DISPLAY_NAME_KEY = "etl_display_name";
const TOKEN_PREFIX = "etl_token_";

export function getSavedDisplayName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(DISPLAY_NAME_KEY) ?? "";
}

export function saveDisplayName(name: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(DISPLAY_NAME_KEY, name);
}

export function getRoomToken(roomCode: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`${TOKEN_PREFIX}${roomCode.toUpperCase()}`);
}

export function saveRoomToken(roomCode: string, token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${TOKEN_PREFIX}${roomCode.toUpperCase()}`, token);
}

async function apiJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["x-player-token"] = token;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export async function apiCreateRoom(
  displayName: string,
  enableTimer: boolean = true
) {
  return apiJson<{
    room: ClientGameState["room"];
    player: ClientGameState["me"];
    sessionToken: string;
  }>("/api/rooms", {
    method: "POST",
    body: JSON.stringify({ displayName, enableTimer }),
  });
}

export async function apiJoinRoom(
  roomCode: string,
  displayName: string,
  existingToken?: string | null
) {
  return apiJson<{
    room: ClientGameState["room"];
    player: ClientGameState["me"];
    sessionToken: string;
  }>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/join`,
    {
      method: "POST",
      body: JSON.stringify({ displayName }),
    },
    existingToken
  );
}

export async function apiGetState(roomCode: string, token: string) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/state`,
    { method: "GET" },
    token
  );
}

export async function apiSetReady(
  roomCode: string,
  token: string,
  isReady: boolean
) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/ready`,
    {
      method: "POST",
      body: JSON.stringify({ isReady }),
    },
    token
  );
}

export async function apiSubmitSecret(
  roomCode: string,
  token: string,
  equation: string
) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/secret`,
    {
      method: "POST",
      body: JSON.stringify({ equation }),
    },
    token
  );
}

export async function apiSubmitGuess(
  roomCode: string,
  token: string,
  guess: string
) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/guess`,
    {
      method: "POST",
      body: JSON.stringify({ guess }),
    },
    token
  );
}

export async function apiTriggerTimeout(roomCode: string, token: string) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/timeout`,
    { method: "POST" },
    token
  );
}

export async function apiRequestRematch(roomCode: string, token: string) {
  return apiJson<ClientGameState>(
    `/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/rematch`,
    { method: "POST" },
    token
  );
}
