/** Complementary error function (Numerical Recipes, fractional error below 1.2e-7 everywhere),
 *  accurate in the far tails, which matters for "top 0.05%" results. */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** Share of a standard normal above z. */
export const upper = (z: number) => 0.5 * erfc(z / Math.SQRT2);
/** Share of a standard normal below z. */
export const lower = (z: number) => 0.5 * erfc(-z / Math.SQRT2);

/** Inverse of the standard normal CDF (Acklam's algorithm, relative error about 1e-9). */
export function probit(p: number): number {
  if (!(p > 0)) return -Infinity;
  if (!(p < 1)) return Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** One part of a population model: a normal, a log-normal (given by its median and log-SD) or a point mass. */
export type Part =
  | { kind: 'normal'; w: number; mean: number; sd: number }
  | { kind: 'lognormal'; w: number; median: number; sigma: number }
  | { kind: 'point'; w: number; at: number };

export type Dist = Part[];

export const normal = (mean: number, sd: number, w = 1): Part => ({ kind: 'normal', w, mean, sd });
export const lognormal = (median: number, sigma: number, w = 1): Part => ({ kind: 'lognormal', w, median, sigma });
export const point = (at: number, w: number): Part => ({ kind: 'point', w, at });

/** Share of the population strictly above x. */
export function above(d: Dist, x: number): number {
  let p = 0;
  for (const c of d) {
    if (c.kind === 'point') p += c.at > x ? c.w : 0;
    else if (c.kind === 'normal') p += c.w * upper((x - c.mean) / c.sd);
    else p += c.w * (x <= 0 ? 1 : upper((Math.log(x) - Math.log(c.median)) / c.sigma));
  }
  return p;
}

/** Share of the population strictly below x. */
export function below(d: Dist, x: number): number {
  let p = 0;
  for (const c of d) {
    if (c.kind === 'point') p += c.at < x ? c.w : 0;
    else if (c.kind === 'normal') p += c.w * lower((x - c.mean) / c.sd);
    else p += c.w * (x <= 0 ? 0 : lower((Math.log(x) - Math.log(c.median)) / c.sigma));
  }
  return p;
}

/** Share of the population exactly at x (only point masses have any). */
export function at(d: Dist, x: number): number {
  return d.reduce((acc, c) => acc + (c.kind === 'point' && c.at === x ? c.w : 0), 0);
}

/** Where a result stands: `top` is the share of people doing at least as well (what the page shows),
 *  `mid` is the mid-rank share (ties split in half), used for the score. Both are fractions 0..1. */
export interface Standing {
  top: number;
  mid: number;
}

export function standing(d: Dist, x: number, better: 'higher' | 'lower'): Standing {
  const tie = at(d, x);
  const beyond = better === 'higher' ? above(d, x) : below(d, x);
  return { top: beyond + tie, mid: beyond + tie / 2 };
}

/** For whole-number results (reps, books): a log-normal stands in for counts, so "at least r"
 *  is read at r - 0.5 and the mid-rank at r. Point masses (people who can do none) are exact. */
export function countStanding(d: Dist, r: number): Standing {
  const tie = at(d, r);
  const cont = d.filter((c) => c.kind !== 'point');
  const pts = d.filter((c) => c.kind === 'point');
  return {
    top: above(cont, r - 0.5) + above(pts, r) + tie,
    mid: above(cont, r) + above(pts, r) + tie / 2,
  };
}

/** Mixes standings of several groups (age bands) by their population weights. */
export function mixStandings(parts: Array<{ w: number; s: Standing }>): Standing {
  const total = parts.reduce((a, p) => a + p.w, 0) || 1;
  return {
    top: parts.reduce((a, p) => a + p.w * p.s.top, 0) / total,
    mid: parts.reduce((a, p) => a + p.w * p.s.mid, 0) / total,
  };
}

/** Score on a 0-100 scale where the median person scores 50 and every 12.5 points is one standard deviation. */
export function scoreFromShare(mid: number): number {
  const z = probit(1 - Math.min(Math.max(mid, 1e-7), 1 - 1e-7));
  return Math.min(100, Math.max(0, 50 + 12.5 * z));
}

/** "Top 3%", "Top 0.4%", "Top 0.05%". Never claims more precision than the models have. */
export function formatTop(top: number): string {
  if (!Number.isFinite(top)) return '';
  const pct = top * 100;
  if (pct < 0.01) return 'Top 0.01%';
  // Cut-offs sit where rounding would otherwise print "0.10" or "1.0".
  if (pct < 0.095) return `Top ${pct.toFixed(2)}%`;
  if (pct < 0.95) return `Top ${pct.toFixed(1)}%`;
  return `Top ${Math.min(100, Math.max(1, Math.round(pct)))}%`;
}
