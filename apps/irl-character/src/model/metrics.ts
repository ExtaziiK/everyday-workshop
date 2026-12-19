import type { BodySub, ChessPlatform, Profile, Scope, Sex, SpiritSub, SubKey } from './types';
import { countStanding, lognormal, mixStandings, normal, point, standing, type Dist, type Standing } from './stats';
import { interp } from './util';

/* ---------------------------------------------------------------------------------------------
 * Age bands. "Worldwide" means every adult aged 20-79 of your sex, mixed by the size of each
 * age group in the world population (UN World Population Prospects, about 2023).
 * ------------------------------------------------------------------------------------------- */

export const BANDS = ['20–29', '30–39', '40–49', '50–59', '60–69', '70–79'] as const;
export const BAND_WEIGHTS = [0.237, 0.23, 0.191, 0.161, 0.116, 0.065];

export const bandOf = (age: number) => Math.min(5, Math.max(0, Math.floor((age - 20) / 10)));

export interface MetricMethod {
  /** Who you are compared with. */
  population: string;
  /** How the comparison is modelled, in a sentence or two. */
  model: string;
  /** The key numbers behind the model. */
  numbers: string;
  sources: string[];
}

export interface MetricDef {
  key: string;
  sub: SubKey;
  label: string;
  /** Shown next to the input. */
  unit?: string;
  /** Height is shown for interest but not scored. */
  scored: boolean;
  /** The number that gets compared, or null when the input is empty or not usable. */
  value: (p: Profile) => number | null;
  /** Where that number stands. Body metrics depend on sex and age band; spirit ones compare with all adults. */
  rank: (v: number, sex: Sex, band: number, p: Profile) => Standing;
  /** Body metrics use your sex and, in "age" scope, your age band. */
  perBand: boolean;
  /** Short description of what the share counts: "can lift more", "are leaner"... */
  method: MetricMethod;
  /** Floor for scoring (e.g. body fat below this earns nothing extra). */
  scoreAt?: (v: number, sex: Sex) => number;
}

const SEXES = { male: 'men', female: 'women' } as const;
export const sexWord = (s: Sex) => SEXES[s];

/* ---------------------------------------------------------------------------------------------
 * Strength: lifts as body-weight multiples with an allometric correction. Two groups: the few
 * adults who train with weights, and everyone else.
 * ------------------------------------------------------------------------------------------- */

/** Body weight at which "effective ratio" equals plain kg / body weight. */
const REF_BW: Record<Sex, number> = { male: 80, female: 62 };

/** Lift relative to body weight, scaled by weight^(2/3) so heavy and light lifters compare fairly. */
export function effectiveRatio(kg: number, bw: number, sex: Sex): number {
  return kg / Math.pow(bw, 2 / 3) / Math.cbrt(REF_BW[sex]);
}

type LiftKey = 'bench' | 'squat' | 'deadlift' | 'ohp';

/** Medians (body-weight multiples at 20-39) and log-SDs, for people who don't lift (0) and who do (1). */
export const LIFT_MODEL: Record<Sex, Record<LiftKey, { m0: number; s0: number; m1: number; s1: number }>> = {
  male: {
    bench: { m0: 0.62, s0: 0.27, m1: 1.0, s1: 0.3 },
    squat: { m0: 0.8, s0: 0.3, m1: 1.35, s1: 0.28 },
    deadlift: { m0: 1.0, s0: 0.3, m1: 1.65, s1: 0.26 },
    ohp: { m0: 0.4, s0: 0.28, m1: 0.65, s1: 0.26 },
  },
  female: {
    bench: { m0: 0.33, s0: 0.3, m1: 0.6, s1: 0.32 },
    squat: { m0: 0.55, s0: 0.32, m1: 1.0, s1: 0.3 },
    deadlift: { m0: 0.7, s0: 0.32, m1: 1.2, s1: 0.28 },
    ohp: { m0: 0.24, s0: 0.3, m1: 0.42, s1: 0.28 },
  },
};

/** Share of adults who train with weights, by age band. */
export const LIFTER_SHARE: Record<Sex, number[]> = {
  male: [0.09, 0.07, 0.05, 0.03, 0.02, 0.01],
  female: [0.045, 0.035, 0.025, 0.015, 0.01, 0.005],
};

/** Typical strength by age band relative to age 20-29. */
export const STRENGTH_AGE = [1, 0.99, 0.94, 0.86, 0.76, 0.65];

function liftDist(key: LiftKey, sex: Sex, band: number): Dist {
  const m = LIFT_MODEL[sex][key];
  const f = STRENGTH_AGE[band];
  const share = LIFTER_SHARE[sex][band];
  return [lognormal(m.m1 * f, m.s1, share), lognormal(m.m0 * f, m.s0, 1 - share)];
}

