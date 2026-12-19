import type { Profile, Sex } from './types';
import { clamp, interp } from './util';

export type BodyFatSource = 'known' | 'tape' | 'bmi';

export interface BodyMetrics {
  bmi: number;
  bodyFat: number;
  bodyFatSource: BodyFatSource;
  leanKg: number;
  /** Fat-free mass index, normalised to 1.80 m (Kouri et al., 1995). */
  ffmi: number;
  /** Relative muscularity for the 3D figure, roughly -0.7 (slight) to 1.4 (very muscular). */
  muscle: number;
  /** Relative body fat for the 3D figure, roughly -0.45 (very lean) to 1.3. */
  fat: number;
}

/** US Navy tape method, metric version. Women also need the hip measurement. */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm?: number): number | null {
  if (sex === 'male') {
    const d = waistCm - neckCm;
    if (!(d > 0) || !(heightCm > 0)) return null;
    return 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(heightCm)) - 450;
  }
  if (!hipCm) return null;
  const d = waistCm + hipCm - neckCm;
  if (!(d > 0) || !(heightCm > 0)) return null;
  return 495 / (1.29579 - 0.35004 * Math.log10(d) + 0.221 * Math.log10(heightCm)) - 450;
}

/** Deurenberg et al. (1991): body fat from BMI, age and sex. Rough, and wrong for muscular people. */
export function deurenbergBodyFat(bmi: number, age: number, sex: Sex): number {
  return 1.2 * bmi + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4;
}

export function bodyMetrics(p: Profile): BodyMetrics {
  const h = p.heightCm / 100;
  const bmi = p.weightKg / (h * h);
  let bf: number | null = null;
  let source: BodyFatSource = 'bmi';
  if (p.bodyFatMode === 'known' && p.bodyFatPct && p.bodyFatPct > 0) {
    bf = p.bodyFatPct;
    source = 'known';
  } else if (p.bodyFatMode === 'tape' && p.waistCm && p.neckCm) {
    bf = navyBodyFat(p.sex, p.heightCm, p.waistCm, p.neckCm, p.hipCm);
    if (bf != null && Number.isFinite(bf)) source = 'tape';
    else bf = null;
  }
  if (bf == null) bf = deurenbergBodyFat(bmi, p.age, p.sex);
  bf = clamp(bf, 3, 60);
  const leanKg = p.weightKg * (1 - bf / 100);
  const ffmi = leanKg / (h * h) + 6.1 * (1.8 - h);
  const male = p.sex === 'male';
  const rawMuscle = clamp((ffmi - (male ? 19 : 15.8)) / (male ? 6 : 5), -0.7, 1.4);
  // A BMI-based estimate can't tell muscle from fat, so the figure only shows extra muscle once body fat is measured.
  const muscle = source === 'bmi' ? Math.min(rawMuscle, 0.25) : rawMuscle;
  const fat = clamp((bf - (male ? 15 : 24)) / 25, -0.45, 1.3);
  return { bmi, bodyFat: bf, bodyFatSource: source, leanKg, ffmi, muscle, fat };
}

const MUSCLE_BANDS: Record<Sex, Array<[number, string]>> = {
  male: [
    [17, 'Below average'],
    [20, 'Average'],
    [22, 'Athletic'],
    [24, 'Very muscular'],
    [25.5, 'Exceptional'],
  ],
  female: [
    [14.5, 'Below average'],
    [17, 'Average'],
    [18.5, 'Athletic'],
    [20, 'Very muscular'],
    [21.5, 'Exceptional'],
  ],
};

export function muscleBand(ffmi: number, sex: Sex): string {
  for (const [limit, label] of MUSCLE_BANDS[sex]) if (ffmi < limit) return label;
  return 'Beyond the usual natural range';
}

const MUSCLE_ANCHORS: Array<[number, number]> = [
  [15, 2],
  [16, 5],
  [18, 18],
  [19.5, 28],
  [21, 42],
  [22.5, 58],
  [24, 75],
  [25.5, 90],
  [27, 100],
];

const LEAN_ANCHORS: Record<Sex, Array<[number, number]>> = {
  male: [[3, 30], [6, 85], [8, 100], [15, 100], [20, 80], [25, 55], [30, 35], [35, 20], [45, 0]],
  female: [[10, 30], [13, 85], [15, 100], [23, 100], [28, 80], [33, 55], [38, 35], [42, 20], [50, 0]],
};

/** Without a measured body fat, the muscle part of Build stops at this score. */
export const ESTIMATED_BUILD_CAP = 35;

/** Build: muscularity (normalised FFMI), scaled down by up to 65% as body fat leaves an athletic range.
 *  With body fat estimated from BMI, muscle is capped: BMI alone can't tell muscle from fat. */
export function buildScore(m: BodyMetrics, sex: Sex): number {
  const shift = sex === 'male' ? 0 : 3.2;
  const raw = interp(m.ffmi + shift, MUSCLE_ANCHORS);
  const muscle = m.bodyFatSource === 'bmi' ? Math.min(raw, ESTIMATED_BUILD_CAP) : raw;
  const lean = interp(m.bodyFat, LEAN_ANCHORS[sex]);
  return clamp(muscle * (0.35 + 0.65 * (lean / 100)), 0, 100);
}
