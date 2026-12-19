import type { LiftKey, Lifts, Sex } from './types';
import { clamp, interp } from './util';

export const LIFTS: Array<{ key: LiftKey; label: string; unit: string; placeholder: string }> = [
  { key: 'bench', label: 'Bench press', unit: 'kg', placeholder: '80' },
  { key: 'squat', label: 'Back squat', unit: 'kg', placeholder: '110' },
  { key: 'deadlift', label: 'Deadlift', unit: 'kg', placeholder: '140' },
  { key: 'ohp', label: 'Overhead press', unit: 'kg', placeholder: '50' },
  { key: 'pullups', label: 'Strict pull-ups', unit: 'reps', placeholder: '8' },
];

export const TIER_NAMES = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const;
const TIER_SCORES = [8, 22, 40, 60, 80];

/** Common gym standards as body-weight multiples (pull-ups in reps): beginner → elite. Approximate. */
export const STANDARDS: Record<Sex, Record<LiftKey, number[]>> = {
  male: {
    bench: [0.5, 0.75, 1.0, 1.5, 2.0],
    squat: [0.75, 1.25, 1.5, 2.25, 2.75],
    deadlift: [1.0, 1.5, 2.0, 2.5, 3.0],
    ohp: [0.35, 0.55, 0.75, 1.0, 1.3],
    pullups: [1, 4, 9, 16, 24],
  },
  female: {
    bench: [0.25, 0.5, 0.75, 1.0, 1.5],
    squat: [0.5, 0.75, 1.25, 1.5, 2.0],
    deadlift: [0.5, 1.0, 1.25, 1.75, 2.5],
    ohp: [0.2, 0.35, 0.5, 0.75, 1.0],
    pullups: [0.5, 2, 5, 10, 16],
  },
};

/** Body weight at which the multiples above apply exactly. */
const REF_BW: Record<Sex, number> = { male: 80, female: 62 };

/** Strength peaks around 23-40, then declines (shape similar to masters lifting age coefficients). */
export function ageFactorStrength(age: number): number {
  if (age < 23) {
    const d = 23 - age;
    return clamp(1 - 0.02 * d - 0.001 * d * d, 0.55, 1);
  }
  if (age <= 40) return 1;
  const d = age - 40;
  return clamp(1 - 0.01 * d - 0.0001 * d * d, 0.3, 1);
}

/** Lift relative to body weight with an allometric (^2/3) correction, so heavy lifters
 *  are not punished and light lifters not flattered. Equals kg / bodyweight at the reference weight. */
export function effectiveRatio(kg: number, bw: number, sex: Sex): number {
  return kg / Math.pow(bw, 2 / 3) / Math.cbrt(REF_BW[sex]);
}

export interface LiftResult {
  key: LiftKey;
  score: number;
  tier: string;
  /** Body-weight multiple (or reps for pull-ups). */
  ratio: number;
}

export function scoreLift(key: LiftKey, value: number, bw: number, sex: Sex, age: number): LiftResult | null {
  if (!(value >= 0) || !(bw > 0)) return null;
  if (key !== 'pullups' && value === 0) return null;
  const std = STANDARDS[sex][key];
  const f = ageFactorStrength(age);
  const ratio = key === 'pullups' ? value / f : effectiveRatio(value, bw, sex) / f;
  const anchors: Array<[number, number]> = [[0, 0], ...std.map((s, i) => [s, TIER_SCORES[i]] as [number, number]), [std[4] * 1.3, 100]];
  const score = clamp(interp(ratio, anchors), 0, 100);
  let tier = 'Untrained';
  std.forEach((s, i) => {
    if (ratio >= s) tier = TIER_NAMES[i];
  });
  return { key, score, tier, ratio: key === 'pullups' ? value : value / bw };
}

export function scoreLifts(lifts: Lifts, bw: number, sex: Sex, age: number): LiftResult[] {
  return LIFTS.map(({ key }) => (lifts[key] != null ? scoreLift(key, lifts[key] as number, bw, sex, age) : null)).filter(
    (r): r is LiftResult => r != null,
  );
}

/** DOTS score (used by many powerlifting federations) for a squat + bench + deadlift total. */
export function dots(totalKg: number, bw: number, sex: Sex): number {
  const c =
    sex === 'male'
      ? [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093]
      : [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706];
  const w = clamp(bw, 40, sex === 'male' ? 210 : 150);
  const denom = c[0] + c[1] * w + c[2] * w ** 2 + c[3] * w ** 3 + c[4] * w ** 4;
  return (totalKg * 500) / denom;
}