const LIFT_SOURCES = [
  'Body-weight strength standards (beginner to elite) used by common strength-standard tables',
  'Share of adults who strength-train: Eurobarometer sport surveys and IHRSA gym-membership counts',
];

function liftMetric(key: LiftKey, label: string): MetricDef {
  return {
    key,
    sub: 'strength',
    label,
    unit: 'kg',
    scored: true,
    perBand: true,
    value: (p) => {
      const kg = p.body[key];
      return kg && kg > 0 && p.weightKg > 0 ? effectiveRatio(kg, p.weightKg, p.sex) : null;
    },
    rank: (v, sex, band) => standing(liftDist(key, sex, band), v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model:
        'Your one-rep max as a multiple of body weight (scaled by weight^2/3 so heavy and light people compare fairly). ' +
        'The population mixes people who train with weights and people who don\'t, each a log-normal spread.',
      numbers: `Men: median ${LIFT_MODEL.male[key].m0}× untrained, ${LIFT_MODEL.male[key].m1}× trained. Women: ${LIFT_MODEL.female[key].m0}× and ${LIFT_MODEL.female[key].m1}×. About 6% of men and 3% of women train with weights.`,
      sources: LIFT_SOURCES,
    },
  };
}

/** Best-hand grip in kg (Jamar-type dynamometer): median by age band and SD. */
export const GRIP_MODEL: Record<Sex, { median: number[]; sd: number }> = {
  male: { median: [40, 40, 39, 36.5, 33, 29], sd: 8.5 },
  female: { median: [25.5, 25.5, 25, 23, 20.5, 18], sd: 5.5 },
};

/* ---------------------------------------------------------------------------------------------
 * Endurance
 * ------------------------------------------------------------------------------------------- */

/** VO2max (ml/kg/min) by age band: the FRIEND registry's medians, normal spread. */
export const VO2_MODEL: Record<Sex, { mean: number[]; sd: number[] }> = {
  male: { mean: [48.0, 42.4, 37.8, 32.6, 28.2, 24.4], sd: [10.5, 9.5, 9.0, 8.5, 7.5, 7.0] },
  female: { mean: [37.6, 30.2, 26.7, 23.4, 20.0, 18.3], sd: [9.0, 7.5, 6.8, 6.0, 5.0, 4.5] },
};

type RunKey = 'run5k' | 'run10k' | 'runHalf' | 'runMarathon';

/** Race times in seconds at age 20-29. Runners: people who train for the distance (race-result medians).
 *  Everyone else: what an untrained adult could manage, run-walking. */
export const RUN_MODEL: Record<RunKey, { label: string; sigma: [number, number]; male: { share: number; runner: number; other: number }; female: { share: number; runner: number; other: number } }> = {
  run5k: { label: '5 km', sigma: [0.21, 0.22], male: { share: 0.08, runner: 1620, other: 2220 }, female: { share: 0.06, runner: 1980, other: 2640 } },
  run10k: { label: '10 km', sigma: [0.21, 0.23], male: { share: 0.06, runner: 3360, other: 4920 }, female: { share: 0.04, runner: 3900, other: 5850 } },
  runHalf: { label: 'Half marathon', sigma: [0.2, 0.24], male: { share: 0.03, runner: 7200, other: 11640 }, female: { share: 0.02, runner: 8160, other: 13800 } },
  runMarathon: { label: 'Marathon', sigma: [0.2, 0.24], male: { share: 0.01, runner: 15600, other: 25800 }, female: { share: 0.006, runner: 17400, other: 30000 } },
};

/** How much slower each age band is, and how many still run, relative to age 20-29. */
export const RUN_AGE_TIME = [1, 1.01, 1.05, 1.12, 1.23, 1.4];
export const RUN_AGE_SHARE = [1, 0.95, 0.8, 0.55, 0.35, 0.2];

function runDist(key: RunKey, sex: Sex, band: number): Dist {
  const m = RUN_MODEL[key][sex];
  const share = m.share * RUN_AGE_SHARE[band];
  const f = RUN_AGE_TIME[band];
  return [lognormal(m.runner * f, RUN_MODEL[key].sigma[0], share), lognormal(m.other * f, RUN_MODEL[key].sigma[1], 1 - share)];
}

