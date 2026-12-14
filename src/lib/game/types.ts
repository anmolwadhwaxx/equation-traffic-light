import { FeedbackColor, GameMode, RoomStatus } from "./constants";

export interface RoomConfig {
  creation_seconds: number | null;
  guess_seconds: number | null;
}

export interface RoomRecord {
  id: string;
  room_code: string;
  mode: GameMode;
  status: RoomStatus;
  current_round: number;
  sudden_death_round: number;
  phase_started_at: string | null;
  phase_ends_at: string | null;
  match_started_at: string | null;
  match_ended_at: string | null;
  winner_player_id: string | null;
  win_reason: "solved" | "forfeit_timeout" | "draw" | "simultaneous_win" | null;
  config: RoomConfig;
  created_at: string;
  expires_at: string;
}

export interface PlayerRecord {
  id: string;
  room_id: string;
  display_name: string;
  player_number: 1 | 2;
  is_ready: boolean;
  has_submitted_secret: boolean;
  connection_status: "connected" | "disconnected";
  rematch_requested: boolean;
  last_seen_at: string;
  created_at: string;
}

export interface GuessRecord {
  id: string;
  room_id: string;
  player_id: string;
  sudden_death_round: number;
  round_number: number;
  guess_string: string | null;
  feedback: FeedbackColor[] | null;
  is_timeout: boolean;
  submitted_at: string;
}

export interface GameHistoryRecord {
  id: string;
  room_id: string;
  winner_player_id: string | null;
  winner_name: string | null;
  loser_name: string | null;
  total_rounds: number;
  sudden_death_rounds: number;
  duration_seconds: number;
  result: "win" | "forfeit" | "draw";
  created_at: string;
}

export interface ClientGameState {
  room: RoomRecord;
  me: PlayerRecord;
  opponent: PlayerRecord | null;
  mySecretEquation: string | null;
  opponentSecretEquation: string | null; // ONLY populated when room.status === 'finished'
  myGuesses: GuessRecord[];
  opponentGuesses: GuessRecord[];
  serverTime: string;
}
