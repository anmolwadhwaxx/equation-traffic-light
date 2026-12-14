import crypto from "node:crypto";
import {
  CREATION_DURATION_SECONDS,
  GUESS_DURATION_SECONDS,
} from "../game/constants";
import { evaluateGuess, isWinningFeedback } from "../game/feedback";
import {
  normalizeEquationInput,
  validateEquation,
  validateGuess,
} from "../game/math-engine";
import { ClientGameState, GuessRecord, RoomRecord } from "../game/types";
import { GameStore, getDefaultGameStore } from "./game-store";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    const idx = crypto.randomInt(0, ROOM_CODE_CHARS.length);
    code += ROOM_CODE_CHARS[idx];
  }
  return code;
}

function generateSessionToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function sanitizeDisplayName(name: string): string {
  const trimmed = name.trim().slice(0, 24);
  if (trimmed.length < 1) {
    throw new ApiError(400, "Display name is required.");
  }
  return trimmed;
}

function addSecondsIso(now: Date, seconds: number | null): string | null {
  if (seconds === null) return null;
  return new Date(now.getTime() + seconds * 1000).toISOString();
}

export class GameService {
  private store: GameStore;
  private nowFn: () => Date;

  constructor(store?: GameStore, nowFn: () => Date = () => new Date()) {
    this.store = store ?? getDefaultGameStore();
    this.nowFn = nowFn;
  }

  private async requireActiveRoom(roomCode: string): Promise<RoomRecord> {
    const room = await this.store.getRoomByCode(roomCode.toUpperCase());
    if (!room) {
      throw new ApiError(404, "Room not found.");
    }
    if (new Date(room.expires_at).getTime() < this.nowFn().getTime()) {
      throw new ApiError(410, "This room has expired.");
    }
    return room;
  }

  private async requirePlayer(roomId: string, token: string | null) {
    if (!token) {
      throw new ApiError(401, "Missing player session token.");
    }
    const player = await this.store.getPlayerByToken(roomId, token);
    if (!player) {
      throw new ApiError(403, "Unauthorized for this room.");
    }
    return player;
  }

  async createRoom(
    displayName: string,
    options: { enableTimer?: boolean } = {}
  ) {
    const cleanName = sanitizeDisplayName(displayName);
    const enableTimer = options.enableTimer !== false;
    let room: RoomRecord | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      const existing = await this.store.getRoomByCode(code);
      if (!existing) {
        room = await this.store.createRoom({
          room_code: code,
          mode: "classic_duel",
          config: {
            creation_seconds: enableTimer ? CREATION_DURATION_SECONDS : null,
            guess_seconds: enableTimer ? GUESS_DURATION_SECONDS : null,
          },
        });
        break;
      }
    }

    if (!room) {
      throw new ApiError(500, "Could not allocate a unique room code.");
    }

    const sessionToken = generateSessionToken();
    const player = await this.store.createPlayer({
      room_id: room.id,
      display_name: cleanName,
      player_number: 1,
      session_token: sessionToken,
    });

