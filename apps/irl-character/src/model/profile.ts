import type { BodyFatMode, BodyInputs, Build, Cert, ChessPlatform, Language, Look, Profile, SpiritInputs } from './types';
import { CERT_DOMAINS, CERT_TIERS, CHESS_PLATFORMS, DEGREES, LANG_LEVELS } from './catalog';
import { uid } from './util';
import { EYE_COLORS, HAIR_COLORS, SKINS, SUIT_COLORS, hexToRgb } from '../sprite/palette';
import { BUILDS, EYES_BY_KEY, HAIR_BY_KEY, SUIT_STYLES } from '../sprite/art';
import { ARMOR_BY_ID, WEAPON_BY_ID } from '../sprite/gear';

export interface Limit {
  min: number;
  max: number;
  /** Whole numbers only. */
  int?: boolean;
}

/** Accepted range for every number a person can type. Values outside are not used. */
export const LIMITS = {
  age: { min: 16, max: 100, int: true },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 250 },
  bench: { min: 1, max: 600 },
  squat: { min: 1, max: 600 },
  deadlift: { min: 1, max: 600 },
  ohp: { min: 1, max: 400 },
  grip: { min: 1, max: 200 },
  vo2max: { min: 10, max: 100 },
  run5k: { min: 12 * 60, max: 2 * 3600 },
  run10k: { min: 25 * 60, max: 4 * 3600 },
  runHalf: { min: 55 * 60, max: 8 * 3600 },
  runMarathon: { min: 118 * 60, max: 16 * 3600 },
  ftp: { min: 30, max: 700 },
  pushups: { min: 0, max: 500, int: true },
  pullups: { min: 0, max: 150, int: true },
  sitReach: { min: -50, max: 60 },
  bodyFatPct: { min: 3, max: 60 },
  waistCm: { min: 40, max: 200 },
  neckCm: { min: 20, max: 70 },
  hipCm: { min: 50, max: 200 },
  books: { min: 0, max: 1000, int: true },
  chessRating: { min: 100, max: 3500, int: true },
  extraDegrees: { min: 0, max: 10, int: true },
} as const satisfies Record<string, Limit>;

const BODY_NUMBERS = ['bench', 'squat', 'deadlift', 'ohp', 'grip', 'vo2max', 'run5k', 'run10k', 'runHalf', 'runMarathon', 'ftp', 'pushups', 'pullups', 'sitReach', 'bodyFatPct', 'waistCm', 'neckCm', 'hipCm'] as const;

export const DEFAULT_LOOK: Look = {
  skin: 1,
  build: 'regular',
  hair: 'short',
  hairColor: 1,
  eyes: 'round',
  eyeColor: 0,
  suit: 'plain',
  suitColor: 3,
  armor: 'auto',
  weapon: 'auto',
};

/** The character the page opens with. Sample data, labelled as such in the UI. */
export const EXAMPLE: Profile = {
  v: 2,
  name: 'Alex',
  sex: 'male',
  age: 31,
  heightCm: 180,
  weightKg: 79,
  look: { ...DEFAULT_LOOK },
  body: {
    bench: 100,
    squat: 135,
    deadlift: 170,
    pullups: 12,
    pushups: 35,
    run10k: 44 * 60 + 30,
    runHalf: 3600 + 38 * 60,
    vo2max: 51,
    sitReach: 4,
    bodyFatMode: 'known',
    bodyFatPct: 14,
  },
  spirit: {
    degree: 'master',
    extraDegrees: 0,
    certs: [
      { id: 'ex-aws', name: 'AWS Certified Solutions Architect – Associate', tier: 'associate', domain: 'cloud' },
      { id: 'ex-cka', name: 'Certified Kubernetes Administrator (CKA)', tier: 'professional', domain: 'kubernetes' },
      { id: 'ex-tf', name: 'HashiCorp Certified: Terraform Associate', tier: 'associate', domain: 'devops' },
    ],
    languages: [
      { id: 'ex-fr', name: 'French', level: 'native' },
      { id: 'ex-en', name: 'English', level: 'C1' },
      { id: 'ex-es', name: 'Spanish', level: 'B1' },
    ],
    books: 12,
    chessPlatform: 'chesscom-rapid',
  },
};

