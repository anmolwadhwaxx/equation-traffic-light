import {
  ALLOWED_CHARS,
  EQUATION_LENGTH,
  MATH_OPERATORS,
} from "./constants";
import {
  addRational,
  DivisionByZeroError,
  divRational,
  ExponentOverflowError,
  makeRational,
  mulRational,
  powRational,
  Rational,
  rationalsEqual,
  subRational,
} from "./rational";

const ALLOWED_SET = new Set<string>(ALLOWED_CHARS);
const OPERATOR_SET = new Set<string>(MATH_OPERATORS);

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface EquationValidationResult extends ValidationResult {
  leftValue?: Rational;
  rightValue?: Rational;
}

type Token =
  | { type: "number"; value: Rational }
  | { type: "op"; value: "+" | "-" | "×" | "÷" | "^" };

/**
 * Normalizes physical keyboard aliases (* -> ×, / -> ÷) without altering length.
 */
export function normalizeEquationInput(raw: string): string {
  return raw.replace(/\*/g, "×").replace(/\//g, "÷").trim();
}

/**
 * Validates a 9-character guess. Guesses do NOT need to be mathematically valid,
 * they only need to be 9 characters from the allowed character set.
 */
export function validateGuess(guess: string): ValidationResult {
  if (guess.length !== EQUATION_LENGTH) {
    return {
      valid: false,
      error: "Guess must have exactly nine characters.",
    };
  }

  for (const ch of guess) {
    if (!ALLOWED_SET.has(ch)) {
      return {
        valid: false,
        error: `Invalid character "${ch}".`,
      };
    }
  }

  return { valid: true };
}

function tokenizeSide(side: string): Token[] | { error: string } {
  if (side.length === 0) {
    return { error: "Invalid mathematical expression." };
  }

  if (OPERATOR_SET.has(side[0]) || OPERATOR_SET.has(side[side.length - 1])) {
    return { error: "Invalid mathematical expression." };
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < side.length) {
    const ch = side[i];

    if (OPERATOR_SET.has(ch)) {
      const prev = tokens[tokens.length - 1];
      if (!prev || prev.type === "op") {
        return { error: "Consecutive operators are not allowed." };
      }
      tokens.push({
        type: "op",
        value: ch as "+" | "-" | "×" | "÷" | "^",
      });
      i += 1;
      continue;
    }

    if (ch >= "0" && ch <= "9") {
      let end = i;
      while (end < side.length && side[end] >= "0" && side[end] <= "9") {
        end += 1;
      }
      const numStr = side.slice(i, end);
      if (numStr.length > 1 && numStr.startsWith("0")) {
        return {
          error: "Multi-digit numbers cannot have leading zeros.",
        };
      }
      tokens.push({
        type: "number",
        value: makeRational(BigInt(numStr), BigInt(1)),
      });
      i = end;
      continue;
    }

    return { error: "Invalid mathematical expression." };
  }

  // Ensure exponent operator is always followed by a number
  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (tok.type === "op" && tok.value === "^") {
      const next = tokens[idx + 1];
      if (!next || next.type !== "number") {
        return { error: "Exponent operator must be followed by a number." };
      }
    }
  }

  return tokens;
}

/**
 * Evaluates a validated token array using standard precedence:
 * 1. ^ (right-associative)
 * 2. ×, ÷ (left-to-right)
 * 3. +, - (left-to-right)
 */
function evaluateTokens(tokens: Token[]): Rational {
  let pos = 0;

  function parseExpression(): Rational {
    let left = parseTerm();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === "op" && (tok.value === "+" || tok.value === "-")) {
        pos += 1;
        const right = parseTerm();
        left = tok.value === "+" ? addRational(left, right) : subRational(left, right);
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): Rational {
    let left = parsePower();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === "op" && (tok.value === "×" || tok.value === "÷")) {
        pos += 1;
        const right = parsePower();
        left = tok.value === "×" ? mulRational(left, right) : divRational(left, right);
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): Rational {
    const base = parsePrimary();
    if (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === "op" && tok.value === "^") {
        pos += 1;
        const exponent = parsePower(); // right-associative
        return powRational(base, exponent);
      }
    }
    return base;
  }

  function parsePrimary(): Rational {
    const tok = tokens[pos];
    if (!tok || tok.type !== "number") {
      throw new Error("Invalid mathematical expression.");
    }
    pos += 1;
    return tok.value;
  }

  const result = parseExpression();
  if (pos !== tokens.length) {
    throw new Error("Invalid mathematical expression.");
  }
  return result;
}

/**
 * Validates a 9-character secret equation against all Equation Traffic Light rules.
 */
export function validateEquation(equation: string): EquationValidationResult {
  if (equation.length !== EQUATION_LENGTH) {
    return {
      valid: false,
      error: "Equation must have exactly nine characters.",
    };
  }

  for (const ch of equation) {
    if (!ALLOWED_SET.has(ch)) {
      return {
        valid: false,
        error: `Invalid character "${ch}".`,
      };
    }
  }

  const parts = equation.split("=");
  if (parts.length !== 2) {
    return {
      valid: false,
      error: "Exactly one equals sign is required.",
    };
  }

  const [leftSide, rightSide] = parts;

  const leftTokens = tokenizeSide(leftSide);
  if ("error" in leftTokens) {
    return { valid: false, error: leftTokens.error };
  }

  const rightTokens = tokenizeSide(rightSide);
  if ("error" in rightTokens) {
    return { valid: false, error: rightTokens.error };
  }

  try {
    const leftValue = evaluateTokens(leftTokens);
    const rightValue = evaluateTokens(rightTokens);

    if (!rationalsEqual(leftValue, rightValue)) {
      return {
        valid: false,
        error: "Equation is mathematically incorrect.",
        leftValue,
        rightValue,
      };
    }

    return {
      valid: true,
      leftValue,
      rightValue,
    };
  } catch (err) {
    if (err instanceof DivisionByZeroError) {
      return { valid: false, error: "Division by zero is not allowed." };
    }
    if (err instanceof ExponentOverflowError) {
      return { valid: false, error: "Exponent is too large to evaluate." };
    }
    return { valid: false, error: "Invalid mathematical expression." };
  }
}
