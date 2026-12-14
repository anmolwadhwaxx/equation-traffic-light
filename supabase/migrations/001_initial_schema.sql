-- Equation Traffic Light: Initial PostgreSQL + Supabase Schema
-- Security model:
--   - `secret_equations` and `player_auth` have RLS enabled with NO anon/public policies.
--     Only the authoritative Next.js server (using SUPABASE_SERVICE_ROLE_KEY) can access them.
--   - `rooms`, `players`, `guesses`, and `game_history` allow public SELECT for Realtime updates,
--     while all mutations go through authoritative Next.js API routes.

create extension if not exists "pgcrypto";

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  mode text not null default 'classic_duel',
  status text not null default 'lobby'
    check (status in ('lobby', 'creating_equations', 'guessing', 'finished')),
  current_round integer not null default 0,
  sudden_death_round integer not null default 0,
  phase_started_at timestamptz,
  phase_ends_at timestamptz,
  match_started_at timestamptz,
  match_ended_at timestamptz,
  winner_player_id uuid,
  win_reason text check (win_reason in ('solved', 'forfeit_timeout', 'draw', 'simultaneous_win') or win_reason is null),
  config jsonb not null default '{"creation_seconds": 300, "guess_seconds": 300}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_rooms_room_code on public.rooms (room_code);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  display_name text not null,
  player_number smallint not null check (player_number in (1, 2)),
  is_ready boolean not null default false,
  has_submitted_secret boolean not null default false,
  connection_status text not null default 'connected'
    check (connection_status in ('connected', 'disconnected')),
  rematch_requested boolean not null default false,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (room_id, player_number)
);

create index if not exists idx_players_room_id on public.players (room_id);

-- Private session tokens (never readable by anon/client)
create table if not exists public.player_auth (
  player_id uuid primary key references public.players(id) on delete cascade,
  session_token text unique not null,
  created_at timestamptz not null default now()
);

-- Private secret equations (never readable by anon/client)
create table if not exists public.secret_equations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  sudden_death_round integer not null default 0,
  secret_equation text not null,
  created_at timestamptz not null default now(),
  unique (room_id, player_id, sudden_death_round)
);

create index if not exists idx_secret_equations_room_sd on public.secret_equations (room_id, sudden_death_round);

create table if not exists public.guesses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  sudden_death_round integer not null default 0,
  round_number integer not null,
  guess_string text,
  feedback jsonb,
  is_timeout boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (room_id, player_id, sudden_death_round, round_number)
);

create index if not exists idx_guesses_room_round on public.guesses (room_id, sudden_death_round, round_number);

create table if not exists public.game_history (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  winner_player_id uuid references public.players(id) on delete set null,
  winner_name text,
  loser_name text,
  total_rounds integer not null,
  sudden_death_rounds integer not null default 0,
  duration_seconds integer not null,
  result text not null check (result in ('win', 'forfeit', 'draw')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on all tables
alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.player_auth enable row level security;
alter table public.secret_equations enable row level security;
alter table public.guesses enable row level security;
alter table public.game_history enable row level security;

-- Public read policies for non-secret multiplayer state
create policy "Public read rooms" on public.rooms for select using (true);
create policy "Public read players" on public.players for select using (true);
create policy "Public read guesses" on public.guesses for select using (true);
create policy "Public read game_history" on public.game_history for select using (true);

-- Note: player_auth and secret_equations intentionally have NO public policies.
-- All writes and secret reads are performed exclusively by the server via service_role.

-- Enable Supabase Realtime for live match synchronization
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.players;
alter publication supabase_realtime add table public.guesses;

-- Explicit role grants for Supabase API access
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant select on public.rooms, public.players, public.guesses, public.game_history to anon, authenticated;
