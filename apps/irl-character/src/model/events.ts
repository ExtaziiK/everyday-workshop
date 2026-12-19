import type { Sex } from './types';
import { clamp, interp } from './util';

export type EventKind = 'time' | 'ftp' | 'grade' | 'handicap' | 'rating';
export type SportAttr = 'end' | 'spd' | 'skl';

export interface SportEvent {
  key: string;
  sport: string;
  label: string;
  kind: EventKind;
  attr: SportAttr;
  /** World-record-level reference: seconds for timed events, W/kg for FTP. */
  ref?: Record<Sex, number>;
  placeholder?: string;
  grades?: string[];
  /** For graded/numeric sports: [value, score] anchors, men's scale. */
  anchors?: Array<[number, number]>;
  /** How far women's results are shifted on the men's scale (grades or rating points). */
  femaleShift?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

const V_GRADES = Array.from({ length: 18 }, (_, i) => `V${i}`);
const FRENCH_GRADES = [
  '5a', '5b', '5c', '6a', '6a+', '6b', '6b+', '6c', '6c+', '7a', '7a+', '7b', '7b+',
  '7c', '7c+', '8a', '8a+', '8b', '8b+', '8c', '8c+', '9a', '9a+', '9b', '9b+', '9c',
];

/** Reference times are about world-record level, rounded; they anchor 100% on the age-grade scale. */
export const EVENTS: SportEvent[] = [
  { key: 'run100', sport: 'Running', label: '100 m sprint', kind: 'time', attr: 'spd', ref: { male: 9.58, female: 10.49 }, placeholder: '12.8' },
  { key: 'run400', sport: 'Running', label: '400 m', kind: 'time', attr: 'spd', ref: { male: 43.03, female: 47.6 }, placeholder: '58.5' },
  { key: 'runMile', sport: 'Running', label: '1 mile', kind: 'time', attr: 'end', ref: { male: 223.13, female: 247.64 }, placeholder: '6:30' },
  { key: 'run5k', sport: 'Running', label: '5 km', kind: 'time', attr: 'end', ref: { male: 769, female: 834 }, placeholder: '24:30' },
  { key: 'run10k', sport: 'Running', label: '10 km', kind: 'time', attr: 'end', ref: { male: 1584, female: 1726 }, placeholder: '52:00' },
  { key: 'runHalf', sport: 'Running', label: 'Half marathon', kind: 'time', attr: 'end', ref: { male: 3402, female: 3772 }, placeholder: '1:55:00' },
  { key: 'runMarathon', sport: 'Running', label: 'Marathon', kind: 'time', attr: 'end', ref: { male: 7235, female: 7796 }, placeholder: '3:59:00' },
  { key: 'swim50', sport: 'Swimming', label: '50 m freestyle', kind: 'time', attr: 'spd', ref: { male: 20.91, female: 23.61 }, placeholder: '34.0' },
  { key: 'swim100', sport: 'Swimming', label: '100 m freestyle', kind: 'time', attr: 'spd', ref: { male: 46.4, female: 51.71 }, placeholder: '1:15' },
  { key: 'swim400', sport: 'Swimming', label: '400 m freestyle', kind: 'time', attr: 'end', ref: { male: 220.07, female: 235 }, placeholder: '6:40' },
  { key: 'swim1500', sport: 'Swimming', label: '1500 m freestyle', kind: 'time', attr: 'end', ref: { male: 870.67, female: 920.48 }, placeholder: '28:00' },
  { key: 'row2k', sport: 'Rowing', label: '2000 m indoor row', kind: 'time', attr: 'end', ref: { male: 335.8, female: 367 }, placeholder: '7:40' },
  { key: 'ftp', sport: 'Cycling', label: 'FTP (functional threshold power)', kind: 'ftp', attr: 'end', ref: { male: 6.4, female: 5.7 }, placeholder: '240', min: 50, max: 600, step: 1, unit: 'W' },
  {
    key: 'boulder', sport: 'Climbing', label: 'Bouldering, hardest grade', kind: 'grade', attr: 'skl', grades: V_GRADES,
    anchors: [[0, 5], [2, 14], [4, 26], [6, 40], [8, 55], [10, 68], [12, 80], [14, 90], [16, 98], [17, 100]], femaleShift: 1,
  },
  {
    key: 'sport', sport: 'Climbing', label: 'Sport climbing, hardest grade', kind: 'grade', attr: 'skl', grades: FRENCH_GRADES,
    anchors: [[0, 3], [3, 12], [7, 24], [9, 33], [13, 47], [15, 58], [19, 74], [21, 85], [23, 94], [25, 100]], femaleShift: 2,
  },
  {
    key: 'golf', sport: 'Golf', label: 'Handicap index', kind: 'handicap', attr: 'skl', placeholder: '18.4', min: -10, max: 54, step: 0.1,
    anchors: [[-9, 100], [-6, 92], [-3, 82], [0, 70], [5, 55], [10, 42], [14, 34], [20, 25], [28, 15], [36, 8], [54, 0]],
  },
  {
    key: 'tennis', sport: 'Tennis', label: 'UTR rating', kind: 'rating', attr: 'skl', placeholder: '6.5', min: 1, max: 16.5, step: 0.01,
    anchors: [[1, 2], [3, 8], [5, 18], [7, 30], [9, 42], [11, 55], [13, 70], [14.5, 82], [16, 95], [16.5, 100]], femaleShift: 3,
  },
];

export const EVENT_BY_KEY: Record<string, SportEvent> = Object.fromEntries(EVENTS.map((e) => [e.key, e]));

/** Approximate age adjustment for speed and endurance, modelled on the shape of
 *  World Masters Athletics age factors (peak 20-30, gradual then faster decline). */
export function ageFactorEndurance(age: number): number {
  if (age < 20) {
    const d = 20 - age;
    return clamp(1 - 0.012 * d - 0.001 * d * d, 0.6, 1);
  }
  if (age <= 30) return 1;
  const d = age - 30;
  return clamp(1 - 0.004 * d - 0.00006 * d * d, 0.35, 1);
}

/** Age-graded performance as a fraction of world-record level (1 = world record for your age). */
export function ageGrade(e: SportEvent, value: number, sex: Sex, age: number, weightKg: number): number | null {
  if (!e.ref || !(value > 0)) return null;
  const f = ageFactorEndurance(age);
  if (e.kind === 'time') return e.ref[sex] / (value * f);
  if (e.kind === 'ftp') {
    if (!(weightKg > 0)) return null;
    return value / weightKg / e.ref[sex] / f;
  }
  return null;
}

const GRADE_SCORE: Array<[number, number]> = [
  [0.3, 0],
  [0.4, 10],
  [0.5, 24],
  [0.6, 38],
  [0.7, 53],
  [0.8, 69],
  [0.9, 85],
  [1.0, 100],
];

/** World Masters Athletics bands for the top four, plain-language labels below them. */
export function gradeBand(ag: number): string {
  if (ag >= 0.9) return 'World class';
  if (ag >= 0.8) return 'National class';
  if (ag >= 0.7) return 'Regional class';
  if (ag >= 0.6) return 'Local class';
  if (ag >= 0.5) return 'Recreational';
  return 'Getting started';
}

export interface EventResult {
  score: number;
  ageGrade: number | null;
  band: string;
}

const SKILL_BANDS: Array<[number, string]> = [
  [85, 'World class'],
  [65, 'Expert'],
  [45, 'Advanced'],
  [25, 'Intermediate'],
  [0, 'Beginner'],
];

export function scoreEvent(e: SportEvent, value: number, sex: Sex, age: number, weightKg: number): EventResult | null {
  if (!Number.isFinite(value)) return null;
  if (e.kind === 'time' || e.kind === 'ftp') {
    const ag = ageGrade(e, value, sex, age, weightKg);
    if (ag == null) return null;
    return { score: clamp(interp(ag, GRADE_SCORE), 0, 100), ageGrade: ag, band: gradeBand(ag) };
  }
  if (!e.anchors) return null;
  const shifted = sex === 'female' && e.femaleShift ? value + (e.kind === 'handicap' ? -e.femaleShift : e.femaleShift) : value;
  const score = clamp(interp(shifted, e.anchors), 0, 100);
  const band = SKILL_BANDS.find(([min]) => score >= min)?.[1] ?? 'Beginner';
  return { score, ageGrade: null, band };
}

export function formatEventValue(e: SportEvent, value: number): string {
  if (e.kind === 'grade') return e.grades?.[Math.round(value)] ?? '';
  if (e.kind === 'ftp') return `${Math.round(value)} W`;
  if (e.kind === 'handicap') return value < 0 ? `+${Math.abs(value).toFixed(1)}` : value.toFixed(1);
  if (e.kind === 'rating') return value.toFixed(2);
  return '';
}
