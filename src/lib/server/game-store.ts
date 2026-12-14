import { FeedbackColor, GameMode, RoomStatus } from "../game/constants";
import {
  GameHistoryRecord,
  GuessRecord,
  PlayerRecord,
  RoomConfig,
  RoomRecord,
} from "../game/types";
import { getSupabaseAdminClient } from "../supabase/server";

export interface SecretEquationRecord {
  id: string;
  room_id: string;
  player_id: string;
  sudden_death_round: number;
  secret_equation: string;
  created_at: string;
}

export interface GameStore {
  createRoom(input: {
    room_code: string;
    mode: GameMode;
    config: RoomConfig;
  }): Promise<RoomRecord>;
  getRoomByCode(roomCode: string): Promise<RoomRecord | null>;
  updateRoom(
    roomId: string,
    patch: Partial<RoomRecord>,
    expectedStatus?: RoomStatus
  ): Promise<RoomRecord | null>;

  createPlayer(input: {
    room_id: string;
    display_name: string;
    player_number: 1 | 2;
    session_token: string;
  }): Promise<PlayerRecord>;
  getPlayersByRoom(roomId: string): Promise<PlayerRecord[]>;
  getPlayerByToken(
    roomId: string,
    sessionToken: string
  ): Promise<PlayerRecord | null>;
  updatePlayer(
    playerId: string,
    patch: Partial<PlayerRecord>
  ): Promise<PlayerRecord>;
  resetPlayersForNewMatch(roomId: string): Promise<void>;

  saveSecretEquation(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    secret_equation: string;
  }): Promise<SecretEquationRecord>;
  getSecretEquation(
    roomId: string,
    playerId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord | null>;
  getSecretsForRound(
    roomId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord[]>;
  deleteRoomSecretsAndGuesses(roomId: string): Promise<void>;

  createGuess(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    round_number: number;
    guess_string: string | null;
    is_timeout: boolean;
  }): Promise<GuessRecord>;
  getGuessesByRoom(roomId: string): Promise<GuessRecord[]>;
  getGuessesForRound(
    roomId: string,
    suddenDeathRound: number,
    roundNumber: number
  ): Promise<GuessRecord[]>;
  updateGuessFeedback(
    guessId: string,
    feedback: FeedbackColor[]
  ): Promise<GuessRecord>;

  recordGameHistory(input: {
    room_id: string;
    winner_player_id: string | null;
    winner_name: string | null;
    loser_name: string | null;
    total_rounds: number;
    sudden_death_rounds: number;
    duration_seconds: number;
    result: "win" | "forfeit" | "draw";
  }): Promise<GameHistoryRecord>;
}

export class SupabaseGameStore implements GameStore {
  private get db() {
    return getSupabaseAdminClient();
  }

  async createRoom(input: {
    room_code: string;
    mode: GameMode;
    config: RoomConfig;
  }): Promise<RoomRecord> {
    const { data, error } = await this.db
      .from("rooms")
      .insert({
        room_code: input.room_code,
        mode: input.mode,
        config: input.config,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to create room.");
    }
    return data as RoomRecord;
  }

  async getRoomByCode(roomCode: string): Promise<RoomRecord | null> {
    const { data, error } = await this.db
      .from("rooms")
      .select("*")
      .eq("room_code", roomCode.toUpperCase())
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as RoomRecord | null) ?? null;
  }

