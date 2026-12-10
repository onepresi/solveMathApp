/**
 * Turns GraphCurves into drawable segments and finds key points (intercepts
 * and intersections) numerically, so every number shown is computed, not guessed.
 */
import { compileExpr } from '@/lib/math-expr';
import type { GraphCurve, GraphViewport } from '@/types/graph';

export type Point = { x: number; y: number };

export type CompiledCurve =
  | { kind: 'function'; f: (x: number) => number; domainMin: number; domainMax: number }
  | { kind: 'vertical'; x: number }
  | { kind: 'parametric'; fx: (t: number) => number; fy: (t: number) => number; tMin: number; tMax: number };

export function compileCurve(c: GraphCurve): CompiledCurve | null {
  try {
    if (c.kind === 'function') {
      const f = compileExpr(c.expression, ['x']);
      return {
        kind: 'function',
        f: (x) => f({ x }),
        domainMin: c.domainMin ?? -Infinity,
        domainMax: c.domainMax ?? Infinity,
      };
    }
    if (c.kind === 'vertical') {
      const x = compileExpr(c.expression, [])({});
      return Number.isFinite(x) ? { kind: 'vertical', x } : null;
    }
    if (c.kind === 'parametric' && c.yExpression && c.tMin != null && c.tMax != null) {
      const fx = compileExpr(c.expression, ['t']);
      const fy = compileExpr(c.yExpression, ['t']);
      return { kind: 'parametric', fx: (t) => fx({ t }), fy: (t) => fy({ t }), tMin: c.tMin, tMax: c.tMax };
    }
  } catch {
    // Unparseable: the server filters these, but never crash the screen.
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const FUNCTION_SAMPLES = 800;
const PARAMETRIC_SAMPLES = 1000;

/** Continuous runs of points to draw, in data coordinates. Breaks at gaps and asymptotes. */
export function curveSegments(curve: CompiledCurve, vp: GraphViewport): Point[][] {
  const height = vp.yMax - vp.yMin;
  // Keep far-off values finite and near the plot so paths stay well-behaved.
  const clampY = (y: number) => Math.min(vp.yMax + height, Math.max(vp.yMin - height, y));

  if (curve.kind === 'vertical') {
    if (curve.x < vp.xMin || curve.x > vp.xMax) return [];
    return [
      [
        { x: curve.x, y: vp.yMin - height },
        { x: curve.x, y: vp.yMax + height },
      ],
    ];
  }

  const segments: Point[][] = [];
  let current: Point[] = [];
  const flush = () => {
    if (current.length > 1) segments.push(current);
    current = [];
  };

  if (curve.kind === 'function') {
    const lo = Math.max(vp.xMin, curve.domainMin);
    const hi = Math.min(vp.xMax, curve.domainMax);
    if (!(lo < hi)) return [];
    let prevY = NaN;
    for (let i = 0; i <= FUNCTION_SAMPLES; i++) {
      const x = lo + ((hi - lo) * i) / FUNCTION_SAMPLES;
      const y = curve.f(x);
      if (Number.isNaN(y)) {
        flush();
      } else {
        // Jumping from above the plot to below it (or back) means an asymptote, not a steep line.
        const crossesAsymptote =
          !Number.isNaN(prevY) && ((prevY > vp.yMax && y < vp.yMin) || (prevY < vp.yMin && y > vp.yMax));
        if (crossesAsymptote) flush();
        current.push({ x, y: clampY(y) });
      }
      prevY = y;
    }
    flush();
    return segments;
  }

  // Parametric
  const width = vp.xMax - vp.xMin;
  const maxJump = Math.max(width, height) * 0.5;
  let prev: Point | null = null;
  for (let i = 0; i <= PARAMETRIC_SAMPLES; i++) {
    const t = curve.tMin + ((curve.tMax - curve.tMin) * i) / PARAMETRIC_SAMPLES;
    const x = curve.fx(t);
    const y = curve.fy(t);
    if (Number.isNaN(x) || Number.isNaN(y)) {
      flush();
      prev = null;
      continue;
    }
    if (prev && Math.hypot(x - prev.x, y - prev.y) > maxJump) flush();
    const p = { x: Math.min(vp.xMax + width, Math.max(vp.xMin - width, x)), y: clampY(y) };
    current.push(p);
    prev = { x, y };
  }
  flush();
  return segments;
}

// ---------------------------------------------------------------------------
// Key points
// ---------------------------------------------------------------------------

export type KeyPoint = Point & {
  kind: 'x-intercept' | 'y-intercept' | 'intersection';
  /** Indexes into the curve list. */
  curves: number[];
};

const ROOT_SCAN_SAMPLES = 2000;
const MAX_KEY_POINTS = 16;

/** Roots of h on [lo, hi]: sign changes plus touching roots (like x² at 0). */
function findRoots(h: (x: number) => number, lo: number, hi: number, yScale: number): number[] {
  const roots: number[] = [];
  const step = (hi - lo) / ROOT_SCAN_SAMPLES;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= ROOT_SCAN_SAMPLES; i++) {
    xs.push(lo + step * i);
    ys.push(h(lo + step * i));
  }
  const accept = (x: number) => Math.abs(h(x)) < 1e-7 * Math.max(1, yScale);

  for (let i = 0; i < ROOT_SCAN_SAMPLES; i++) {
    const [a, b, ya, yb] = [xs[i], xs[i + 1], ys[i], ys[i + 1]];
    if (Number.isNaN(ya) || Number.isNaN(yb)) continue;
    if (ya === 0) {
      roots.push(a);
    } else if (ya * yb < 0) {
      // Bisection; rejects sign changes across asymptotes because |h| stays large.
      let [l, r, yl] = [a, b, ya];
      for (let k = 0; k < 80; k++) {
        const m = (l + r) / 2;
        const ym = h(m);
        if (Number.isNaN(ym)) break;
        if (yl * ym <= 0) r = m;
        else [l, yl] = [m, ym];
      }
      const root = (l + r) / 2;
      if (accept(root)) roots.push(root);
    } else if (i > 0 && !Number.isNaN(ys[i - 1])) {
      // Touching root: |h| has a local minimum near zero without changing sign.
      const [prev, here, next] = [Math.abs(ys[i - 1]), Math.abs(ya), Math.abs(yb)];
      if (here <= prev && here <= next && here < 1e-3 * Math.max(1, yScale)) {
        let [l, r] = [xs[i - 1], xs[i + 1]];
        for (let k = 0; k < 100; k++) {
          const m1 = l + (r - l) / 3;
          const m2 = r - (r - l) / 3;
          if (Math.abs(h(m1)) < Math.abs(h(m2))) r = m2;
          else l = m1;
        }
        const root = (l + r) / 2;
        if (accept(root)) roots.push(root);
      }
    }
  }
  return roots;
}

/** Intercepts of each function and intersections between curves, within the viewport. */
export function findKeyPoints(curves: (CompiledCurve | null)[], vp: GraphViewport): KeyPoint[] {
  const points: KeyPoint[] = [];
  const yScale = vp.yMax - vp.yMin;
  const inView = (p: Point) => p.x >= vp.xMin && p.x <= vp.xMax && p.y >= vp.yMin && p.y <= vp.yMax;
  const add = (p: KeyPoint) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !inView(p)) return;
    const tol = 1e-6 * Math.max(1, vp.xMax - vp.xMin);
    if (points.some((q) => Math.abs(q.x - p.x) < tol && Math.abs(q.y - p.y) < tol)) return;
    points.push(p);
  };

  curves.forEach((c, i) => {
    if (c?.kind === 'function') {
      if (c.domainMin <= 0 && c.domainMax >= 0) add({ kind: 'y-intercept', x: 0, y: c.f(0), curves: [i] });
      const lo = Math.max(vp.xMin, c.domainMin);
      const hi = Math.min(vp.xMax, c.domainMax);
      if (lo < hi) {
        for (const x of findRoots(c.f, lo, hi, yScale)) add({ kind: 'x-intercept', x, y: 0, curves: [i] });
      }
    } else if (c?.kind === 'vertical') {
      add({ kind: 'x-intercept', x: c.x, y: 0, curves: [i] });
    }
  });

  for (let i = 0; i < curves.length; i++) {
    for (let j = i + 1; j < curves.length; j++) {
      const a = curves[i];
      const b = curves[j];
      if (a?.kind === 'function' && b?.kind === 'function') {
        const lo = Math.max(vp.xMin, a.domainMin, b.domainMin);
        const hi = Math.min(vp.xMax, a.domainMax, b.domainMax);
        if (!(lo < hi)) continue;
        for (const x of findRoots((x) => a.f(x) - b.f(x), lo, hi, yScale)) {
          add({ kind: 'intersection', x, y: a.f(x), curves: [i, j] });
        }
      } else if (a?.kind === 'function' && b?.kind === 'vertical') {
        if (b.x >= a.domainMin && b.x <= a.domainMax) add({ kind: 'intersection', x: b.x, y: a.f(b.x), curves: [i, j] });
      } else if (a?.kind === 'vertical' && b?.kind === 'function') {
        if (a.x >= b.domainMin && a.x <= b.domainMax) add({ kind: 'intersection', x: a.x, y: b.f(a.x), curves: [i, j] });
      }
    }
  }

  return points.slice(0, MAX_KEY_POINTS);
}