const fmtMin = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, '0')}` : `${m} min`;
};

function runMetric(key: RunKey): MetricDef {
  const r = RUN_MODEL[key];
  return {
    key,
    sub: 'endurance',
    label: r.label,
    scored: true,
    perBand: true,
    value: (p) => {
      const s = p.body[key];
      return s && s > 0 ? s : null;
    },
    rank: (v, sex, band) => standing(runDist(key, sex, band), v, 'lower'),
    method: {
      population: 'Adults of your sex',
      model:
        'Two groups: people who train for this distance (spread taken from mass-participation race results) and everyone else, ' +
        'estimated from typical untrained fitness. Times slow down with age and fewer people race.',
      numbers: `Men: ${Math.round(r.male.share * 100)}% train for it, median ${fmtMin(r.male.runner)}; others about ${fmtMin(r.male.other)}. Women: ${Math.round(r.female.share * 1000) / 10}%, ${fmtMin(r.female.runner)}; others about ${fmtMin(r.female.other)}.`,
      sources: [
        'RunRepeat "State of Running" (race results, average marathon 4:21 men, 4:48 women)',
        'parkrun and UK race finish-time averages',
        'World Masters Athletics age factors (slowdown with age)',
      ],
    },
  };
}

/** Cycling FTP in W/kg. Cyclists vs everyone else (estimated from VO2max), log-normal. */
export const FTP_MODEL: Record<Sex, { share: number[]; cyclist: number; other: number; sigma: number }> = {
  male: { share: [0.03, 0.03, 0.028, 0.022, 0.015, 0.008], cyclist: 3.0, other: 2.1, sigma: 0.22 },
  female: { share: [0.012, 0.012, 0.011, 0.009, 0.006, 0.003], cyclist: 2.6, other: 1.6, sigma: 0.22 },
};
const FTP_AGE = [1, 0.97, 0.92, 0.85, 0.77, 0.68];

/* ---------------------------------------------------------------------------------------------
 * Stamina (muscular endurance): full push-ups and strict pull-ups. Some people can do none.
 * ------------------------------------------------------------------------------------------- */

export const PUSHUP_MODEL: Record<Sex, { none: number[]; median: number[]; sigma: number }> = {
  male: { none: [0.05, 0.07, 0.1, 0.15, 0.25, 0.35], median: [22, 18, 14, 11, 8, 6], sigma: 0.55 },
  female: { none: [0.4, 0.45, 0.5, 0.6, 0.7, 0.8], median: [8, 7, 6, 5, 4, 3], sigma: 0.6 },
};

export const PULLUP_MODEL: Record<Sex, { none: number[]; median: number[]; sigma: number }> = {
  male: { none: [0.4, 0.48, 0.58, 0.7, 0.8, 0.88], median: [7, 6, 5, 4, 3, 2.5], sigma: 0.6 },
  female: { none: [0.85, 0.88, 0.91, 0.94, 0.96, 0.98], median: [3, 3, 2.5, 2, 2, 1.5], sigma: 0.6 },
};

function repsDist(m: { none: number[]; median: number[]; sigma: number }, band: number): Dist {
  return [point(0, m.none[band]), lognormal(m.median[band], m.sigma, 1 - m.none[band])];
}

/* ---------------------------------------------------------------------------------------------
 * Flexibility and physique
 * ------------------------------------------------------------------------------------------- */

/** Sit-and-reach, cm past the toes. */
export const REACH_MODEL: Record<Sex, { mean: number[]; sd: number }> = {
  male: { mean: [2, 1, -1, -3, -5, -7], sd: 9 },
  female: { mean: [7, 6, 5, 3, 1, -1], sd: 8.5 },
};

/** Body fat %: world adults, by age band. */
export const FAT_MODEL: Record<Sex, { mean: number[]; sd: number; floor: number }> = {
  male: { mean: [19, 22, 24, 25, 25.5, 26], sd: 6.5, floor: 8 },
  female: { mean: [29, 31, 33.5, 35.5, 37, 37.5], sd: 7, floor: 15 },
};

/** Fat-free mass index, normalised to 1.80 m. */
export const FFMI_MODEL: Record<Sex, { mean: number[]; sd: number }> = {
  // Spread matched to the Schutz 95th percentiles (about 21.7 men, 18 women); trained lifters fill the upper tail.
  male: { mean: [18.5, 18.6, 18.6, 18.4, 18.0, 17.5], sd: 1.75 },
  female: { mean: [15.0, 15.2, 15.4, 15.5, 15.4, 15.1], sd: 1.6 },
};

/** Adult height, cm. Younger generations are a little taller. */
export const HEIGHT_MODEL: Record<Sex, { mean: number[]; sd: number }> = {
  male: { mean: [173, 172, 171, 170, 169, 167], sd: 7.5 },
  female: { mean: [160.5, 160, 159.5, 159, 158, 156], sd: 7 },
};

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

/** Body fat from what was entered, or null when there is no measurement (a BMI guess isn't used). */
export function bodyFat(p: Profile): number | null {
  const b = p.body;
  let bf: number | null = null;
  if (b.bodyFatMode === 'known' && b.bodyFatPct) bf = b.bodyFatPct;
  else if (b.bodyFatMode === 'tape' && b.waistCm && b.neckCm) bf = navyBodyFat(p.sex, p.heightCm, b.waistCm, b.neckCm, b.hipCm);
  if (bf == null || !Number.isFinite(bf)) return null;
  return Math.min(60, Math.max(3, bf));
}

export function ffmi(p: Profile): number | null {
  const bf = bodyFat(p);
  if (bf == null || !(p.heightCm > 0) || !(p.weightKg > 0)) return null;
  const h = p.heightCm / 100;
  return (p.weightKg * (1 - bf / 100)) / (h * h) + 6.1 * (1.8 - h);
}

/* ---------------------------------------------------------------------------------------------
 * Spirit. Compared with all adults worldwide (both sexes).
 * ------------------------------------------------------------------------------------------- */

/** Share of adults 25+ whose highest level is each of these (world, about 2020). */
export const EDUCATION_SHARES: Record<string, number> = {
  none: 0.54,
  secondary: 0.26,
  vocational: 0.03,
  shortcycle: 0.045,
  bachelor: 0.095,
  master: 0.027,
  doctorate: 0.003,
};
const EDU_ORDER = ['none', 'secondary', 'vocational', 'shortcycle', 'bachelor', 'master', 'doctorate'];

/** Degrees implied by the highest one (a master's usually means a bachelor's too). */
export const IMPLIED_DEGREES: Record<string, number> = { none: 0, secondary: 0, vocational: 1, shortcycle: 1, bachelor: 1, master: 2, doctorate: 3 };

/** Share of adults with at least k post-secondary degrees or diplomas, k = 1..7. */
export const DEGREE_COUNT_AT_LEAST = [1, 0.2, 0.045, 0.009, 0.0015, 0.0003, 0.00006, 0.00001];

export const totalDegrees = (p: Profile) => (IMPLIED_DEGREES[p.spirit.degree ?? 'none'] ?? 0) + Math.max(0, Math.round(p.spirit.extraDegrees || 0));

/** Discrete "at least k" table → standing for a whole number k (mid-rank splits the tie). */
function tableStanding(atLeast: number[], k: number): Standing {
  const ge = (n: number) => (n <= 0 ? 1 : n < atLeast.length ? atLeast[n] : atLeast[atLeast.length - 1] * 0.2 ** (n - atLeast.length + 1));
  const top = ge(k);
  const tie = top - ge(k + 1);
  return { top, mid: top - tie / 2 };
}

/** Certificates: points per tier with diminishing returns (each next certificate counts 85%). */
export const CERT_POINTS = { foundational: 1, associate: 2, professional: 4, expert: 7 } as const;
export const CERT_MODEL = { holders: 0.1, median: 2, sigma: 0.85 };

export function certPoints(p: Profile): number | null {
  const pts = p.spirit.certs.map((c) => CERT_POINTS[c.tier] ?? 0).sort((a, b) => b - a);
  if (!pts.length) return null;
  return pts.reduce((acc, v, i) => acc + v * 0.85 ** i, 0);
}

/** Languages: each named language weighted by level; share of people speaking at least k languages. */
export const LANG_WEIGHT = { native: 1, C2: 1, C1: 1, B2: 0.8, B1: 0.6, A2: 0.35, A1: 0.15 } as const;
export const LANG_AT_LEAST = [1, 1, 0.57, 0.17, 0.04, 0.01, 0.003, 0.001, 0.0003, 0.0001, 0.00003];

export function languageEquivalent(p: Profile): number | null {
  const named = p.spirit.languages.filter((l) => l.name.trim());
  if (!named.length) return null;
  return named.reduce((acc, l) => acc + (LANG_WEIGHT[l.level] ?? 0), 0);
}

/** P(at least x languages) for fractional x, interpolated on a log scale. */
function langAtLeast(x: number): number {
  if (x <= 1) return 1;
  const i = Math.floor(x);
  const last = LANG_AT_LEAST.length - 1;
  const lo = i >= last ? LANG_AT_LEAST[last] * 0.3 ** (i - last) : LANG_AT_LEAST[i];
  const hi = i + 1 >= last ? LANG_AT_LEAST[last] * 0.3 ** (i + 1 - last) : LANG_AT_LEAST[i + 1];
  return Math.exp(Math.log(lo) + (x - i) * (Math.log(hi) - Math.log(lo)));
}

/** Books per year: about half of adults read none; readers follow a log-normal. */
export const BOOKS_MODEL = { none: 0.5, median: 4.2, sigma: 1.25 };

/** Chess: about 10% of adults play; ratings converted to a Chess.com-rapid-like scale. */
export const CHESS_MODEL = { players: 0.1, mean: 520, sd: 550 };

const CHESS_TO_COMMON: Record<ChessPlatform, Array<[number, number]>> = {
  'chesscom-rapid': [
    [0, 0],
    [3500, 3500],
  ],
  'chesscom-blitz': [
    [100, 200],
    [1000, 1100],
    [2000, 2050],
    [3000, 3000],
  ],
  'lichess-rapid': [
    [600, 250],
    [1000, 650],
    [1500, 1150],
    [2000, 1770],
    [2500, 2450],
    [3000, 3000],
  ],
  'lichess-blitz': [
    [500, 250],
    [900, 650],
    [1400, 1150],
    [1900, 1770],
    [2450, 2450],
    [3000, 3000],
  ],
  fide: [
    [1000, 600],
    [1400, 1000],
    [1600, 1300],
    [1800, 1600],
    [2000, 1900],
    [2200, 2150],
    [2400, 2400],
    [2850, 2850],
  ],
};

export const chessCommon = (rating: number, platform: ChessPlatform) => interp(rating, CHESS_TO_COMMON[platform] ?? CHESS_TO_COMMON['chesscom-rapid']);

/* ---------------------------------------------------------------------------------------------
 * The metric list
 * ------------------------------------------------------------------------------------------- */

const positive = (v: number | undefined) => (v != null && v > 0 ? v : null);

export const METRICS: MetricDef[] = [
  liftMetric('bench', 'Bench press'),
  liftMetric('squat', 'Back squat'),
  liftMetric('deadlift', 'Deadlift'),
  liftMetric('ohp', 'Overhead press'),
  {
    key: 'grip',
    sub: 'strength',
    label: 'Grip strength',
    unit: 'kg',
    scored: true,
    perBand: true,
    value: (p) => positive(p.body.grip),
    rank: (v, sex, band) => standing([normal(GRIP_MODEL[sex].median[band], GRIP_MODEL[sex].sd)], v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model: 'Best hand on a hand dynamometer, normal spread by age band.',
      numbers: `Median men ${GRIP_MODEL.male.median[1]} kg, women ${GRIP_MODEL.female.median[1]} kg at 30-39; SD ${GRIP_MODEL.male.sd} and ${GRIP_MODEL.female.sd} kg.`,
      sources: ['PURE study, 125,462 adults in 21 countries (Leong et al., 2016): medians from 50 kg (men under 40, Europe and North America) to 18 kg (women over 60, South-East Asia)'],
    },
  },
  {
    key: 'vo2max',
    sub: 'endurance',
    label: 'VO2max',
    unit: 'ml/kg/min',
    scored: true,
    perBand: true,
    value: (p) => positive(p.body.vo2max),
    rank: (v, sex, band) => standing([normal(VO2_MODEL[sex].mean[band], VO2_MODEL[sex].sd[band])], v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model: 'Lab or sports-watch VO2max, normal spread by age decade.',
      numbers: `Medians men ${VO2_MODEL.male.mean.join(', ')}; women ${VO2_MODEL.female.mean.join(', ')} (ages 20s to 70s).`,
      sources: ['FRIEND registry treadmill reference standards (Kaminsky et al., 2015): median 48.0 / 37.6 at 20-29 down to 24.4 / 18.3 at 70-79'],
    },
  },
  runMetric('run5k'),
  runMetric('run10k'),
  runMetric('runHalf'),
  runMetric('runMarathon'),
  {
    key: 'ftp',
    sub: 'endurance',
    label: 'Cycling FTP',
    unit: 'W',
    scored: true,
    perBand: true,
    value: (p) => (p.body.ftp && p.body.ftp > 0 && p.weightKg > 0 ? p.body.ftp / p.weightKg : null),
    rank: (v, sex, band) => {
      const m = FTP_MODEL[sex];
      const f = FTP_AGE[band];
      return standing([lognormal(m.cyclist * f, m.sigma, m.share[band]), lognormal(m.other * f, m.sigma, 1 - m.share[band])], v, 'higher');
    },
    method: {
      population: 'Adults of your sex',
      model: 'Watts per kg you can hold for an hour. Cyclists and everyone else, each log-normal.',
      numbers: `Men: about 2.5% cycle seriously, median ${FTP_MODEL.male.cyclist} W/kg; others ${FTP_MODEL.male.other}. Women: about 1%, ${FTP_MODEL.female.cyclist} and ${FTP_MODEL.female.other} W/kg.`,
      sources: ['Power-to-weight tables used in cycling training (Coggan power profile)', 'Untrained FTP estimated as about 65% of the power at VO2max (ACSM cycling equation)'],
    },
  },
  {
    key: 'pushups',
    sub: 'stamina',
    label: 'Push-ups',
    unit: 'reps',
    scored: true,
    perBand: true,
    value: (p) => (p.body.pushups != null && p.body.pushups >= 0 ? Math.round(p.body.pushups) : null),
    rank: (v, sex, band) => countStanding(repsDist(PUSHUP_MODEL[sex], band), v),
    method: {
      population: 'Adults of your sex',
      model: 'Full push-ups in a row, no rest. Some people can do none; the rest follow a log-normal spread.',
      numbers: `Men 30-39: median ${PUSHUP_MODEL.male.median[1]}, ${Math.round(PUSHUP_MODEL.male.none[1] * 100)}% can't do one. Women 30-39: median ${PUSHUP_MODEL.female.median[1]}, ${Math.round(PUSHUP_MODEL.female.none[1] * 100)}% can't do one.`,
      sources: ['Canadian Society for Exercise Physiology push-up norms (quintiles by age and sex), adjusted down for the world population'],
    },
  },
  {
    key: 'pullups',
    sub: 'stamina',
    label: 'Pull-ups',
    unit: 'reps',
    scored: true,
    perBand: true,
    value: (p) => (p.body.pullups != null && p.body.pullups >= 0 ? Math.round(p.body.pullups) : null),
    rank: (v, sex, band) => countStanding(repsDist(PULLUP_MODEL[sex], band), v),
    method: {
      population: 'Adults of your sex',
      model: 'Strict pull-ups from a dead hang. Most adults can do none; the rest follow a log-normal spread.',
      numbers: `Men 30-39: ${Math.round(PULLUP_MODEL.male.none[1] * 100)}% can't do one, median ${PULLUP_MODEL.male.median[1]} for those who can. Women 30-39: ${Math.round(PULLUP_MODEL.female.none[1] * 100)}% can't, median ${PULLUP_MODEL.female.median[1]}.`,
      sources: ['No population survey exists; estimate based on military entry testing and gym surveys (treat as rough)'],
    },
  },
  {
    key: 'sitReach',
    sub: 'flexibility',
    label: 'Sit and reach',
    unit: 'cm',
    scored: true,
    perBand: true,
    value: (p) => (p.body.sitReach != null && Number.isFinite(p.body.sitReach) ? p.body.sitReach : null),
    rank: (v, sex, band) => standing([normal(REACH_MODEL[sex].mean[band], REACH_MODEL[sex].sd)], v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model: 'Seated, legs straight, reach past the toes (negative if you fall short). Normal spread by age band.',
      numbers: `Mean men ${REACH_MODEL.male.mean[1]} cm, women ${REACH_MODEL.female.mean[1]} cm at 30-39; SD ${REACH_MODEL.male.sd} cm.`,
      sources: ['Canadian Physical Activity, Fitness and Lifestyle Approach sit-and-reach norms (box zero is 26 cm before the toes)'],
    },
  },
  {
    key: 'bodyFat',
    sub: 'physique',
    label: 'Body fat',
    unit: '%',
    scored: true,
    perBand: true,
    value: (p) => bodyFat(p),
    rank: (v, sex, band) => standing([normal(FAT_MODEL[sex].mean[band], FAT_MODEL[sex].sd)], v, 'lower'),
    scoreAt: (v, sex) => Math.max(v, FAT_MODEL[sex].floor),
    method: {
      population: 'Adults of your sex',
      model: `Lower is leaner. Normal spread by age band. Below ${FAT_MODEL.male.floor}% (men) or ${FAT_MODEL.female.floor}% (women) the score stops rising, since leaner than that isn't healthier.`,
      numbers: `Mean men ${FAT_MODEL.male.mean.join(', ')}%; women ${FAT_MODEL.female.mean.join(', ')}% (20s to 70s); SD ${FAT_MODEL.male.sd} and ${FAT_MODEL.female.sd}.`,
      sources: ['NHANES DXA body-composition reference values (Kelly et al., 2009), shifted for the lower world average BMI (NCD-RisC)', 'US Navy tape-measure formula when measured with a tape'],
    },
  },
  {
    key: 'ffmi',
    sub: 'physique',
    label: 'Muscle (FFMI)',
    unit: 'kg/m²',
    scored: true,
    perBand: true,
    value: (p) => ffmi(p),
    rank: (v, sex, band) => standing([normal(FFMI_MODEL[sex].mean[band], FFMI_MODEL[sex].sd)], v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model: 'Fat-free mass ÷ height², normalised to 1.80 m. Needs a body-fat number. Normal spread by age band.',
      numbers: `Mean men about ${FFMI_MODEL.male.mean[1]}, women about ${FFMI_MODEL.female.mean[1]}; SD ${FFMI_MODEL.male.sd} and ${FFMI_MODEL.female.sd}.`,
      sources: ['Schutz, Kyle and Pichard (2002), 5,635 adults: median FFMI 18.9 men, 15.4 women', 'Kouri et al. (1995): about 25 is the natural ceiling; 1.80 m normalisation'],
    },
  },
  {
    key: 'height',
    sub: 'physique',
    label: 'Height',
    unit: 'cm',
    scored: false,
    perBand: true,
    value: (p) => positive(p.heightCm),
    rank: (v, sex, band) => standing([normal(HEIGHT_MODEL[sex].mean[band], HEIGHT_MODEL[sex].sd)], v, 'higher'),
    method: {
      population: 'Adults of your sex',
      model: 'Shown for interest; not part of the score.',
      numbers: `Mean men ${HEIGHT_MODEL.male.mean[1]} cm, women ${HEIGHT_MODEL.female.mean[1]} cm at 30-39; SD ${HEIGHT_MODEL.male.sd} and ${HEIGHT_MODEL.female.sd}.`,
      sources: ['NCD Risk Factor Collaboration, global adult height (eLife, 2016)'],
    },
  },
  {
    key: 'degree',
    sub: 'education',
    label: 'Highest degree',
    scored: true,
    perBand: false,
    value: (p) => (p.spirit.degree ? EDU_ORDER.indexOf(p.spirit.degree) : null),
    rank: (v) => {
      const shares = EDU_ORDER.map((k) => EDUCATION_SHARES[k]);
      const i = Math.max(0, Math.min(shares.length - 1, Math.round(v)));
      const beyond = shares.slice(i + 1).reduce((a, b) => a + b, 0);
      return { top: beyond + shares[i], mid: beyond + shares[i] / 2 };
    },
    method: {
      population: 'Adults 25 and over, worldwide',
      model: 'Share of adults whose highest level is yours or higher.',
      numbers: `Upper secondary or more ${Math.round(100 * (1 - EDUCATION_SHARES.none))}%, bachelor's or more ${Math.round(1000 * (EDUCATION_SHARES.bachelor + EDUCATION_SHARES.master + EDUCATION_SHARES.doctorate)) / 10}%, master's or more ${Math.round(1000 * (EDUCATION_SHARES.master + EDUCATION_SHARES.doctorate)) / 10}%, doctorate ${EDUCATION_SHARES.doctorate * 100}%.`,
      sources: ['UNESCO Institute for Statistics attainment series (via World Bank and Our World in Data)', 'Wittgenstein Centre Human Capital Data Explorer', 'OECD Education at a Glance (doctorate share)'],
    },
  },
  {
    key: 'degrees',
    sub: 'education',
    label: 'Degrees and diplomas',
    scored: true,
    perBand: false,
    value: (p) => {
      const n = totalDegrees(p);
      return n > 0 ? n : null;
    },
    rank: (v) => tableStanding(DEGREE_COUNT_AT_LEAST, Math.round(v)),
    method: {
      population: 'Adults 25 and over, worldwide',
      model: "Post-secondary degrees and diplomas, counting the usual path (a master's counts as two).",
      numbers: `At least 1: ${DEGREE_COUNT_AT_LEAST[1] * 100}%, 2: ${DEGREE_COUNT_AT_LEAST[2] * 100}%, 3: ${DEGREE_COUNT_AT_LEAST[3] * 100}%, 4: ${DEGREE_COUNT_AT_LEAST[4] * 100}%.`,
      sources: ['Derived from the attainment shares above, plus double-degree rates from OECD graduate data'],
    },
  },
  {
    key: 'certs',
    sub: 'certifications',
    label: 'Certifications',
    scored: true,
    perBand: false,
    value: (p) => certPoints(p),
    rank: (v) => {
      const m = CERT_MODEL;
      return standing([point(0, 1 - m.holders), lognormal(m.median, m.sigma, m.holders)], v, 'higher');
    },
    method: {
      population: 'Adults worldwide',
      model: 'Points per certificate (foundational 1, associate 2, professional 4, expert 7), each extra one counting 85% of the one before. About 1 adult in 10 holds a professional certification.',
      numbers: `Holders' median ${CERT_MODEL.median} points (one associate-level certificate), log-SD ${CERT_MODEL.sigma}.`,
      sources: ['US Bureau of Labor Statistics, certifications and licenses (about a quarter of US workers)', 'Lower rates assumed outside high-income countries'],
    },
  },
  {
    key: 'languages',
    sub: 'languages',
    label: 'Languages',
    scored: true,
    perBand: false,
    value: (p) => languageEquivalent(p),
    rank: (v) => ({ top: langAtLeast(v), mid: langAtLeast(v + 0.5) }),
    method: {
      population: 'People worldwide',
      model: 'Each language counts by level: native, C2 or C1 = 1, B2 = 0.8, B1 = 0.6, A2 = 0.35, A1 = 0.15.',
      numbers: `At least 2 languages: ${LANG_AT_LEAST[2] * 100}%, 3: ${LANG_AT_LEAST[3] * 100}%, 4: ${LANG_AT_LEAST[4] * 100}%, 5: ${LANG_AT_LEAST[5] * 100}%.`,
      sources: ['Grosjean, "Bilingual" (2010): more than half of people are bilingual', 'European Commission, Special Eurobarometer 540 (2024) on languages', 'No world census exists; the 3+ shares are estimates'],
    },
  },
  {
    key: 'books',
    sub: 'reading',
    label: 'Books in 12 months',
    scored: true,
    perBand: false,
    value: (p) => (p.spirit.books != null && p.spirit.books >= 0 ? Math.round(p.spirit.books) : null),
    rank: (v) => countStanding([point(0, BOOKS_MODEL.none), lognormal(BOOKS_MODEL.median, BOOKS_MODEL.sigma, 1 - BOOKS_MODEL.none)], v),
    method: {
      population: 'Adults worldwide',
      model: 'About half of adults read no book in a year; readers follow a log-normal spread.',
      numbers: `${BOOKS_MODEL.none * 100}% read none; readers' median ${BOOKS_MODEL.median} books, log-SD ${BOOKS_MODEL.sigma}.`,
      sources: [
        'Eurostat 2022: 52.8% of EU adults read a book in 12 months; 13.8% read 10 or more',
        'Gallup 2021 (US): 17% none, 40% read 1-5, 15% 6-10, 21% 11-50, 6% 51+; median 5',
      ],
    },
  },
  {
    key: 'chess',
    sub: 'chess',
    label: 'Chess rating',
    scored: true,
    perBand: false,
    value: (p) => (p.spirit.chessRating && p.spirit.chessRating > 0 ? chessCommon(p.spirit.chessRating, p.spirit.chessPlatform) : null),
    rank: (v) => {
      const m = CHESS_MODEL;
      return standing([point(-1e9, 1 - m.players), normal(m.mean, m.sd, m.players)], v, 'higher');
    },
    method: {
      population: 'Adults worldwide',
      model: 'Ratings are converted to a Chess.com-rapid-like scale, then compared with the roughly 1 adult in 10 who plays.',
      numbers: `Players: mean ${CHESS_MODEL.mean}, SD ${CHESS_MODEL.sd} on that scale (Chess.com rapid 1000 is about the 80th percentile of active players). Lichess is about 300-400 points higher at club level; FIDE close to Chess.com rapid above 2000.`,
      sources: ['FIDE / YouGov survey (2012): about 605 million adults play chess regularly', 'Chess.com rapid percentiles and ChessGoals rating comparisons'],
    },
  },
];

