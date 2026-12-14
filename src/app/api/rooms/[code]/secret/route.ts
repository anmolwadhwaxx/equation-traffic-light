import { NextRequest, NextResponse } from "next/server";
import { GameService } from "@/lib/server/game-service";
import { getPlayerToken, handleApiError } from "@/lib/server/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token = getPlayerToken(req);
    const body = (await req.json()) as { equation?: string };
    const service = new GameService();
    const state = await service.submitSecret(code, token, body.equation ?? "");
    return NextResponse.json(state, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