export const blankProfile = (): Profile => ({
  v: 2,
  name: '',
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 75,
  look: { ...DEFAULT_LOOK },
  body: { bodyFatMode: 'none' },
  spirit: {
    extraDegrees: 0,
    certs: [],
    languages: [{ id: uid(), name: '', level: 'native' }],
    chessPlatform: 'chesscom-rapid',
  },
});

/* ---------------------------------------------------------------------------------------------
 * Loading saved or shared data. Shared links are untrusted, so every field is checked and
 * anything unusable is dropped. Saves from the first version (3D character) are converted.
 * ------------------------------------------------------------------------------------------- */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lim: Limit): number | undefined => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lim.min || v > lim.max) return undefined;
  return lim.int ? Math.round(v) : v;
};
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : '');
const oneOf = <T extends string>(v: unknown, keys: readonly T[], d: T): T => (keys.includes(v as T) ? (v as T) : d);
const list = (v: unknown, max: number): Obj[] => (Array.isArray(v) ? v.filter(isObj).slice(0, max) : []);
const id = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : uid());
const index = (v: unknown, length: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < length ? v : d);
const key = (v: unknown, known: Record<string, unknown>, d: string) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(known, v) ? v : d);
const gear = (v: unknown, known: Record<string, unknown>) => (v === 'none' || v === 'auto' ? v : key(v, known, 'auto'));

const DEGREE_KEYS = DEGREES.map((d) => d.key);
const TIER_KEYS = CERT_TIERS.map((t) => t.key);
const DOMAIN_KEYS = CERT_DOMAINS.map((d) => d.key);
const LEVEL_KEYS = LANG_LEVELS.map((l) => l.key);
const CHESS_KEYS = CHESS_PLATFORMS.map((c) => c.key);
const FAT_MODES: BodyFatMode[] = ['known', 'tape', 'none'];
const BUILD_KEYS = BUILDS.map((b) => b.key) as Build[];
const SUIT_KEYS = Object.fromEntries(SUIT_STYLES.map((s) => [s.key, true]));

function readLook(raw: unknown): Look {
  const r = isObj(raw) ? raw : {};
  const d = DEFAULT_LOOK;
  return {
    skin: index(r.skin, SKINS.length, d.skin),
    build: oneOf(r.build, BUILD_KEYS, d.build),
    hair: key(r.hair, HAIR_BY_KEY, d.hair),
    hairColor: index(r.hairColor, HAIR_COLORS.length, d.hairColor),
    eyes: key(r.eyes, EYES_BY_KEY, d.eyes),
    eyeColor: index(r.eyeColor, EYE_COLORS.length, d.eyeColor),
    suit: key(r.suit, SUIT_KEYS, d.suit),
    suitColor: index(r.suitColor, SUIT_COLORS.length, d.suitColor),
    armor: gear(r.armor, ARMOR_BY_ID),
    weapon: gear(r.weapon, WEAPON_BY_ID),
  };
}

function readCerts(raw: unknown): Cert[] {
  return list(raw, 60).flatMap((x) => {
    const name = text(x.name, 120).trim();
    if (!name) return [];
    return [{ id: id(x.id), name, tier: oneOf(x.tier, TIER_KEYS, 'associate'), domain: oneOf(x.domain, DOMAIN_KEYS, 'other') }];
  });
}

function readLanguages(raw: unknown): Language[] {
  return list(raw, 20).map((x) => ({ id: id(x.id), name: text(x.name, 40), level: oneOf(x.level, LEVEL_KEYS, 'B1') }));
}