export const METRIC_BY_KEY = Object.fromEntries(METRICS.map((m) => [m.key, m])) as Record<string, MetricDef>;

export const BODY_SUBS: Array<{ key: BodySub; label: string }> = [
  { key: 'strength', label: 'Strength' },
  { key: 'endurance', label: 'Endurance' },
  { key: 'stamina', label: 'Stamina' },
  { key: 'flexibility', label: 'Flexibility' },
  { key: 'physique', label: 'Physique' },
];

export const SPIRIT_SUBS: Array<{ key: SpiritSub; label: string }> = [
  { key: 'education', label: 'Education' },
  { key: 'certifications', label: 'Certifications' },
  { key: 'languages', label: 'Languages' },
  { key: 'reading', label: 'Reading' },
  { key: 'chess', label: 'Chess' },
];

export const SUB_LABEL = Object.fromEntries([...BODY_SUBS, ...SPIRIT_SUBS].map((s) => [s.key, s.label])) as Record<SubKey, string>;

/** Where one value stands, worldwide or within the age band. */
export function rankMetric(m: MetricDef, v: number, p: Profile, scope: Scope): Standing {
  if (!m.perBand) return m.rank(v, p.sex, 0, p);
  if (scope === 'age') return m.rank(v, p.sex, bandOf(p.age), p);
  return mixStandings(BAND_WEIGHTS.map((w, b) => ({ w, s: m.rank(v, p.sex, b, p) })));
}
