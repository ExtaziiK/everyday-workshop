export type Sex = 'male' | 'female';

export type DegreeLevel = 'none' | 'secondary' | 'vocational' | 'shortcycle' | 'bachelor' | 'master' | 'doctorate';
export type CertTier = 'foundational' | 'associate' | 'professional' | 'expert';
export type CertDomain = 'cloud' | 'kubernetes' | 'devops' | 'security' | 'data' | 'project' | 'other';
export type LangLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'native';
export type BodyFatMode = 'known' | 'tape' | 'none';
export type ChessPlatform = 'chesscom-rapid' | 'chesscom-blitz' | 'lichess-rapid' | 'lichess-blitz' | 'fide';
export type Build = 'slim' | 'regular' | 'broad';

export interface Cert {
  id: string;
  name: string;
  tier: CertTier;
  domain: CertDomain;
}

export interface Language {
  id: string;
  name: string;
  level: LangLevel;
}

/** Everything about the body. Lifts and grip in kg, race times in seconds, FTP in watts. */
export interface BodyInputs {
  bench?: number;
  squat?: number;
  deadlift?: number;
  ohp?: number;
  grip?: number;
  vo2max?: number;
  run5k?: number;
  run10k?: number;
  runHalf?: number;
  runMarathon?: number;
  ftp?: number;
  pushups?: number;
  pullups?: number;
  /** Sit-and-reach in cm past the toes (negative when short of them). */
  sitReach?: number;
  bodyFatMode: BodyFatMode;
  bodyFatPct?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
}

export interface SpiritInputs {
  /** Highest completed level; unset until the user picks one. */
  degree?: DegreeLevel;
  /** Degrees or diplomas on top of the usual path to the highest one. */
  extraDegrees: number;
  certs: Cert[];
  languages: Language[];
  /** Books finished in the last 12 months, any format. */
  books?: number;
  chessPlatform: ChessPlatform;
  chessRating?: number;
}

/** How the character looks. Indexes point into the palettes in sprite/palette.ts. */
export interface Look {
  skin: number;
  build: Build;
  hair: string;
  hairColor: number;
  eyes: string;
  eyeColor: number;
  suit: string;
  suitColor: number;
  /** An armor id, 'auto' (best unlocked) or 'none'. */
  armor: string;
  /** A weapon id, 'auto' (best unlocked) or 'none'. */
  weapon: string;
}

export interface Profile {
  v: 2;
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  look: Look;
  body: BodyInputs;
  spirit: SpiritInputs;
}

export type Category = 'body' | 'spirit';
export type BodySub = 'strength' | 'endurance' | 'stamina' | 'flexibility' | 'physique';
export type SpiritSub = 'education' | 'certifications' | 'languages' | 'reading' | 'chess';
export type SubKey = BodySub | SpiritSub;

/** Who you are compared with: all adults of your sex worldwide, or only your age group. */
export type Scope = 'world' | 'age';
