/** Safe arithmetic evaluator (no eval) for the on-screen calculator pad. */

type Token = { t: "num"; v: number } | { t: "op"; v: string };

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  const re = /\s+|(\d+[.,]?\d*|[.,]\d+)|([+\-−*/×÷()])/y;
  let pos = 0;
  while (pos < expr.length) {
    re.lastIndex = pos;
    const m = re.exec(expr);
    if (!m) return null;
    pos = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ t: "num", v: Number(m[1].replace(",", ".")) });
    else if (m[2] !== undefined) {
      const o = m[2] === "−" ? "-" : m[2] === "×" ? "*" : m[2] === "÷" ? "/" : m[2];
      tokens.push({ t: "op", v: o });
    }
  }
  return tokens;
}

/** Evaluates + - * / × ÷ − ( ) with precedence and unary minus. null when invalid. */
export function evaluateExpression(expr: string): number | null {
  const tokens = tokenize(expr);
  if (!tokens || tokens.length === 0) return null;
  let i = 0;
  const fail = Symbol("fail");

  const peek = () => tokens[i];
  const isOp = (v: string) => {
    const k = peek();
    return k !== undefined && k.t === "op" && k.v === v;
  };

  function parseExpr(): number {
    let left = parseTerm();
    while (isOp("+") || isOp("-")) {
      const op = (tokens![i++] as { v: string }).v;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parseUnary();
    while (isOp("*") || isOp("/")) {
      const op = (tokens![i++] as { v: string }).v;
      const right = parseUnary();
      if (op === "/" && right === 0) throw fail;
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }
  function parseUnary(): number {
    if (isOp("-")) {
      i++;
      return -parseUnary();
    }
    if (isOp("+")) {
      i++;
      return parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary(): number {
    const k = peek();
    if (!k) throw fail;
    if (k.t === "num") {
      i++;
      return k.v;
    }
    if (k.v === "(") {
      i++;
      const v = parseExpr();
      if (!isOp(")")) throw fail;
      i++;
      return v;
    }
    throw fail;
  }

  try {
    const result = parseExpr();
    if (i !== tokens.length) return null;
    return Number.isFinite(result) ? result : null;
  } catch (e) {
    if (e === fail) return null;
    throw e;
  }
}

/**
 * Rounds half-up to `decimals`, strips trailing zeros, "," as separator.
 * null for negative or non-finite values.
 */
export function formatCalcResult(value: number, decimals: number): string | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const clean = Number(value.toPrecision(12)); // drop float artifacts (0.1*3)
  const factor = 10 ** decimals;
  const rounded = Math.round(clean * factor + 1e-9) / factor;
  let s = rounded.toFixed(decimals);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s.replace(".", ",");
}

/** evaluateExpression + formatCalcResult with 2 decimals. */
export function calcToText(expr: string): string | null {
  const v = evaluateExpression(expr);
  return v === null ? null : formatCalcResult(v, 2);
}
