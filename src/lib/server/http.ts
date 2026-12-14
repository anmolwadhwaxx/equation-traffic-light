import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "./game-service";

export function getPlayerToken(req: NextRequest): string | null {
  return req.headers.get("x-player-token");
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API Error]", err);
  const message =
    err instanceof Error && err.message
      ? err.message
      : "Internal server error.";
  return NextResponse.json({ error: message }, { status: 500 });
}
