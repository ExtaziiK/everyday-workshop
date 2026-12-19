import type { Cert, CertDomain, CertTier, DegreeLevel, Language, LangLevel } from './types';
import { clamp } from './util';

export const DEGREES: Array<{ key: DegreeLevel; label: string; points: number }> = [
  { key: 'none', label: 'No formal qualification', points: 0 },
  { key: 'secondary', label: 'High school / secondary', points: 15 },
  { key: 'vocational', label: 'Vocational or post-secondary diploma', points: 22 },
  { key: 'shortcycle', label: 'Associate / short-cycle degree', points: 30 },
  { key: 'bachelor', label: "Bachelor's degree", points: 42 },
  { key: 'master', label: "Master's degree", points: 55 },
  { key: 'doctorate', label: 'Doctorate (PhD)', points: 72 },
];

export const DEGREE_BY_KEY = Object.fromEntries(DEGREES.map((d) => [d.key, d])) as Record<DegreeLevel, (typeof DEGREES)[number]>;

/** Highest degree, plus 4 points per additional degree (up to 12). */
export function educationScore(degree: DegreeLevel, extraDegrees: number): number {
  const base = DEGREE_BY_KEY[degree]?.points ?? 0;
  return clamp(base + Math.min(12, 4 * Math.max(0, Math.floor(extraDegrees || 0))), 0, 100);
}

export const TIERS: Array<{ key: CertTier; label: string; points: number }> = [
  { key: 'foundational', label: 'Foundational', points: 6 },
  { key: 'associate', label: 'Associate', points: 14 },
  { key: 'professional', label: 'Professional', points: 22 },
  { key: 'expert', label: 'Expert', points: 28 },
];

export const TIER_POINTS = Object.fromEntries(TIERS.map((t) => [t.key, t.points])) as Record<CertTier, number>;

export const DOMAINS: Array<{ key: CertDomain; label: string; title: string }> = [
  { key: 'cloud', label: 'Cloud', title: 'Cloud Architect' },
  { key: 'kubernetes', label: 'Kubernetes', title: 'Cluster Captain' },
  { key: 'devops', label: 'DevOps', title: 'Pipeline Smith' },
  { key: 'security', label: 'Security', title: 'Sentinel' },
  { key: 'data', label: 'Data and AI', title: 'Data Sage' },
  { key: 'project', label: 'Project and agile', title: 'Strategist' },
  { key: 'other', label: 'Other', title: 'Specialist' },
];

export const DOMAIN_BY_KEY = Object.fromEntries(DOMAINS.map((d) => [d.key, d])) as Record<CertDomain, (typeof DOMAINS)[number]>;

/** A starter catalogue. Anything else can be added as a custom certificate with its own tier. */
export const CERT_CATALOG: Array<Omit<Cert, 'id'>> = [
  { name: 'AWS Certified Cloud Practitioner', tier: 'foundational', domain: 'cloud' },
  { name: 'AWS Certified Solutions Architect – Associate', tier: 'associate', domain: 'cloud' },
  { name: 'AWS Certified Developer – Associate', tier: 'associate', domain: 'cloud' },
  { name: 'AWS Certified Solutions Architect – Professional', tier: 'professional', domain: 'cloud' },
  { name: 'AWS Certified DevOps Engineer – Professional', tier: 'professional', domain: 'devops' },
  { name: 'AWS Certified Security – Specialty', tier: 'professional', domain: 'security' },
  { name: 'Microsoft Azure Fundamentals (AZ-900)', tier: 'foundational', domain: 'cloud' },
  { name: 'Microsoft Azure Administrator Associate (AZ-104)', tier: 'associate', domain: 'cloud' },
  { name: 'Microsoft Azure Solutions Architect Expert (AZ-305)', tier: 'expert', domain: 'cloud' },
  { name: 'Microsoft DevOps Engineer Expert (AZ-400)', tier: 'expert', domain: 'devops' },
  { name: 'Google Cloud Digital Leader', tier: 'foundational', domain: 'cloud' },
  { name: 'Google Associate Cloud Engineer', tier: 'associate', domain: 'cloud' },
  { name: 'Google Professional Cloud Architect', tier: 'professional', domain: 'cloud' },
  { name: 'Kubernetes and Cloud Native Associate (KCNA)', tier: 'foundational', domain: 'kubernetes' },
  { name: 'Certified Kubernetes Application Developer (CKAD)', tier: 'professional', domain: 'kubernetes' },
  { name: 'Certified Kubernetes Administrator (CKA)', tier: 'professional', domain: 'kubernetes' },
  { name: 'Certified Kubernetes Security Specialist (CKS)', tier: 'expert', domain: 'kubernetes' },
  { name: 'HashiCorp Certified: Terraform Associate', tier: 'associate', domain: 'devops' },
  { name: 'CompTIA Security+', tier: 'associate', domain: 'security' },
  { name: 'OSCP (Offensive Security Certified Professional)', tier: 'expert', domain: 'security' },
  { name: 'CISSP', tier: 'expert', domain: 'security' },
  { name: 'Databricks Certified Data Engineer Associate', tier: 'associate', domain: 'data' },
  { name: 'Professional Scrum Master I (PSM I)', tier: 'associate', domain: 'project' },
  { name: 'PMP (Project Management Professional)', tier: 'professional', domain: 'project' },
];

