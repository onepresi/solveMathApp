/**
 * Small, safe math expression compiler for graphing. No eval: expressions are
 * parsed into closures over a fixed set of operators, functions, and constants.
 * Pure TypeScript with no runtime imports, so the server uses it to validate
 * what the AI returns before sending it to the app.
 *
 * Grammar (ASCII; a few Unicode symbols are normalized first):
 *   expr    := term (("+" | "-") term)*
 *   term    := unary (("*" | "/") unary | <implicit multiplication> unary)*
 *   unary   := ("-" | "+") unary | power
 *   power   := primary ("^" unary)?          right-associative, so -x^2 = -(x^2)
 *   primary := number | constant | variable | func "(" expr ("," expr)* ")" | "(" expr ")"
 */

export type CompiledExpr = (vars: Record<string, number>) => number;

export class ExprError extends Error {}

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sec: (x) => 1 / Math.cos(x),
  csc: (x) => 1 / Math.sin(x),
  cot: (x) => 1 / Math.tan(x),
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  asinh: Math.asinh,
  acosh: Math.acosh,
  atanh: Math.atanh,
  sqrt: Math.sqrt,
  // Real cube root, defined for negative x too.
  cbrt: Math.cbrt,
  abs: Math.abs,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  min: Math.min,
  max: Math.max,
  // nthroot(x, n): real n-th root, so nthroot(-8, 3) = -2.
  nthroot: (x, n) => (x < 0 && Math.abs(n % 2) === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n)),
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

const SUPERSCRIPTS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-',
};

function normalize(src: string) {
  return src
    .replace(/[−–—]/g, '-')
    .replace(/[×·∙]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/θ/g, 't')
    .replace(/\*\*/g, '^')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => `^(${[...m].map((c) => SUPERSCRIPTS[c]).join('')})`);
}

type Token = { type: 'num'; value: number } | { type: 'id'; value: string } | { type: 'op'; value: string };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) throw new ExprError(`Bad number at "${src.slice(i, i + 6)}"`);
      tokens.push({ type: 'num', value: Number(m[0]) });
      i += m[0].length;
    } else if (/[a-zA-Z_]/.test(c)) {
      const m = /^[a-zA-Z_][a-zA-Z_0-9]*/.exec(src.slice(i))!;
      tokens.push({ type: 'id', value: m[0].toLowerCase() });
      i += m[0].length;
    } else if ('+-*/^(),'.includes(c)) {
      tokens.push({ type: 'op', value: c });
      i++;
    } else {
      throw new ExprError(`Unexpected "${c}"`);
    }
  }
  return tokens;
}

/**
 * Compiles `source` into a function of the given variables (e.g. ["x"]).
 * Throws ExprError if the expression uses anything outside the grammar.
 */
export function compileExpr(source: string, variables: readonly string[]): CompiledExpr {
  const tokens = tokenize(normalize(source));
  const vars = new Set(variables);
  let pos = 0;

  const peek = () => tokens[pos];
  const isOp = (v: string) => peek()?.type === 'op' && peek()!.value === v;
  const expectOp = (v: string) => {
    if (!isOp(v)) throw new ExprError(`Expected "${v}"`);
    pos++;
  };

  function parseExpr(): CompiledExpr {
    let left = parseTerm();
    while (isOp('+') || isOp('-')) {
      const op = tokens[pos++].value;
      const l = left;
      const r = parseTerm();
      left = op === '+' ? (v) => l(v) + r(v) : (v) => l(v) - r(v);
    }
    return left;
  }

  function startsPrimary() {
    const t = peek();
    return !!t && (t.type === 'num' || t.type === 'id' || (t.type === 'op' && t.value === '('));
  }

  function parseTerm(): CompiledExpr {
    let left = parseUnary();
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = tokens[pos++].value;
        const l = left;
        const r = parseUnary();
        left = op === '*' ? (v) => l(v) * r(v) : (v) => l(v) / r(v);
      } else if (startsPrimary()) {
        // Implicit multiplication: 2x, 3(x+1), x sin(x)
        const l = left;
        const r = parsePower();
        left = (v) => l(v) * r(v);
      } else {
        return left;
      }
    }
  }

  function parseUnary(): CompiledExpr {
    if (isOp('-')) {
      pos++;
      const inner = parseUnary();
      return (v) => -inner(v);
    }
    if (isOp('+')) {
      pos++;
      return parseUnary();
    }
    return parsePower();
  }

  function parsePower(): CompiledExpr {
    const base = parsePrimary();
    if (!isOp('^')) return base;
    pos++;
    const exponent = parseUnary();
    return (v) => realPow(base(v), exponent(v));
  }

  function parsePrimary(): CompiledExpr {
    const t = peek();
    if (!t) throw new ExprError('Unexpected end of expression');

    if (t.type === 'num') {
      pos++;
      const value = t.value;
      return () => value;
    }

    if (t.type === 'op' && t.value === '(') {
      pos++;
      const inner = parseExpr();
      expectOp(')');
      return inner;
    }

    if (t.type === 'id') {
      pos++;
      const name = t.value;
      const fn = FUNCTIONS[name];
      if (fn && isOp('(')) {
        pos++;
        const args = [parseExpr()];
        while (isOp(',')) {
          pos++;
          args.push(parseExpr());
        }
        expectOp(')');
        return (v) => fn(...args.map((a) => a(v)));
      }
      if (fn) {
        // Allow "sin x" style with a single primary argument.
        const arg = parsePower();
        return (v) => fn(arg(v));
      }
      if (vars.has(name)) return (v) => v[name];
      if (name in CONSTANTS) {
        const value = CONSTANTS[name];
        return () => value;
      }
      throw new ExprError(`Unknown name "${name}"`);
    }

    throw new ExprError(`Unexpected "${t.value}"`);
  }

  const compiled = parseExpr();
  if (pos < tokens.length) throw new ExprError(`Unexpected "${String(tokens[pos].value)}"`);
  return (v) => {
    const y = compiled(v);
    return Number.isFinite(y) ? y : NaN;
  };
}

/** x^y that keeps odd roots of negatives real, e.g. (-8)^(1/3) = -2. */
function realPow(x: number, y: number) {
  if (x >= 0 || Number.isInteger(y)) return Math.pow(x, y);
  // Recognize exponents p/q with small odd q (1/3, 2/3, 5/3, ...).
  for (let q = 3; q <= 15; q += 2) {
    const p = Math.round(y * q);
    if (Math.abs(p / q - y) < 1e-9) {
      const root = -Math.pow(-x, 1 / q);
      return Math.pow(root, p);
    }
  }
  return NaN;
}

/** True if `source` compiles with these variables. */
export function isValidExpr(source: string, variables: readonly string[]) {
  try {
    compileExpr(source, variables);
    return true;
  } catch {
    return false;
  }
}
