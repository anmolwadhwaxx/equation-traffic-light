export interface Rational {
  num: bigint;
  den: bigint;
}

const ZERO = BigInt(0);
const ONE = BigInt(1);
const NEG_ONE = BigInt(-1);
const MAX_EXPONENT = BigInt(1000);

export class DivisionByZeroError extends Error {
  constructor() {
    super("Division by zero is not allowed.");
    this.name = "DivisionByZeroError";
  }
}

export class ExponentOverflowError extends Error {
  constructor() {
    super("Exponent is too large to evaluate.");
    this.name = "ExponentOverflowError";
  }
}

function absBigInt(n: bigint): bigint {
  return n < ZERO ? -n : n;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== ZERO) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === ZERO ? ONE : x;
}

export function makeRational(num: bigint, den: bigint = ONE): Rational {
  if (den === ZERO) {
    throw new DivisionByZeroError();
  }
  if (num === ZERO) {
    return { num: ZERO, den: ONE };
  }
  const sign = den < ZERO ? NEG_ONE : ONE;
  const normalizedNum = num * sign;
  const normalizedDen = den * sign;
  const divisor = gcd(normalizedNum, normalizedDen);
  return {
    num: normalizedNum / divisor,
    den: normalizedDen / divisor,
  };
}

export function addRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function subRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mulRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.num, a.den * b.den);
}

export function divRational(a: Rational, b: Rational): Rational {
  if (b.num === ZERO) {
    throw new DivisionByZeroError();
  }
  return makeRational(a.num * b.den, a.den * b.num);
}

export function powRational(base: Rational, exp: Rational): Rational {
  if (exp.den !== ONE) {
    throw new ExponentOverflowError();
  }
  const e = exp.num;
  if (e === ZERO) {
    return makeRational(ONE, ONE);
  }

  let effectiveBase = base;
  let absExp = e;
  if (e < ZERO) {
    if (base.num === ZERO) {
      throw new DivisionByZeroError();
    }
    effectiveBase = makeRational(base.den, base.num);
    absExp = -e;
  }

  const isUnitBase =
    (effectiveBase.num === ZERO ||
      effectiveBase.num === ONE ||
      effectiveBase.num === NEG_ONE) &&
    effectiveBase.den === ONE;

  if (!isUnitBase && absExp > MAX_EXPONENT) {
    throw new ExponentOverflowError();
  }

  return makeRational(
    effectiveBase.num ** absExp,
    effectiveBase.den ** absExp
  );
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  return a.num === b.num && a.den === b.den;
}