  async updateRoom(
    roomId: string,
    patch: Partial<RoomRecord>,
    expectedStatus?: RoomStatus
  ): Promise<RoomRecord | null> {
    let query = this.db.from("rooms").update(patch).eq("id", roomId);
    if (expectedStatus) {
      query = query.eq("status", expectedStatus);
    }
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RoomRecord | null) ?? null;
  }

  async createPlayer(input: {
    room_id: string;
    display_name: string;
    player_number: 1 | 2;
    session_token: string;
  }): Promise<PlayerRecord> {
    const { data: player, error } = await this.db
      .from("players")
      .insert({
        room_id: input.room_id,
        display_name: input.display_name,
        player_number: input.player_number,
      })
      .select("*")
      .single();

    if (error || !player) {
      throw new Error(error?.message ?? "Failed to create player.");
    }

    const { error: authError } = await this.db.from("player_auth").insert({
      player_id: player.id,
      session_token: input.session_token,
    });

    if (authError) {
      await this.db.from("players").delete().eq("id", player.id);
      throw new Error(authError.message);
    }

    return player as PlayerRecord;
  }

  async getPlayersByRoom(roomId: string): Promise<PlayerRecord[]> {
    const { data, error } = await this.db
      .from("players")
      .select("*")
      .eq("room_id", roomId)
      .order("player_number", { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as PlayerRecord[];
  }

  async getPlayerByToken(
    roomId: string,
    sessionToken: string
  ): Promise<PlayerRecord | null> {
    const { data: authRow, error: authErr } = await this.db
      .from("player_auth")
      .select("player_id")
      .eq("session_token", sessionToken)
      .maybeSingle();

    if (authErr) throw new Error(authErr.message);
    if (!authRow) return null;

    const { data: player, error: playerErr } = await this.db
      .from("players")
      .select("*")
      .eq("id", authRow.player_id)
      .eq("room_id", roomId)
      .maybeSingle();

    if (playerErr) throw new Error(playerErr.message);
    return (player as PlayerRecord | null) ?? null;
  }

  async updatePlayer(
    playerId: string,
    patch: Partial<PlayerRecord>
  ): Promise<PlayerRecord> {
    const { data, error } = await this.db
      .from("players")
      .update(patch)
      .eq("id", playerId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to update player.");
    }
    return data as PlayerRecord;
  }

  async resetPlayersForNewMatch(roomId: string): Promise<void> {
    const { error } = await this.db
      .from("players")
      .update({
        has_submitted_secret: false,
        rematch_requested: false,
        is_ready: true,
      })
      .eq("room_id", roomId);

    if (error) throw new Error(error.message);
  }

  async saveSecretEquation(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    secret_equation: string;
  }): Promise<SecretEquationRecord> {
    const { data, error } = await this.db
      .from("secret_equations")
      .insert(input)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to save secret equation.");
    }
    return data as SecretEquationRecord;
  }

  async getSecretEquation(
    roomId: string,
    playerId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord | null> {
    const { data, error } = await this.db
      .from("secret_equations")
      .select("*")
      .eq("room_id", roomId)
      .eq("player_id", playerId)
      .eq("sudden_death_round", suddenDeathRound)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as SecretEquationRecord | null) ?? null;
  }

  async getSecretsForRound(
    roomId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord[]> {
    const { data, error } = await this.db
      .from("secret_equations")
      .select("*")
      .eq("room_id", roomId)
      .eq("sudden_death_round", suddenDeathRound);

    if (error) throw new Error(error.message);
    return (data ?? []) as SecretEquationRecord[];
  }

  async deleteRoomSecretsAndGuesses(roomId: string): Promise<void> {
    const { error: secErr } = await this.db
      .from("secret_equations")
      .delete()
      .eq("room_id", roomId);
    if (secErr) throw new Error(secErr.message);

    const { error: guessErr } = await this.db
      .from("guesses")
      .delete()
      .eq("room_id", roomId);
    if (guessErr) throw new Error(guessErr.message);
  }

  async createGuess(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    round_number: number;
    guess_string: string | null;
    is_timeout: boolean;
  }): Promise<GuessRecord> {
    const { data, error } = await this.db
      .from("guesses")
      .insert(input)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to submit guess.");
    }
    return data as GuessRecord;
  }

  async getGuessesByRoom(roomId: string): Promise<GuessRecord[]> {
    const { data, error } = await this.db
      .from("guesses")
      .select("*")
      .eq("room_id", roomId)
      .order("sudden_death_round", { ascending: true })
      .order("round_number", { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as GuessRecord[];
  }

  async getGuessesForRound(
    roomId: string,
    suddenDeathRound: number,
    roundNumber: number
  ): Promise<GuessRecord[]> {
    const { data, error } = await this.db
      .from("guesses")
      .select("*")
      .eq("room_id", roomId)
      .eq("sudden_death_round", suddenDeathRound)
      .eq("round_number", roundNumber);

    if (error) throw new Error(error.message);
    return (data ?? []) as GuessRecord[];
  }

  async updateGuessFeedback(
    guessId: string,
    feedback: FeedbackColor[]
  ): Promise<GuessRecord> {
    const { data, error } = await this.db
      .from("guesses")
      .update({ feedback })
      .eq("id", guessId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to update guess feedback.");
    }
    return data as GuessRecord;
  }

  async recordGameHistory(input: {
    room_id: string;
    winner_player_id: string | null;
    winner_name: string | null;
    loser_name: string | null;
    total_rounds: number;
    sudden_death_rounds: number;
    duration_seconds: number;
    result: "win" | "forfeit" | "draw";
  }): Promise<GameHistoryRecord> {
    const { data, error } = await this.db
      .from("game_history")
      .insert(input)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to record game history.");
    }
    return data as GameHistoryRecord;
  }
}

