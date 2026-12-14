import { EQUATION_LENGTH, FeedbackColor } from "./constants";

/**
 * Computes Traffic Light feedback for a 9-character guess against a 9-character secret.
 *
 * Rules:
 * 1. First pass: mark exact-position matches as GREEN.
 * 2. Count remaining unmatched occurrences in the secret equation.
 * 3. Second pass (left-to-right): for non-GREEN positions, if the guessed character
 *    still has remaining occurrences > 0, mark YELLOW and decrement; otherwise RED.
 */
export function evaluateGuess(secret: string, guess: string): FeedbackColor[] {
  if (secret.length !== EQUATION_LENGTH || guess.length !== EQUATION_LENGTH) {
    throw new Error(
      `Both secret and guess must be exactly ${EQUATION_LENGTH} characters.`
    );
  }

  const feedback: FeedbackColor[] = new Array<FeedbackColor>(EQUATION_LENGTH).fill("RED");
  const remainingCounts = new Map<string, number>();

  // Pass 1: exact matches -> GREEN, tally unmatched secret characters
  for (let i = 0; i < EQUATION_LENGTH; i++) {
    if (guess[i] === secret[i]) {
      feedback[i] = "GREEN";
    } else {
      const ch = secret[i];
      remainingCounts.set(ch, (remainingCounts.get(ch) ?? 0) + 1);
    }
  }

  // Pass 2: left-to-right YELLOW / RED for non-GREEN positions
  for (let i = 0; i < EQUATION_LENGTH; i++) {
    if (feedback[i] === "GREEN") {
      continue;
    }
    const ch = guess[i];
    const available = remainingCounts.get(ch) ?? 0;
    if (available > 0) {
      feedback[i] = "YELLOW";
      remainingCounts.set(ch, available - 1);
    } else {
      feedback[i] = "RED";
    }
  }

  return feedback;
}

export function isWinningFeedback(feedback: FeedbackColor[]): boolean {
  return (
    feedback.length === EQUATION_LENGTH &&
    feedback.every((color) => color === "GREEN")
  );
}
