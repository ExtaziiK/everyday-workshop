export type Sex = 'male' | 'female';

/** One-rep maxes in kg, pull-ups in strict reps. */
export interface Lifts {
  bench?: number;
  squat?: number;
  deadlift?: number;
  ohp?: number;
  pullups?: number;
}

export type LiftKey = keyof Lifts;

/** A sport result. `value` is seconds for timed events, watts for FTP,
 *  a grade index for graded sports, or the raw number (handicap, rating). */
export interface Performance {
  id: string;
  event: string;
  value: number;
}

export type DegreeLevel =
  | 'none'
  | 'secondary'
  | 'vocational'
  | 'shortcycle'
  | 'bachelor'
  | 'master'
  | 'doctorate';

export type CertTier = 'foundational' | 'associate' | 'professional' | 'expert';
export type CertDomain = 'cloud' | 'kubernetes' | 'devops' | 'security' | 'data' | 'project' | 'other';

export interface Cert {
  id: string;
  name: string;
  tier: CertTier;
  domain: CertDomain;
}

export type LangLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'native';

export interface Language {
  id: string;
  name: string;
  level: LangLevel;
}

export type BodyFatMode = 'known' | 'tape' | 'estimate';

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatMode: BodyFatMode;
  bodyFatPct?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  skin: string;
  lifts: Lifts;
  sports: Performance[];
  degree: DegreeLevel;
  extraDegrees: number;
  certs: Cert[];
  languages: Language[];
}

export type AttrKey = 'str' | 'end' | 'spd' | 'bld' | 'skl' | 'edu' | 'exp' | 'lng';