/**
 * Deterministic in-memory GameStore for unit/integration tests.
 */
export class InMemoryGameStore implements GameStore {
  private rooms = new Map<string, RoomRecord>();
  private players = new Map<string, PlayerRecord>();
  private tokens = new Map<string, string>(); // token -> playerId
  private secrets: SecretEquationRecord[] = [];
  private guesses: GuessRecord[] = [];
  public history: GameHistoryRecord[] = [];

  private uuid(): string {
    return crypto.randomUUID();
  }

  async createRoom(input: {
    room_code: string;
    mode: GameMode;
    config: RoomConfig;
  }): Promise<RoomRecord> {
    const now = new Date();
    const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const room: RoomRecord = {
      id: this.uuid(),
      room_code: input.room_code,
      mode: input.mode,
      status: "lobby",
      current_round: 0,
      sudden_death_round: 0,
      phase_started_at: null,
      phase_ends_at: null,
      match_started_at: null,
      match_ended_at: null,
      winner_player_id: null,
      win_reason: null,
      config: input.config,
      created_at: now.toISOString(),
      expires_at: expires.toISOString(),
    };
    this.rooms.set(room.id, room);
    return { ...room };
  }

  async getRoomByCode(roomCode: string): Promise<RoomRecord | null> {
    for (const room of this.rooms.values()) {
      if (room.room_code === roomCode.toUpperCase()) {
        return { ...room };
      }
    }
    return null;
  }

  async updateRoom(
    roomId: string,
    patch: Partial<RoomRecord>,
    expectedStatus?: RoomStatus
  ): Promise<RoomRecord | null> {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    if (expectedStatus && room.status !== expectedStatus) return null;
    const updated = { ...room, ...patch };
    this.rooms.set(roomId, updated);
    return { ...updated };
  }

  async createPlayer(input: {
    room_id: string;
    display_name: string;
    player_number: 1 | 2;
    session_token: string;
  }): Promise<PlayerRecord> {
    for (const p of this.players.values()) {
      if (p.room_id === input.room_id && p.player_number === input.player_number) {
        throw new Error("Player slot already occupied.");
      }
    }
    const now = new Date().toISOString();
    const player: PlayerRecord = {
      id: this.uuid(),
      room_id: input.room_id,
      display_name: input.display_name,
      player_number: input.player_number,
      is_ready: false,
      has_submitted_secret: false,
      connection_status: "connected",
      rematch_requested: false,
      last_seen_at: now,
      created_at: now,
    };
    this.players.set(player.id, player);
    this.tokens.set(input.session_token, player.id);
    return { ...player };
  }

  async getPlayersByRoom(roomId: string): Promise<PlayerRecord[]> {
    return Array.from(this.players.values())
      .filter((p) => p.room_id === roomId)
      .sort((a, b) => a.player_number - b.player_number)
      .map((p) => ({ ...p }));
  }

  async getPlayerByToken(
    roomId: string,
    sessionToken: string
  ): Promise<PlayerRecord | null> {
    const playerId = this.tokens.get(sessionToken);
    if (!playerId) return null;
    const player = this.players.get(playerId);
    if (!player || player.room_id !== roomId) return null;
    return { ...player };
  }

  async updatePlayer(
    playerId: string,
    patch: Partial<PlayerRecord>
  ): Promise<PlayerRecord> {
    const player = this.players.get(playerId);
    if (!player) throw new Error("Player not found.");
    const updated = { ...player, ...patch };
    this.players.set(playerId, updated);
    return { ...updated };
  }

  async resetPlayersForNewMatch(roomId: string): Promise<void> {
    for (const [id, p] of this.players.entries()) {
      if (p.room_id === roomId) {
        this.players.set(id, {
          ...p,
          has_submitted_secret: false,
          rematch_requested: false,
          is_ready: true,
        });
      }
    }
  }

