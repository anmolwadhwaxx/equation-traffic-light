import { NextRequest, NextResponse } from "next/server";
import { GameService } from "@/lib/server/game-service";
import { getPlayerToken, handleApiError } from "@/lib/server/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = (await req.json()) as { displayName?: string };
    const existingToken = getPlayerToken(req);
    const service = new GameService();
    const result = await service.joinRoom(
      code,
      body.displayName ?? "",
      existingToken
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