// ---------------------------------------------------------------------------
// Axes, zoom, pan, formatting
// ---------------------------------------------------------------------------

/** Evenly spaced "nice" tick values (steps of 1, 2, or 5 × 10ⁿ) covering [min, max]. */
export function niceTicks(min: number, max: number, target = 8): number[] {
  const raw = (max - min) / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  // The candidate step closest to the raw step (by ratio).
  const step = [1, 2, 5, 10]
    .map((m) => m * mag)
    .reduce((best, s) => (Math.abs(Math.log(s / raw)) < Math.abs(Math.log(best / raw)) ? s : best));
  const ticks: number[] = [];
  const last = Math.floor(max / step + 1e-9);
  for (let k = Math.ceil(min / step - 1e-9); k <= last; k++) {
    // Multiply instead of accumulating so values stay clean (0.15, not 0.15000000000000002).
    ticks.push(k === 0 ? 0 : Number((k * step).toPrecision(12)));
  }
  return ticks;
}

/** Zooms around the viewport center (or `center`). factor < 1 zooms in. */
export function zoomViewport(vp: GraphViewport, factor: number, center?: Point): GraphViewport {
  const cx = center?.x ?? (vp.xMin + vp.xMax) / 2;
  const cy = center?.y ?? (vp.yMin + vp.yMax) / 2;
  const next = {
    xMin: cx - (cx - vp.xMin) * factor,
    xMax: cx + (vp.xMax - cx) * factor,
    yMin: cy - (cy - vp.yMin) * factor,
    yMax: cy + (vp.yMax - cy) * factor,
  };
  const span = Math.min(next.xMax - next.xMin, next.yMax - next.yMin);
  // Stop before floating point gets in the way, in either direction.
  return span < 1e-6 || span > 1e7 ? vp : next;
}

export function panViewport(vp: GraphViewport, dx: number, dy: number): GraphViewport {
  return { xMin: vp.xMin + dx, xMax: vp.xMax + dx, yMin: vp.yMin + dy, yMax: vp.yMax + dy };
}

/** Readable number: up to 3 decimals, Unicode minus, no "-0". */
export function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) return v.toExponential(2).replace('-', '−');
  const s = String(Math.round(v * 1000) / 1000);
  return s === '-0' ? '0' : s.replace('-', '−');
}