const decaySum = (points: number[], decay: number) =>
  [...points].sort((a, b) => b - a).reduce((acc, p, i) => acc + p * decay ** i, 0);

/** Diminishing returns: each extra certificate counts 80% of the one before it,
 *  so a pile of entry-level certificates cannot outrank a few hard ones. */
export function expertiseScore(certs: Cert[]): number | null {
  if (!certs.length) return null;
  const sum = decaySum(certs.map((c) => TIER_POINTS[c.tier] ?? 0), 0.8);
  return clamp(100 * (1 - Math.exp(-sum / 80)), 0, 100);
}

export function dominantDomain(certs: Cert[]): CertDomain | null {
  if (!certs.length) return null;
  const totals = new Map<CertDomain, number>();
  for (const c of certs) totals.set(c.domain, (totals.get(c.domain) ?? 0) + (TIER_POINTS[c.tier] ?? 0));
  return [...totals.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export const LEVELS: Array<{ key: LangLevel; label: string; points: number }> = [
  { key: 'native', label: 'Native', points: 30 },
  { key: 'C2', label: 'C2 · Mastery', points: 30 },
  { key: 'C1', label: 'C1 · Advanced', points: 25 },
  { key: 'B2', label: 'B2 · Upper intermediate', points: 18 },
  { key: 'B1', label: 'B1 · Intermediate', points: 11 },
  { key: 'A2', label: 'A2 · Elementary', points: 6 },
  { key: 'A1', label: 'A1 · Beginner', points: 3 },
];

export const LEVEL_POINTS = Object.fromEntries(LEVELS.map((l) => [l.key, l.points])) as Record<LangLevel, number>;

/** CEFR levels with diminishing returns (each extra language counts 85% of the one before).
 *  Everyone has a mother tongue, so the first native language only gives a small base;
 *  a second native language counts like C2. */
export function languageScore(langs: Language[]): number | null {
  const named = langs.filter((l) => l.name.trim());
  if (!named.length) return null;
  let nativeSeen = false;
  const points = named.map((l) => {
    if (l.level !== 'native') return LEVEL_POINTS[l.level] ?? 0;
    if (nativeSeen) return LEVEL_POINTS.C2;
    nativeSeen = true;
    return 10;
  });
  return clamp(100 * (1 - Math.exp(-decaySum(points, 0.85) / 75)), 0, 100);
}

export const foreignLanguages = (langs: Language[]) => langs.filter((l) => l.name.trim() && l.level !== 'native');

/** Two- or three-letter tag shown on the 3D figure. */
export function languageTag(name: string): string {
  const known: Record<string, string> = {
    english: 'EN', french: 'FR', spanish: 'ES', german: 'DE', italian: 'IT', portuguese: 'PT', arabic: 'AR',
    chinese: 'ZH', mandarin: 'ZH', cantonese: 'YUE', japanese: 'JA', korean: 'KO', russian: 'RU', hindi: 'HI',
    dutch: 'NL', turkish: 'TR', polish: 'PL', swedish: 'SV', norwegian: 'NO', danish: 'DA', finnish: 'FI',
    greek: 'EL', hebrew: 'HE', persian: 'FA', farsi: 'FA', urdu: 'UR', bengali: 'BN', vietnamese: 'VI',
    thai: 'TH', indonesian: 'ID', malay: 'MS', swahili: 'SW', ukrainian: 'UK', romanian: 'RO', czech: 'CS',
    hungarian: 'HU', berber: 'BER', tamazight: 'BER', kabyle: 'KAB', wolof: 'WO', tagalog: 'TL',
  };
  const key = name.trim().toLowerCase();
  return known[key] ?? key.slice(0, 2).toUpperCase();
}
