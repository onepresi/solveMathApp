/**
 * SERVER ONLY. Imported exclusively by app/api/graph+api.ts.
 * Reads the graphable equations in a photo or typed problem and returns them as plottable
 * expressions. The app evaluates and draws them itself, so curves are exact.
 */
import { isValidExpr } from '@/lib/math-expr';
import { requestStructuredOutput } from '@/server/openai';
import { problemContent, type ProblemInput } from '@/server/problem-input';
import type { GraphCurve, GraphResult, GraphViewport } from '@/types/graph';

const REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_VIEWPORT: GraphViewport = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are an expert mathematician helping a student graph the math in a photo of their homework, or in a problem they typed. Typed problems often use calculator-style notation (x^2, sqrt(x), pi); interpret it as the math the student means. A graphing app will plot what you return, so precision matters.

1. READ the image (or typed text) and find every equation, function, or relation that can be drawn on 2D x–y axes. Transcribe carefully: exponents, fractions, roots, signs, and given constants.

2. CONVERT each one into a curve:
   - y = f(x), f(x) = …, or a named function → kind "function", expression = f(x) in terms of x.
   - x = c (a vertical line) → kind "vertical", expression = c.
   - Circles, ellipses, hyperbolas, x = g(y), and any other implicit relation → kind "parametric" with expression = x(t), yExpression = y(t), and a t range covering the whole curve (e.g. 0 to 2*pi for a circle). Hyperbolas and other multi-branch relations may be split into one curve per branch, each with the same label.
   - Polar r = f(θ) → kind "parametric" with x = f(t)*cos(t), y = f(t)*sin(t) and a suitable t range.
   - Piecewise functions → one "function" curve per piece, using domainMin/domainMax for the piece's interval and the same label for every piece.
   - A restricted domain (e.g. x ≥ 0) → domainMin/domainMax on that curve.
   - An equation in one variable (e.g. x² − 5x + 6 = 0) → graph y = (left side) − (right side) and label it as such, so its solutions are the x-intercepts.
   - A system of equations → one curve per equation, so the intersections are visible.
   - Inequalities → graph the boundary curve and explain in "message" which side is shaded.
   - Unspecified constants (a, k, …) → substitute values the problem gives; if none are given, pick simple values, and state them in "message".
   Set fields that do not apply to null: yExpression, tMin, and tMax are only for parametric curves; domainMin and domainMax only for function curves.

