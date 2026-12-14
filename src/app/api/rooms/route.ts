import { NextRequest, NextResponse } from "next/server";
import { GameService } from "@/lib/server/game-service";
import { handleApiError } from "@/lib/server/http";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      displayName?: string;
      enableTimer?: boolean;
    };
    const service = new GameService();
    const result = await service.createRoom(body.displayName ?? "", {
      enableTimer: body.enableTimer,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