  async saveSecretEquation(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    secret_equation: string;
  }): Promise<SecretEquationRecord> {
    const existing = this.secrets.find(
      (s) =>
        s.room_id === input.room_id &&
        s.player_id === input.player_id &&
        s.sudden_death_round === input.sudden_death_round
    );
    if (existing) {
      throw new Error("Secret already submitted for this round.");
    }
    const record: SecretEquationRecord = {
      id: this.uuid(),
      ...input,
      created_at: new Date().toISOString(),
    };
    this.secrets.push(record);
    return { ...record };
  }

  async getSecretEquation(
    roomId: string,
    playerId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord | null> {
    const found = this.secrets.find(
      (s) =>
        s.room_id === roomId &&
        s.player_id === playerId &&
        s.sudden_death_round === suddenDeathRound
    );
    return found ? { ...found } : null;
  }

  async getSecretsForRound(
    roomId: string,
    suddenDeathRound: number
  ): Promise<SecretEquationRecord[]> {
    return this.secrets
      .filter(
        (s) => s.room_id === roomId && s.sudden_death_round === suddenDeathRound
      )
      .map((s) => ({ ...s }));
  }

  async deleteRoomSecretsAndGuesses(roomId: string): Promise<void> {
    this.secrets = this.secrets.filter((s) => s.room_id !== roomId);
    this.guesses = this.guesses.filter((g) => g.room_id !== roomId);
  }

  async createGuess(input: {
    room_id: string;
    player_id: string;
    sudden_death_round: number;
    round_number: number;
    guess_string: string | null;
    is_timeout: boolean;
  }): Promise<GuessRecord> {
    const dup = this.guesses.find(
      (g) =>
        g.room_id === input.room_id &&
        g.player_id === input.player_id &&
        g.sudden_death_round === input.sudden_death_round &&
        g.round_number === input.round_number
    );
    if (dup) {
      throw new Error("Duplicate guess for this round.");
    }
    const record: GuessRecord = {
      id: this.uuid(),
      ...input,
      feedback: null,
      submitted_at: new Date().toISOString(),
    };
    this.guesses.push(record);
    return { ...record };
  }

  async getGuessesByRoom(roomId: string): Promise<GuessRecord[]> {
    return this.guesses
      .filter((g) => g.room_id === roomId)
      .sort((a, b) =>
        a.sudden_death_round !== b.sudden_death_round
          ? a.sudden_death_round - b.sudden_death_round
          : a.round_number - b.round_number
      )
      .map((g) => ({ ...g }));
  }

  async getGuessesForRound(
    roomId: string,
    suddenDeathRound: number,
    roundNumber: number
  ): Promise<GuessRecord[]> {
    return this.guesses
      .filter(
        (g) =>
          g.room_id === roomId &&
          g.sudden_death_round === suddenDeathRound &&
          g.round_number === roundNumber
      )
      .map((g) => ({ ...g }));
  }

  async updateGuessFeedback(
    guessId: string,
    feedback: FeedbackColor[]
  ): Promise<GuessRecord> {
    const idx = this.guesses.findIndex((g) => g.id === guessId);
    if (idx === -1) throw new Error("Guess not found.");
    this.guesses[idx] = { ...this.guesses[idx], feedback };
    return { ...this.guesses[idx] };
  }

  async recordGameHistory(input: {
    room_id: string;
    winner_player_id: string | null;
    winner_name: string | null;
    loser_name: string | null;
    total_rounds: number;
    sudden_death_rounds: number;
    duration_seconds: number;
    result: "win" | "forfeit" | "draw";
  }): Promise<GameHistoryRecord> {
    const record: GameHistoryRecord = {
      id: this.uuid(),
      ...input,
      created_at: new Date().toISOString(),
    };
    this.history.push(record);
    return { ...record };
  }
}

const globalForStore = globalThis as unknown as {
  __etlInMemoryStore?: InMemoryGameStore;
};

export function getDefaultGameStore(): GameStore {
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (hasSupabase) {
    return new SupabaseGameStore();
  }

  if (!globalForStore.__etlInMemoryStore) {
    globalForStore.__etlInMemoryStore = new InMemoryGameStore();
  }
  return globalForStore.__etlInMemoryStore;
}