    return { room, player, sessionToken };
  }

  async joinRoom(roomCode: string, displayName: string, existingToken?: string | null) {
    const room = await this.requireActiveRoom(roomCode);

    // If reconnecting with an existing token for this room, return existing player
    if (existingToken) {
      const existingPlayer = await this.store.getPlayerByToken(
        room.id,
        existingToken
      );
      if (existingPlayer) {
        const updated = await this.store.updatePlayer(existingPlayer.id, {
          connection_status: "connected",
          last_seen_at: this.nowFn().toISOString(),
        });
        return { room, player: updated, sessionToken: existingToken };
      }
    }

    const cleanName = sanitizeDisplayName(displayName);
    const players = await this.store.getPlayersByRoom(room.id);

    if (players.length >= 2) {
      throw new ApiError(409, "This room is already full.");
    }

    const sessionToken = generateSessionToken();
    const playerNumber = players.length === 0 ? 1 : 2;
    const player = await this.store.createPlayer({
      room_id: room.id,
      display_name: cleanName,
      player_number: playerNumber as 1 | 2,
      session_token: sessionToken,
    });

    return { room, player, sessionToken };
  }

  async getState(roomCode: string, token: string | null): Promise<ClientGameState> {
    const room = await this.requireActiveRoom(roomCode);
    const me = await this.requirePlayer(room.id, token);
    const players = await this.store.getPlayersByRoom(room.id);
    const opponent = players.find((p) => p.id !== me.id) ?? null;

    const mySecretRow = await this.store.getSecretEquation(
      room.id,
      me.id,
      room.sudden_death_round
    );

    let opponentSecretEquation: string | null = null;
    if (room.status === "finished" && opponent) {
      const oppSecretRow = await this.store.getSecretEquation(
        room.id,
        opponent.id,
        room.sudden_death_round
      );
      opponentSecretEquation = oppSecretRow?.secret_equation ?? null;
    }

    const allGuesses = await this.store.getGuessesByRoom(room.id);
    const myGuesses = allGuesses.filter((g) => g.player_id === me.id);

    // Mask opponent's guess string for an unresolved active round
    const opponentGuesses: GuessRecord[] = allGuesses
      .filter((g) => g.player_id !== me.id)
      .map((g) => {
        const isCurrentUnresolved =
          room.status === "guessing" &&
          g.sudden_death_round === room.sudden_death_round &&
          g.round_number === room.current_round &&
          g.feedback === null;
        if (isCurrentUnresolved) {
          return {
            ...g,
            guess_string: null,
          };
        }
        return g;
      });

    return {
      room,
      me,
      opponent,
      mySecretEquation: mySecretRow?.secret_equation ?? null,
      opponentSecretEquation,
      myGuesses,
      opponentGuesses,
      serverTime: this.nowFn().toISOString(),
    };
  }

  async setReady(roomCode: string, token: string | null, isReady: boolean) {
    const room = await this.requireActiveRoom(roomCode);
    if (room.status !== "lobby") {
      throw new ApiError(409, "Match has already started.");
    }
    const me = await this.requirePlayer(room.id, token);
    await this.store.updatePlayer(me.id, {
      is_ready: isReady,
      last_seen_at: this.nowFn().toISOString(),
    });

    const players = await this.store.getPlayersByRoom(room.id);
    if (players.length === 2 && players.every((p) => p.is_ready)) {
      const now = this.nowFn();
      await this.store.updateRoom(
        room.id,
        {
          status: "creating_equations",
          current_round: 0,
          sudden_death_round: 0,
          match_started_at: now.toISOString(),
          phase_started_at: now.toISOString(),
          phase_ends_at: addSecondsIso(now, room.config.creation_seconds),
        },
        "lobby"
      );
    }

    return this.getState(roomCode, token);
  }

  async submitSecret(
    roomCode: string,
    token: string | null,
    rawEquation: string
  ) {
    const room = await this.requireActiveRoom(roomCode);
    if (room.status !== "creating_equations") {
      throw new ApiError(409, "Room is not in equation creation phase.");
    }
    const me = await this.requirePlayer(room.id, token);

    const existing = await this.store.getSecretEquation(
      room.id,
      me.id,
      room.sudden_death_round
    );
    if (existing) {
      throw new ApiError(409, "You have already submitted your secret equation.");
    }

    const equation = normalizeEquationInput(rawEquation);
    const validation = validateEquation(equation);
    if (!validation.valid) {
      throw new ApiError(400, validation.error ?? "Invalid equation.");
    }

    await this.store.saveSecretEquation({
      room_id: room.id,
      player_id: me.id,
      sudden_death_round: room.sudden_death_round,
      secret_equation: equation,
    });

    await this.store.updatePlayer(me.id, {
      has_submitted_secret: true,
      last_seen_at: this.nowFn().toISOString(),
    });

    const secrets = await this.store.getSecretsForRound(
      room.id,
      room.sudden_death_round
    );

    if (secrets.length === 2) {
      const now = this.nowFn();
      await this.store.updateRoom(
        room.id,
        {
          status: "guessing",
          current_round: 1,
          phase_started_at: now.toISOString(),
          phase_ends_at: addSecondsIso(now, room.config.guess_seconds),
        },
        "creating_equations"
      );
    }

    return this.getState(roomCode, token);
  }

  async submitGuess(
    roomCode: string,
    token: string | null,
    rawGuess: string
  ) {
    const room = await this.requireActiveRoom(roomCode);
    if (room.status !== "guessing") {
      throw new ApiError(409, "Room is not in the guessing phase.");
    }
    const me = await this.requirePlayer(room.id, token);

    const guess = normalizeEquationInput(rawGuess);
    const validation = validateGuess(guess);
    if (!validation.valid) {
      throw new ApiError(400, validation.error ?? "Invalid guess.");
    }

    const roundGuesses = await this.store.getGuessesForRound(
      room.id,
      room.sudden_death_round,
      room.current_round
    );
    if (roundGuesses.some((g) => g.player_id === me.id)) {
      throw new ApiError(409, "You have already submitted a guess this round.");
    }

    await this.store.createGuess({
      room_id: room.id,
      player_id: me.id,
      sudden_death_round: room.sudden_death_round,
      round_number: room.current_round,
      guess_string: guess,
      is_timeout: false,
    });

    await this.store.updatePlayer(me.id, {
      last_seen_at: this.nowFn().toISOString(),
    });

    await this.tryResolveRound(room);

    return this.getState(roomCode, token);
  }

  private async tryResolveRound(room: RoomRecord) {
    const players = await this.store.getPlayersByRoom(room.id);
    if (players.length < 2) return;

    const roundGuesses = await this.store.getGuessesForRound(
      room.id,
      room.sudden_death_round,
      room.current_round
    );
    if (roundGuesses.length < 2) return;

    const secrets = await this.store.getSecretsForRound(
      room.id,
      room.sudden_death_round
    );
    const secretByPlayer = new Map(
      secrets.map((s) => [s.player_id, s.secret_equation])
    );

    const solvedPlayerIds: string[] = [];

    for (const g of roundGuesses) {
      if (g.is_timeout || !g.guess_string) {
        continue;
      }
      const opponent = players.find((p) => p.id !== g.player_id);
      if (!opponent) continue;
      const opponentSecret = secretByPlayer.get(opponent.id);
      if (!opponentSecret) continue;

      const fb = evaluateGuess(opponentSecret, g.guess_string);
      await this.store.updateGuessFeedback(g.id, fb);
      if (isWinningFeedback(fb)) {
        solvedPlayerIds.push(g.player_id);
      }
    }

    const now = this.nowFn();

    if (solvedPlayerIds.length === 1) {
      const winnerId = solvedPlayerIds[0];
      const winner = players.find((p) => p.id === winnerId) ?? null;
      const loser = players.find((p) => p.id !== winnerId) ?? null;

      await this.store.updateRoom(
        room.id,
        {
          status: "finished",
          winner_player_id: winnerId,
          win_reason: "solved",
          match_ended_at: now.toISOString(),
          phase_ends_at: null,
        },
        "guessing"
      );

      const startedMs = room.match_started_at
        ? new Date(room.match_started_at).getTime()
        : now.getTime();
      await this.store.recordGameHistory({
        room_id: room.id,
        winner_player_id: winnerId,
        winner_name: winner?.display_name ?? null,
        loser_name: loser?.display_name ?? null,
        total_rounds: room.current_round,
        sudden_death_rounds: room.sudden_death_round,
        duration_seconds: Math.max(
          1,
          Math.round((now.getTime() - startedMs) / 1000)
        ),
        result: "win",
      });
      return;
    }

    if (solvedPlayerIds.length === 2) {
      // Simultaneous victory -> finish match so both players see they won & reveal equations
      await this.store.updateRoom(
        room.id,
        {
          status: "finished",
          winner_player_id: null,
          win_reason: "simultaneous_win",
          match_ended_at: now.toISOString(),
          phase_ends_at: null,
        },
        "guessing"
      );

      const startedMs = room.match_started_at
        ? new Date(room.match_started_at).getTime()
        : now.getTime();
      await this.store.recordGameHistory({
        room_id: room.id,
        winner_player_id: null,
        winner_name: players.map((p) => p.display_name).join(" & "),
        loser_name: null,
        total_rounds: room.current_round,
        sudden_death_rounds: room.sudden_death_round,
        duration_seconds: Math.max(
          1,
          Math.round((now.getTime() - startedMs) / 1000)
        ),
        result: "draw",
      });
      return;
    }

    // Advance to next guessing round
    await this.store.updateRoom(
      room.id,
      {
        current_round: room.current_round + 1,
        phase_started_at: now.toISOString(),
        phase_ends_at: addSecondsIso(now, room.config.guess_seconds),
      },
      "guessing"
    );
  }

  async handleTimeout(roomCode: string, token: string | null) {
    const room = await this.requireActiveRoom(roomCode);
    await this.requirePlayer(room.id, token);

    if (!room.phase_ends_at) {
      return this.getState(roomCode, token);
    }

    const now = this.nowFn();
    const endsAt = new Date(room.phase_ends_at).getTime();
    if (now.getTime() + 1000 < endsAt) {
      // Timer has not expired yet on authoritative server clock
      return this.getState(roomCode, token);
    }

    const players = await this.store.getPlayersByRoom(room.id);
    if (players.length < 2) {
      return this.getState(roomCode, token);
    }

    if (room.status === "creating_equations") {
      const secrets = await this.store.getSecretsForRound(
        room.id,
        room.sudden_death_round
      );
      if (secrets.length === 1) {
        const winnerId = secrets[0].player_id;
        const winner = players.find((p) => p.id === winnerId) ?? null;
        const loser = players.find((p) => p.id !== winnerId) ?? null;

        await this.store.updateRoom(
          room.id,
          {
            status: "finished",
            winner_player_id: winnerId,
            win_reason: "forfeit_timeout",
            match_ended_at: now.toISOString(),
            phase_ends_at: null,
          },
          "creating_equations"
        );

        const startedMs = room.match_started_at
          ? new Date(room.match_started_at).getTime()
          : now.getTime();
        await this.store.recordGameHistory({
          room_id: room.id,
          winner_player_id: winnerId,
          winner_name: winner?.display_name ?? null,
          loser_name: loser?.display_name ?? null,
          total_rounds: 0,
          sudden_death_rounds: room.sudden_death_round,
          duration_seconds: Math.max(
            1,
            Math.round((now.getTime() - startedMs) / 1000)
          ),
          result: "forfeit",
        });
      } else if (secrets.length === 0) {
        await this.store.updateRoom(
          room.id,
          {
            status: "finished",
            winner_player_id: null,
            win_reason: "draw",
            match_ended_at: now.toISOString(),
            phase_ends_at: null,
          },
          "creating_equations"
        );
      }
      return this.getState(roomCode, token);
    }

    if (room.status === "guessing") {
      const roundGuesses = await this.store.getGuessesForRound(
        room.id,
        room.sudden_death_round,
        room.current_round
      );
      for (const p of players) {
        const hasSubmitted = roundGuesses.some((g) => g.player_id === p.id);
        if (!hasSubmitted) {
          try {
            await this.store.createGuess({
              room_id: room.id,
              player_id: p.id,
              sudden_death_round: room.sudden_death_round,
              round_number: room.current_round,
              guess_string: null,
              is_timeout: true,
            });
          } catch {
            // Concurrent timeout request already inserted this row
          }
        }
      }

      await this.tryResolveRound(room);
    }

    return this.getState(roomCode, token);
  }

  async requestRematch(roomCode: string, token: string | null) {
    const room = await this.requireActiveRoom(roomCode);
    if (room.status !== "finished") {
      throw new ApiError(409, "Match is not finished yet.");
    }
    const me = await this.requirePlayer(room.id, token);
    await this.store.updatePlayer(me.id, {
      rematch_requested: true,
      last_seen_at: this.nowFn().toISOString(),
    });

    const players = await this.store.getPlayersByRoom(room.id);
    if (players.length === 2 && players.every((p) => p.rematch_requested)) {
      const now = this.nowFn();
      await this.store.deleteRoomSecretsAndGuesses(room.id);
      await this.store.resetPlayersForNewMatch(room.id);
      await this.store.updateRoom(
        room.id,
        {
          status: "creating_equations",
          current_round: 0,
          sudden_death_round: 0,
          winner_player_id: null,
          win_reason: null,
          match_started_at: now.toISOString(),
          match_ended_at: null,
          phase_started_at: now.toISOString(),
          phase_ends_at: addSecondsIso(now, room.config.creation_seconds),
        },
        "finished"
      );
    }

    return this.getState(roomCode, token);
  }
}
