import type { Cert, CertDomain, CertTier, ChessPlatform, DegreeLevel, LangLevel } from './types';

export const DEGREES: Array<{ key: DegreeLevel; label: string; short: string }> = [
  { key: 'none', label: 'No secondary diploma', short: 'None' },
  { key: 'secondary', label: 'High school / secondary', short: 'Secondary' },
  { key: 'vocational', label: 'Vocational diploma', short: 'Vocational' },
  { key: 'shortcycle', label: 'Associate / short-cycle degree', short: 'Associate' },
  { key: 'bachelor', label: "Bachelor's degree", short: "Bachelor's" },
  { key: 'master', label: "Master's degree", short: "Master's" },
  { key: 'doctorate', label: 'Doctorate (PhD)', short: 'Doctorate' },
];

export const DEGREE_BY_KEY = Object.fromEntries(DEGREES.map((d) => [d.key, d])) as Record<DegreeLevel, (typeof DEGREES)[number]>;

export const CERT_TIERS: Array<{ key: CertTier; label: string }> = [
  { key: 'foundational', label: 'Foundational' },
  { key: 'associate', label: 'Associate' },
  { key: 'professional', label: 'Professional' },
  { key: 'expert', label: 'Expert' },
];

export const CERT_DOMAINS: Array<{ key: CertDomain; label: string }> = [
  { key: 'cloud', label: 'Cloud' },
  { key: 'kubernetes', label: 'Kubernetes' },
  { key: 'devops', label: 'DevOps' },
  { key: 'security', label: 'Security' },
  { key: 'data', label: 'Data and AI' },
  { key: 'project', label: 'Project and agile' },
  { key: 'other', label: 'Other' },
];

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
  { name: 'CFA Charterholder', tier: 'expert', domain: 'other' },
  { name: 'Chartered / Certified Public Accountant (CPA)', tier: 'expert', domain: 'other' },
];

export const LANG_LEVELS: Array<{ key: LangLevel; label: string }> = [
  { key: 'native', label: 'Native' },
  { key: 'C2', label: 'C2 · Mastery' },
  { key: 'C1', label: 'C1 · Advanced' },
  { key: 'B2', label: 'B2 · Upper intermediate' },
  { key: 'B1', label: 'B1 · Intermediate' },
  { key: 'A2', label: 'A2 · Elementary' },
  { key: 'A1', label: 'A1 · Beginner' },
];

export const CHESS_PLATFORMS: Array<{ key: ChessPlatform; label: string }> = [
  { key: 'chesscom-rapid', label: 'Chess.com rapid' },
  { key: 'chesscom-blitz', label: 'Chess.com blitz' },
  { key: 'lichess-rapid', label: 'Lichess rapid' },
  { key: 'lichess-blitz', label: 'Lichess blitz' },
  { key: 'fide', label: 'FIDE classical' },
];
