import { describe, expect, it } from "vitest";
import {
  normalizeEquationInput,
  validateEquation,
  validateGuess,
} from "../math-engine";

describe("validateEquation", () => {
  it("accepts valid 9-character equations from the specification", () => {
    expect(validateEquation("111+2=113").valid).toBe(true);
    expect(validateEquation("91×9^0=91").valid).toBe(true);
    expect(validateEquation("47=2^5+15").valid).toBe(true);
  });

  it("handles exact rational arithmetic without floating-point drift", () => {
    // 1 ÷ 3 × 3 = 1 (9 chars: 1 ÷ 3 × 3 = 1 -> 7 chars, so pad with 0+ or 10)
    // 10÷3×3=10 is 9 chars!
    expect(validateEquation("10÷3×3=10").valid).toBe(true);
    // 1÷7×7+0=1 is 9 chars!
    expect(validateEquation("1÷7×7+0=1").valid).toBe(true);
    // 1÷2+1÷2=1 is 9 chars!
    expect(validateEquation("1÷2+1÷2=1").valid).toBe(true);
  });

  it("enforces standard operator precedence (^ > ×/÷ > +/-)", () => {
    // 2+3×4=14 -> 8 chars -> 2+3×4=014 invalid leading zero, so 12+3×4=24 (9 chars)
    expect(validateEquation("12+3×4=24").valid).toBe(true);
    expect(validateEquation("2×3^2=180").valid).toBe(false);
    // 2×3^2+0=18 is 10 chars, 2×3^2=9+9 is 9 chars (18 = 18)
    expect(validateEquation("2×3^2=9+9").valid).toBe(true);
    // Left-to-right for × and ÷: 12÷3×2=08 (invalid), 12÷3×2=8 (7), 24÷4×3=18 (9 chars!)
    expect(validateEquation("24÷4×3=18").valid).toBe(true);
    // Left-to-right for + and -: 10-3+2=9 (8), 10-3+12=19 (9 chars!)
    expect(validateEquation("10-3+12=19").valid).toBe(false); // 10 chars
    expect(validateEquation("10-3+4=11").valid).toBe(true);
  });

  it("rejects wrong length", () => {
    const short = validateEquation("1+1=2");
    expect(short.valid).toBe(false);
    expect(short.error).toContain("nine characters");

    const long = validateEquation("100+20=120");
    expect(long.valid).toBe(false);
  });

  it("rejects missing or multiple equals signs", () => {
    expect(validateEquation("123456789").valid).toBe(false);
    expect(validateEquation("1+1=2=1+1").valid).toBe(false);
  });

  it("rejects consecutive operators and leading/trailing operators", () => {
    expect(validateEquation("12++3=150").valid).toBe(false);
    expect(validateEquation("12×-3=360").valid).toBe(false);
    expect(validateEquation("+1+2=0003").valid).toBe(false);
    expect(validateEquation("1+2+=3+00").valid).toBe(false);
    expect(validateEquation("12+3=+150").valid).toBe(false);
    expect(validateEquation("12+3=150+").valid).toBe(false);
  });

  it("rejects multi-digit numbers with leading zeros while allowing single 0", () => {
    expect(validateEquation("01+2=3+00").valid).toBe(false);
    expect(validateEquation("11+02=130").valid).toBe(false);
    expect(validateEquation("11+0=11+0").valid).toBe(true);
    expect(validateEquation("0×99+5=50").valid).toBe(false);
    expect(validateEquation("0×99+50=5").valid).toBe(false);
    expect(validateEquation("0×999+5=5").valid).toBe(true);
  });

  it("rejects division by zero, including evaluated zero expressions", () => {
    const direct = validateEquation("10÷0+1=11");
    expect(direct.valid).toBe(false);
    expect(direct.error).toContain("Division by zero");

    // 1÷(0) via 0×5 -> 10÷0×5=1
    const zeroDiv = validateEquation("10÷0×5=10");
    expect(zeroDiv.valid).toBe(false);
    expect(zeroDiv.error).toContain("Division by zero");
  });

  it("rejects mathematically incorrect equations", () => {
    const res = validateEquation("111+2=114");
    expect(res.valid).toBe(false);
    expect(res.error).toContain("incorrect");
  });

  it("handles large valid exponents safely without hanging", () => {
    expect(validateEquation("9^99=9^99").valid).toBe(true);
  });
});

describe("validateGuess", () => {
  it("accepts mathematically invalid 9-character strings from allowed charset", () => {
    expect(validateGuess("+++++++++").valid).toBe(true);
    expect(validateGuess("123456789").valid).toBe(true);
    expect(validateGuess("111+3=115").valid).toBe(true);
  });

  it("rejects wrong length or disallowed characters", () => {
    expect(validateGuess("12345678").valid).toBe(false);
    expect(validateGuess("12345678a").valid).toBe(false);
    expect(validateGuess("12345678(").valid).toBe(false);
  });

  it("normalizes * and / aliases", () => {
    expect(normalizeEquationInput("2*3/2=3+0")).toBe("2×3÷2=3+0");
  });
});
