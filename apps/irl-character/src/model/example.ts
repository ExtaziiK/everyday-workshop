import type { BodyFatMode, Cert, Language, Lifts, Performance, Profile } from './types';
import { EVENT_BY_KEY } from './events';
import { DEGREES, DOMAINS, LEVELS, TIERS } from './mind';
import { LIFTS } from './strength';
import { uid } from './util';

export const SKINS = ['#f1d3bd', '#e2b48c', '#c68a5c', '#9a6440', '#6b432b', '#4a2f20'];

/** The character the page opens with. Sample data, labelled as such in the UI. */
export const EXAMPLE: Profile = {
  name: 'Alex',
  sex: 'male',
  age: 31,
  heightCm: 180,
  weightKg: 79,
  bodyFatMode: 'known',
  bodyFatPct: 14,
  skin: SKINS[1],
  lifts: { bench: 100, squat: 135, deadlift: 170, pullups: 12 },
  sports: [
    { id: 'ex-half', event: 'runHalf', value: 1 * 3600 + 38 * 60 },
    { id: 'ex-10k', event: 'run10k', value: 44 * 60 + 30 },
    { id: 'ex-boulder', event: 'boulder', value: 5 },
  ],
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
};

export const BLANK: Profile = {
  name: '',
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 75,
  bodyFatMode: 'estimate',
  skin: SKINS[1],
  lifts: {},
  sports: [],
  degree: 'secondary',
  extraDegrees: 0,
  certs: [],
  languages: [{ id: 'blank-native', name: '', level: 'native' }],
};

/** Fills in anything missing from saved or shared data so older saves keep loading.
 *  Shared links are untrusted input, so every field is checked and anything unusable is dropped. */
export function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, min: number, max: number): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const oneOf = <T extends string>(v: unknown, keys: readonly T[], d: T): T => (keys.includes(v as T) ? (v as T) : d);
  const list = (v: unknown, max: number): Record<string, unknown>[] =>
    Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').slice(0, max) : [];
  const id = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 40 ? v : uid());

  const lifts: Lifts = {};
  const rawLifts = r.lifts && typeof r.lifts === 'object' ? (r.lifts as Record<string, unknown>) : {};
  for (const l of LIFTS) {
    const v = num(rawLifts[l.key], 0, l.key === 'pullups' ? 200 : 600);
    if (v != null) lifts[l.key] = v;
  }

  const sports: Performance[] = list(r.sports, 40).flatMap((x) => {
    const e = typeof x.event === 'string' ? EVENT_BY_KEY[x.event] : undefined;
    if (!e) return [];
    const lo = e.kind === 'time' ? 1 : e.kind === 'grade' ? 0 : (e.min ?? -100);
    const hi = e.kind === 'time' ? 7 * 24 * 3600 : e.kind === 'grade' ? (e.grades?.length ?? 1) - 1 : (e.max ?? 1000);
    const value = num(x.value, lo, hi);
    return value == null ? [] : [{ id: id(x.id), event: e.key, value: e.kind === 'grade' ? Math.round(value) : value }];
  });

  const certs: Cert[] = list(r.certs, 60).flatMap((x) => {
    const name = text(x.name, 120).trim();
    if (!name) return [];
    return [{ id: id(x.id), name, tier: oneOf(x.tier, TIERS.map((t) => t.key), 'associate'), domain: oneOf(x.domain, DOMAINS.map((d) => d.key), 'other') }];
  });

  const languages: Language[] = Array.isArray(r.languages)
    ? list(r.languages, 20).map((x) => ({ id: id(x.id), name: text(x.name, 40), level: oneOf(x.level, LEVELS.map((l) => l.key), 'B1') }))
    : BLANK.languages.map((l) => ({ ...l }));

  const modes: BodyFatMode[] = ['known', 'tape', 'estimate'];
  return {
    name: text(r.name, 40),
    sex: r.sex === 'female' ? 'female' : 'male',
    age: num(r.age, 10, 100) ?? BLANK.age,
    heightCm: num(r.heightCm, 120, 230) ?? BLANK.heightCm,
    weightKg: num(r.weightKg, 30, 250) ?? BLANK.weightKg,
    bodyFatMode: oneOf(r.bodyFatMode, modes, 'estimate'),
    bodyFatPct: num(r.bodyFatPct, 3, 60),
    waistCm: num(r.waistCm, 40, 200),
    neckCm: num(r.neckCm, 20, 70),
    hipCm: num(r.hipCm, 50, 200),
    skin: typeof r.skin === 'string' && /^#[0-9a-f]{6}$/i.test(r.skin) ? r.skin : BLANK.skin,
    lifts,
    sports,
    degree: oneOf(r.degree, DEGREES.map((d) => d.key), BLANK.degree),
    extraDegrees: Math.round(num(r.extraDegrees, 0, 10) ?? 0),
    certs,
    languages,
  };
}
