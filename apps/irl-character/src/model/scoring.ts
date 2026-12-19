import type { Category, Profile, Scope, SubKey } from './types';
import { BODY_SUBS, METRICS, SPIRIT_SUBS, SUB_LABEL, rankMetric, type MetricDef } from './metrics';
import { scoreFromShare } from './stats';
import { TIERS, tierIndexForLevel, type Tier } from './tiers';

export interface MetricResult {
  key: string;
  sub: SubKey;
  /** The compared number (body-weight multiple, seconds, points...). */
  value: number;
  /** Share of the comparison group doing at least as well. */
  top: number;
  /** 0-100, median 50. */
  score: number;
  scored: boolean;
}

export interface SubResult {
  key: SubKey;
  category: Category;
  label: string;
  /** Null when nothing is filled in. */
  score: number | null;
  /** Top share of the best scored metric. */
  top: number | null;
  best: string | null;
  metrics: MetricResult[];
}

export interface Sheet {
  scope: Scope;
  metrics: Record<string, MetricResult>;
  subs: Record<SubKey, SubResult>;
  body: number;
  spirit: number;
  overall: number;
  level: number;
  /** Progress through the current level, 0-1. */
  progress: number;
  tier: Tier;
  tierIndex: number;
  next: Tier | null;
  title: string;
  /** How many of the ten subcategories have something in them. */
  filled: number;
}

/** Weights for the five subcategories of a category, best first. Empty ones count as zero. */
export const CATEGORY_WEIGHTS = [0.36, 0.24, 0.18, 0.13, 0.09];

/** A subcategory scores its best metric plus a little for other strong ones (never less than the best). */
export function subScore(scores: number[]): number | null {
  if (!scores.length) return null;
  const sorted = [...scores].sort((a, b) => b - a);
  const bonus = Math.min(4, 0.05 * sorted.slice(1).reduce((acc, s) => acc + Math.max(0, s - 50), 0));
  return Math.min(100, sorted[0] + bonus);
}

export function categoryScore(subs: Array<number | null>): number {
  const sorted = subs.map((s) => s ?? 0).sort((a, b) => b - a);
  return sorted.reduce((acc, s, i) => acc + s * (CATEGORY_WEIGHTS[i] ?? 0), 0);
}

/** Specialists are rewarded a little: the stronger side counts 60%. */
export const overallScore = (body: number, spirit: number) => 0.6 * Math.max(body, spirit) + 0.4 * Math.min(body, spirit);

export const CLASS_NAMES: Record<SubKey, string> = {
  strength: 'Warrior',
  endurance: 'Ranger',
  stamina: 'Monk',
  flexibility: 'Acrobat',
  physique: 'Gladiator',
  education: 'Scholar',
  certifications: 'Artificer',
  languages: 'Polyglot',
  reading: 'Sage',
  chess: 'Tactician',
};

function evaluate(m: MetricDef, p: Profile, scope: Scope): MetricResult | null {
  const v = m.value(p);
  if (v == null || !Number.isFinite(v)) return null;
  const shown = rankMetric(m, v, p, scope);
  const forScore = m.scoreAt ? rankMetric(m, m.scoreAt(v, p.sex), p, scope) : shown;
  return { key: m.key, sub: m.sub, value: v, top: shown.top, score: scoreFromShare(forScore.mid), scored: m.scored };
}

export function scoreProfile(p: Profile, scope: Scope = 'world'): Sheet {
  const metrics: Record<string, MetricResult> = {};
  for (const m of METRICS) {
    const r = evaluate(m, p, scope);
    if (r) metrics[m.key] = r;
  }

  const subs = {} as Record<SubKey, SubResult>;
  const build = (key: SubKey, category: Category) => {
    const list = METRICS.filter((m) => m.sub === key)
      .map((m) => metrics[m.key])
      .filter((r): r is MetricResult => !!r);
    const scored = list.filter((r) => r.scored);
    const best = scored.length ? scored.reduce((a, b) => (b.score > a.score ? b : a)) : null;
    subs[key] = {
      key,
      category,
      label: SUB_LABEL[key],
      score: subScore(scored.map((r) => r.score)),
      top: best ? best.top : null,
      best: best ? best.key : null,
      metrics: list,
    };
  };
  BODY_SUBS.forEach((s) => build(s.key, 'body'));
  SPIRIT_SUBS.forEach((s) => build(s.key, 'spirit'));

  const body = categoryScore(BODY_SUBS.map((s) => subs[s.key].score));
  const spirit = categoryScore(SPIRIT_SUBS.map((s) => subs[s.key].score));
  const overall = overallScore(body, spirit);
  const level = Math.max(1, Math.min(99, Math.floor(overall)));
  const progress = level >= 99 ? 1 : overall < 1 ? 0 : overall - Math.floor(overall);
  const tierIndex = tierIndexForLevel(level);

  const ranked = (cat: Category) =>
    Object.values(subs)
      .filter((s) => s.category === cat && s.score != null)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const topBody = ranked('body');
  const topSpirit = ranked('spirit');
  const pair = [topBody, topSpirit].filter((s): s is SubResult => !!s).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const title = pair.length ? pair.map((s) => CLASS_NAMES[s.key]).join('-') : 'Wanderer';

  return {
    scope,
    metrics,
    subs,
    body,
    spirit,
    overall,
    level,
    progress,
    tier: TIERS[tierIndex],
    tierIndex,
    next: TIERS[tierIndex + 1] ?? null,
    title,
    filled: Object.values(subs).filter((s) => s.score != null).length,
  };
}
