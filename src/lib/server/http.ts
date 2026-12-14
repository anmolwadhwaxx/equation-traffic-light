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
  return NextResponse.json(
    { error: "Internal server error." },
    { status: 500 }
  );
}
