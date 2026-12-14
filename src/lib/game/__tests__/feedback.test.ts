import { describe, expect, it } from "vitest";
import { evaluateGuess, isWinningFeedback } from "../feedback";

describe("evaluateGuess", () => {
  it("marks all GREEN for an exact match", () => {
    const fb = evaluateGuess("112+3=115", "112+3=115");
    expect(fb).toEqual([
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
    ]);
    expect(isWinningFeedback(fb)).toBe(true);
  });

  it("handles duplicate characters accurately (specification example)", () => {
    // Secret: 1 1 2 + 3 = 1 1 5  (four '1's total, at indices 0, 1, 6, 7)
    // Guess:  1 1 1 + 3 = 1 1 5  (five '1's total, at indices 0, 1, 2, 6, 7)
    // Index 2 ('1') must be RED because all four '1's are already matched GREEN!
    const fb = evaluateGuess("112+3=115", "111+3=115");
    expect(fb).toEqual([
      "GREEN",
      "GREEN",
      "RED",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
      "GREEN",
    ]);
    expect(isWinningFeedback(fb)).toBe(false);
  });

  it("allocates YELLOW left-to-right up to remaining count, then RED", () => {
    // Secret: 1 2 3 + 4 = 0 1 7 (Wait: 017 invalid as secret, use 123+4=127 -> '1' at 0,6; '2' at 1,7)
    // Guess:  2 2 2 2 2 2 2 2 2
    // Secret has two '2's (index 1 and index 7).
    // In guess, index 1 and 7 are GREEN. All other '2's must be RED.
    expect(evaluateGuess("123+4=127", "222222222")).toEqual([
      "RED",
      "GREEN",
      "RED",
      "RED",
      "RED",
      "RED",
      "RED",
      "GREEN",
      "RED",
    ]);

    // Secret: 123+4=127 (two '2's at 1, 7)
    // Guess:  211111111 (one '2' at index 0 -> YELLOW; eight '1's, index 6 is GREEN, secret has one remaining '1' at index 0 -> index 1 is YELLOW, rest RED)
    expect(evaluateGuess("123+4=127", "211111111")).toEqual([
      "YELLOW", // 2 (available: 2 -> 1)
      "YELLOW", // 1 (index 6 is GREEN, so 1 remaining '1' -> YELLOW)
      "RED",
      "RED",
      "RED",
      "RED",
      "GREEN", // index 6 matches '1'
      "RED",
      "RED",
    ]);
  });

  it("handles repeated operators correctly", () => {
    // Secret: 1+2+3=6+0 ('+' at 1, 3, 7; '0' at 8)
    // Guess:  +++++0000 -> indices 1,3 are GREEN ('+'), index 8 is GREEN ('0'), 1 remaining '+' -> index 0 YELLOW, rest RED
    const fb = evaluateGuess("1+2+3=6+0", "+++++0000");
    expect(fb).toEqual([
      "YELLOW",
      "GREEN",
      "RED",
      "GREEN",
      "RED",
      "RED",
      "RED",
      "RED",
      "GREEN",
    ]);
  });
});