function readBody(raw: unknown): BodyInputs {
  const r = isObj(raw) ? raw : {};
  const body: BodyInputs = { bodyFatMode: oneOf(r.bodyFatMode, FAT_MODES, 'none') };
  for (const k of BODY_NUMBERS) {
    const v = num(r[k], LIMITS[k]);
    if (v != null) body[k] = v;
  }
  return body;
}

function readSpirit(raw: unknown): SpiritInputs {
  const r = isObj(raw) ? raw : {};
  const spirit: SpiritInputs = {
    extraDegrees: num(r.extraDegrees, LIMITS.extraDegrees) ?? 0,
    certs: readCerts(r.certs),
    languages: readLanguages(r.languages),
    chessPlatform: oneOf<ChessPlatform>(r.chessPlatform, CHESS_KEYS, 'chesscom-rapid'),
  };
  if (DEGREE_KEYS.includes(r.degree as never)) spirit.degree = r.degree as SpiritInputs['degree'];
  const books = num(r.books, LIMITS.books);
  if (books != null) spirit.books = books;
  const chess = num(r.chessRating, LIMITS.chessRating);
  if (chess != null) spirit.chessRating = chess;
  return spirit;
}

function readBasics(r: Obj) {
  return {
    name: text(r.name, 40),
    sex: r.sex === 'female' ? ('female' as const) : ('male' as const),
    age: num(r.age, LIMITS.age) ?? 30,
    heightCm: num(r.heightCm, LIMITS.heightCm) ?? 175,
    weightKg: num(r.weightKg, LIMITS.weightKg) ?? 75,
  };
}

/** The skin tone in the palette closest to a colour picked in the first version. */
export function nearestSkin(hex: unknown): number {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return DEFAULT_LOOK.skin;
  const [r, g, b] = hexToRgb(hex);
  let best = DEFAULT_LOOK.skin;
  let bestD = Infinity;
  SKINS.forEach((s, i) => {
    const [r2, g2, b2] = hexToRgb(s.ramp[1]);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** First-version saves: lifts and a list of sports results, mind fields at the top level. */
export function migrateV1(r: Obj): Profile {
  const lifts = isObj(r.lifts) ? r.lifts : {};
  const sports: Obj = {};
  for (const s of list(r.sports, 40)) {
    if (typeof s.event === 'string' && ['run5k', 'run10k', 'runHalf', 'runMarathon', 'ftp'].includes(s.event)) {
      const prev = sports[s.event];
      // Keep the best result when the same event appears twice.
      const better = s.event === 'ftp' ? (a: number, b: number) => a > b : (a: number, b: number) => a < b;
      if (typeof s.value === 'number' && (typeof prev !== 'number' || better(s.value, prev))) sports[s.event] = s.value;
    }
  }
  const mode = r.bodyFatMode === 'known' || r.bodyFatMode === 'tape' ? r.bodyFatMode : 'none';
  const body = readBody({
    bench: lifts.bench,
    squat: lifts.squat,
    deadlift: lifts.deadlift,
    ohp: lifts.ohp,
    pullups: lifts.pullups,
    ...sports,
    bodyFatMode: mode,
    bodyFatPct: r.bodyFatPct,
    waistCm: r.waistCm,
    neckCm: r.neckCm,
    hipCm: r.hipCm,
  });
  const spirit = readSpirit({ degree: r.degree, extraDegrees: r.extraDegrees, certs: r.certs, languages: r.languages });
  return { v: 2, ...readBasics(r), look: { ...DEFAULT_LOOK, skin: nearestSkin(r.skin) }, body, spirit };
}

/** Saved or shared data → a complete profile, or null when it is not a profile at all. */
export function normalizeProfile(raw: unknown): Profile | null {
  if (!isObj(raw)) return null;
  if (raw.v === 2) return { v: 2, ...readBasics(raw), look: readLook(raw.look), body: readBody(raw.body), spirit: readSpirit(raw.spirit) };
  if (raw.v === undefined && ('lifts' in raw || 'sports' in raw || 'degree' in raw)) return migrateV1(raw);
  return null;
}