3. Expression syntax (strict, the app's parser accepts only this):
   - ASCII only. Variable x for functions, t for parametric curves. Constants: pi, e.
   - Operators + - * / ^ and parentheses. Always write * for multiplication: 3*x, 2*(x+1), x*sin(x).
   - Functions (always with parentheses): sin cos tan sec csc cot asin acos atan sinh cosh tanh sqrt cbrt abs exp ln log10 log2 floor ceil, and nthroot(x, n).
   - ln is the natural log. Write log base 10 as log10(x) and log base b as ln(x)/ln(b).
   - Examples: x^2 - 4*x + 3 · sqrt(9 - x^2) · 2*sin(3*x) + 1 · (x+1)/(x-2) · e^(-x^2/2)

4. "label": the curve as the student would write it, in plain Unicode (x², √, π, ≤, −), never LaTeX. e.g. "y = x² − 4x + 3", "x² + y² = 9".

5. "viewport": choose x and y ranges that show every important feature at a readable scale: intercepts, vertices, turning points, intersections, asymptote behaviour, and at least one or two full periods of periodic functions. Leave a little margin. When shape matters (circles, perpendicular lines), keep the x and y ranges about the same length, because the graph is square.

6. "insights": 2–5 short plain-language observations a student should notice, e.g. "Vertex at (2, −1)", "Vertical asymptote at x = 2", "Period 2π/3". Check every number.

7. "title": a short heading, e.g. "Graph of y = x² − 4x + 3" or "System of two lines".

If the image or text contains no math, or nothing that can be graphed in 2D (e.g. a pure arithmetic sum), set status "nothing_to_graph", return no curves, and say briefly in "message" what can be graphed. If a photo is too blurry, dark, or cropped to read, or typed text is too garbled to interpret, set status "unreadable" and explain how to retake or retype it. Otherwise set status "graphed" and use "message" only for assumptions or notes (null if none).`;

// ---------------------------------------------------------------------------
// Structured output schema (strict mode: every property required, no extras)
// ---------------------------------------------------------------------------

const nullableNumber = { type: ['number', 'null'] } as const;

const GRAPH_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'message', 'title', 'curves', 'viewport', 'insights'],
  properties: {
    status: { type: 'string', enum: ['graphed', 'nothing_to_graph', 'unreadable'] },
    message: { type: ['string', 'null'] },
    title: { type: 'string' },
    curves: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'kind', 'expression', 'yExpression', 'tMin', 'tMax', 'domainMin', 'domainMax'],
        properties: {
          label: { type: 'string' },
          kind: { type: 'string', enum: ['function', 'vertical', 'parametric'] },
          expression: { type: 'string' },
          yExpression: { type: ['string', 'null'] },
          tMin: nullableNumber,
          tMax: nullableNumber,
          domainMin: nullableNumber,
          domainMax: nullableNumber,
        },
      },
    },
    viewport: {
      type: 'object',
      additionalProperties: false,
      required: ['xMin', 'xMax', 'yMin', 'yMax'],
      properties: {
        xMin: { type: 'number' },
        xMax: { type: 'number' },
        yMin: { type: 'number' },
        yMax: { type: 'number' },
      },
    },
    insights: { type: 'array', items: { type: 'string' } },
  },
} as const;

// ---------------------------------------------------------------------------
// OpenAI call + validation
// ---------------------------------------------------------------------------

export async function readGraph(input: ProblemInput): Promise<GraphResult> {
  const raw = await requestStructuredOutput<GraphResult>({
    service: 'grapher',
    instructions: SYSTEM_PROMPT,
    input: [
      {
        role: 'user',
        content: problemContent(input, {
          photo: 'Graph the equations and functions in this homework photo.',
          text: 'Graph the equations and functions in the problem the student typed below.',
        }),
      },
    ],
    schemaName: 'math_graph',
    schema: GRAPH_SCHEMA,
    timeoutMs: REQUEST_TIMEOUT_MS,
    messages: {
      failed: 'The grapher could not process this problem. Please try again.',
      incomplete: 'There was too much to graph at once. Try fewer equations.',
      refusal: "This can't be graphed. Try an equation or function.",
    },
  });

  if (raw.status !== 'graphed') return { ...raw, curves: [], viewport: sanitizeViewport(raw.viewport) };

  const curves = raw.curves.filter(isPlottable);
  if (curves.length < raw.curves.length) {
    console.warn('[grapher] dropped unplottable curves', JSON.stringify(raw.curves.filter((c) => !isPlottable(c))));
  }
  if (curves.length === 0) {
    return {
      ...raw,
      status: 'nothing_to_graph',
      curves: [],
      message: raw.message ?? "These equations couldn't be turned into a graph. Try a clearer photo or retype them.",
      viewport: sanitizeViewport(raw.viewport),
    };
  }
  return { ...raw, curves, viewport: sanitizeViewport(raw.viewport) };
}

/** Keeps only curves the app's parser can evaluate. */
function isPlottable(c: GraphCurve): boolean {
  switch (c.kind) {
    case 'function':
      return isValidExpr(c.expression, ['x']);
    case 'vertical':
      return isValidExpr(c.expression, []);
    case 'parametric':
      return (
        isValidExpr(c.expression, ['t']) &&
        !!c.yExpression &&
        isValidExpr(c.yExpression, ['t']) &&
        Number.isFinite(c.tMin) &&
        Number.isFinite(c.tMax) &&
        (c.tMin as number) < (c.tMax as number)
      );
    default:
      return false;
  }
}

function sanitizeViewport(v: GraphViewport | undefined): GraphViewport {
  if (!v) return DEFAULT_VIEWPORT;
  const ok = [v.xMin, v.xMax, v.yMin, v.yMax].every(Number.isFinite) && v.xMin < v.xMax && v.yMin < v.yMax;
  return ok ? v : DEFAULT_VIEWPORT;
}
