/**
 * Shapes shared between the client and the /api/graph route.
 * Keep this file free of secrets and server-only imports.
 */
import type { ProblemRequestBody } from '@/types/solution';

/**
 * One thing to draw. Expressions use the grammar in lib/math-expr.ts.
 * - `function`:   y = expression(x), optionally only for domainMin ≤ x ≤ domainMax.
 * - `vertical`:   x = expression (a constant).
 * - `parametric`: x = expression(t), y = yExpression(t) for tMin ≤ t ≤ tMax.
 *   Circles, ellipses, implicit relations, and polar curves come through as parametric.
 */
export type GraphCurve = {
  /** How the student wrote it, in Unicode, e.g. "y = x² − 4". */
  label: string;
  kind: 'function' | 'vertical' | 'parametric';
  expression: string;
  yExpression: string | null;
  tMin: number | null;
  tMax: number | null;
  domainMin: number | null;
  domainMax: number | null;
};

export type GraphViewport = { xMin: number; xMax: number; yMin: number; yMax: number };

export type GraphResult = {
  status: 'graphed' | 'nothing_to_graph' | 'unreadable';
  /** Short note for the student: assumptions made, or why nothing was graphed. */
  message: string | null;
  title: string;
  curves: GraphCurve[];
  viewport: GraphViewport;
  /** Plain-language features worth noticing: vertex, asymptotes, domain, period… */
  insights: string[];
};

export type GraphRequestBody = ProblemRequestBody;

export type GraphErrorBody = { error: string };
