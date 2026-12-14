# Equation Traffic Light

A competitive, mobile-first multiplayer mathematical deduction game inspired by *Equation Traffic Light* from *The Devil's Plan*.

## Features

- **Exact 9-Character Mathematical Engine**: Rational `BigInt` arithmetic evaluator supporting `+`, `-`, `×`, `÷`, `^`, and `=` with standard operator precedence (`^` > `× ÷` > `+ -`), zero floating-point drift, leading-zero rejection, and division-by-zero protection.
- **Traffic Light Feedback System**: Server-authoritative `GREEN`, `YELLOW`, and `RED` feedback with exact duplicate-character handling.
- **Real-Time 1v1 Multiplayer**: Private rooms with 6-character codes & invite links, 5-minute creation and guessing timers, simultaneous round resolution, Sudden Death tie-breakers, browser refresh recovery, and rematch support.
- **Security & Secret Isolation**: Secret equations and player session tokens are stored in RLS-locked PostgreSQL tables (`secret_equations`, `player_auth`) with zero public/anon access—only the authoritative Next.js server can read them.

## Tech Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons
- **Backend & Realtime**: Next.js Route Handlers, Supabase (PostgreSQL + Realtime)
- **Testing**: Vitest

---

## Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Create a Supabase Project & Apply Migrations

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase dashboard and run the migration in:
   `supabase/migrations/001_initial_schema.sql`
3. Verify that **Realtime** is enabled for `rooms`, `players`, and `guesses` (included at the bottom of the migration script).

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or commit `.env.local` to Git.

### 4. Run Tests & Start Dev Server

```bash
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deploying to GitHub & Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/).
3. Add the three environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) in **Vercel Project Settings -> Environment Variables**.
4. Deploy!
