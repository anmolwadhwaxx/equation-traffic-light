import { describe, expect, it } from "vitest";
import { ApiError, GameService } from "../game-service";
import { InMemoryGameStore } from "../game-store";

describe("GameService multiplayer integration", () => {
  it("runs a complete 2-player match from lobby to victory and rematch", async () => {
    let now = new Date("2026-12-15T00:00:00Z");
    const store = new InMemoryGameStore();
    const service = new GameService(store, () => now);

    // 1. Player 1 creates room
    const p1 = await service.createRoom("Alice");
    const code = p1.room.room_code;
    expect(p1.room.status).toBe("lobby");

    // 2. Player 2 joins room
    const p2 = await service.joinRoom(code, "Bob");
    expect(p2.player.player_number).toBe(2);

    // 3. Third player cannot join
    await expect(service.joinRoom(code, "Charlie")).rejects.toThrow(ApiError);

    // 4. Both players ready -> transitions to creating_equations
    await service.setReady(code, p1.sessionToken, true);
    const afterReady = await service.setReady(code, p2.sessionToken, true);
    expect(afterReady.room.status).toBe("creating_equations");

    // 5. Players submit secret equations; opponent secret is NEVER exposed
    await service.submitSecret(code, p1.sessionToken, "111+2=113");
    const midState = await service.getState(code, p2.sessionToken);
    expect(midState.opponentSecretEquation).toBeNull();
    expect(midState.opponent?.has_submitted_secret).toBe(true);

    const afterSecrets = await service.submitSecret(
      code,
      p2.sessionToken,
      "47=2^5+15"
    );
    expect(afterSecrets.room.status).toBe("guessing");
    expect(afterSecrets.room.current_round).toBe(1);

    // 6. Round 1: P1 submits probe, P2 cannot see P1's guess string until resolved
    await service.submitGuess(code, p1.sessionToken, "123456789");
    const p2BeforeGuess = await service.getState(code, p2.sessionToken);
    expect(p2BeforeGuess.opponentGuesses[0].guess_string).toBeNull();

    // Duplicate guess in same round is rejected
    await expect(
      service.submitGuess(code, p1.sessionToken, "987654321")
    ).rejects.toThrow("already submitted");

    // P2 submits -> round 1 resolves and advances to round 2
    const afterR1 = await service.submitGuess(code, p2.sessionToken, "111+3=115");
    expect(afterR1.room.current_round).toBe(2);
    expect(afterR1.myGuesses[0].feedback).toEqual([
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "YELLOW",
      "GREEN",
      "GREEN",
      "GREEN",
      "RED",
    ]);

    // 7. Round 2: P1 solves P2's equation! P2 guesses wrong -> P1 wins
    await service.submitGuess(code, p1.sessionToken, "47=2^5+15");
    const afterR2 = await service.submitGuess(code, p2.sessionToken, "000000000");

    expect(afterR2.room.status).toBe("finished");
    expect(afterR2.room.winner_player_id).toBe(p1.player.id);
    expect(afterR2.opponentSecretEquation).toBe("111+2=113");
    expect(store.history.length).toBe(1);

    // 8. Rematch resets room to creating_equations when both accept
    await service.requestRematch(code, p1.sessionToken);
    const rematchState = await service.requestRematch(code, p2.sessionToken);
    expect(rematchState.room.status).toBe("creating_equations");
    expect(rematchState.myGuesses.length).toBe(0);
  });

  it("triggers sudden death when both players solve in the same round", async () => {
    const store = new InMemoryGameStore();
    const service = new GameService(store);

    const p1 = await service.createRoom("Alice");
    const code = p1.room.room_code;
    const p2 = await service.joinRoom(code, "Bob");

    await service.setReady(code, p1.sessionToken, true);
    await service.setReady(code, p2.sessionToken, true);

    await service.submitSecret(code, p1.sessionToken, "111+2=113");
    await service.submitSecret(code, p2.sessionToken, "91×9^0=91");

    // Both solve simultaneously in round 1
    await service.submitGuess(code, p1.sessionToken, "91×9^0=91");
    const afterSimultaneous = await service.submitGuess(
      code,
      p2.sessionToken,
      "111+2=113"
    );

    expect(afterSimultaneous.room.status).toBe("finished");
    expect(afterSimultaneous.room.win_reason).toBe("simultaneous_win");
    expect(afterSimultaneous.room.winner_player_id).toBeNull();
    expect(afterSimultaneous.opponentSecretEquation).toBe("111+2=113");
  });

  it("awards no clues on guessing timeout and advances round", async () => {
    let now = new Date("2026-12-15T00:00:00Z");
    const store = new InMemoryGameStore();
    const service = new GameService(store, () => now);

    const p1 = await service.createRoom("Alice");
    const code = p1.room.room_code;
    const p2 = await service.joinRoom(code, "Bob");

    await service.setReady(code, p1.sessionToken, true);
    await service.setReady(code, p2.sessionToken, true);

    await service.submitSecret(code, p1.sessionToken, "111+2=113");
    await service.submitSecret(code, p2.sessionToken, "91×9^0=91");

    // Only P1 submits in round 1
    await service.submitGuess(code, p1.sessionToken, "123456789");

    // Advance clock past 5-minute guessing timer
    now = new Date(now.getTime() + 301 * 1000);
    const afterTimeout = await service.handleTimeout(code, p1.sessionToken);

    expect(afterTimeout.room.status).toBe("guessing");
    expect(afterTimeout.room.current_round).toBe(2);
    expect(afterTimeout.myGuesses[0].feedback).not.toBeNull();
    expect(afterTimeout.opponentGuesses[0].is_timeout).toBe(true);
    expect(afterTimeout.opponentGuesses[0].feedback).toBeNull();
  });

  it("supports creating an untimed room (no 5-minute limit)", async () => {
    const store = new InMemoryGameStore();
    const service = new GameService(store);

    const p1 = await service.createRoom("Alice", { enableTimer: false });
    const code = p1.room.room_code;
    const p2 = await service.joinRoom(code, "Bob");

    await service.setReady(code, p1.sessionToken, true);
    const creationState = await service.setReady(code, p2.sessionToken, true);
    expect(creationState.room.phase_ends_at).toBeNull();
    expect(creationState.room.config.creation_seconds).toBeNull();
    expect(creationState.room.config.guess_seconds).toBeNull();

    await service.submitSecret(code, p1.sessionToken, "111+2=113");
    const guessingState = await service.submitSecret(
      code,
      p2.sessionToken,
      "91×9^0=91"
    );
    expect(guessingState.room.status).toBe("guessing");
    expect(guessingState.room.phase_ends_at).toBeNull();
  });
});
