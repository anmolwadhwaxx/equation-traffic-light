export const EQUATION_LENGTH = 9;

export const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
export const MATH_OPERATORS = ["+", "-", "×", "÷", "^"] as const;
export const EQUALS_SIGN = "=" as const;

export const ALLOWED_CHARS = [
  ...DIGITS,
  ...MATH_OPERATORS,
  EQUALS_SIGN,
] as const;

export type AllowedChar = (typeof ALLOWED_CHARS)[number];

export const CREATION_DURATION_SECONDS = 300; // 5 minutes
export const GUESS_DURATION_SECONDS = 300; // 5 minutes

export type GameMode = "classic_duel" | "practice" | "daily" | "blitz";

export type RoomStatus =
  | "lobby"
  | "creating_equations"
  | "guessing"
  | "finished";

export type FeedbackColor = "GREEN" | "YELLOW" | "RED";

export const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ["1", "2", "3", "4", "5", "+"],
  ["6", "7", "8", "9", "0", "-"],
  ["×", "÷", "^", "=", "BACKSPACE", "CLEAR"],
];
