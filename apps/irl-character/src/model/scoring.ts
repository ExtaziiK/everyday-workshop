import type { AttrKey, Performance, Profile } from './types';
import { bodyMetrics, buildScore, muscleBand, type BodyMetrics } from './body';
import { EVENT_BY_KEY, scoreEvent, type EventResult, type SportEvent } from './events';
import { DOMAIN_BY_KEY, dominantDomain, educationScore, expertiseScore, languageScore } from './mind';
import { dots, scoreLifts, type LiftResult } from './strength';
import { bestWithBreadth, blend, clamp } from './util';

export interface Attribute {
  key: AttrKey;
  code: string;
  label: string;
  group: 'physique' | 'mind';
  /** 0-100, or null when the person entered nothing for it. */
  score: number | null;
}

export interface ScoredPerformance {
  perf: Performance;
  event: SportEvent;
  result: EventResult;
}

export interface Sheet {
  body: BodyMetrics;
  muscleBand: string;
  lifts: LiftResult[];
  dots: number | null;
  performances: ScoredPerformance[];
  attributes: Attribute[];
  physique: number;
  mind: number;
  overall: number;
  level: number;
  /** Progress towards the next level, 0-1. */
  progress: number;
  rank: string;
  title: string;
}

const ATTR_META: Record<AttrKey, { code: string; label: string; group: 'physique' | 'mind' }> = {
  str: { code: 'STR', label: 'Strength', group: 'physique' },
  end: { code: 'END', label: 'Endurance', group: 'physique' },
  spd: { code: 'SPD', label: 'Speed', group: 'physique' },
  bld: { code: 'BLD', label: 'Build', group: 'physique' },
  skl: { code: 'SKL', label: 'Sport skill', group: 'physique' },
  edu: { code: 'EDU', label: 'Education', group: 'mind' },
  exp: { code: 'EXP', label: 'Expertise', group: 'mind' },
  lng: { code: 'LNG', label: 'Languages', group: 'mind' },
};

export const PHYSIQUE_WEIGHTS = [0.6, 0.2, 0.1, 0.06, 0.04];
export const MIND_WEIGHTS = [0.6, 0.25, 0.15];

const RANKS: Array<[number, string]> = [
  [90, 'Legend'],
  [75, 'Master'],
  [60, 'Elite'],
  [45, 'Veteran'],
  [30, 'Adept'],
  [15, 'Novice'],
  [0, 'Rookie'],
];

export const rankFor = (level: number) => RANKS.find(([min]) => level >= min)?.[1] ?? 'Rookie';

const NOUN: Record<AttrKey, string> = {
  str: 'Titan',
  end: 'Ranger',
  spd: 'Sprinter',
  bld: 'Colossus',
  skl: 'Ace',
  edu: 'Scholar',
  exp: 'Specialist',
  lng: 'Polyglot',
};

const ADJ: Record<AttrKey, string> = {
  str: 'Iron',
  end: 'Tireless',
  spd: 'Swift',
  bld: 'Sculpted',
  skl: 'Deft',
  edu: 'Learned',
  exp: 'Certified',
  lng: 'Worldly',
};

export function scoreProfile(p: Profile): Sheet {
  const body = bodyMetrics(p);
  const lifts = scoreLifts(p.lifts, p.weightKg, p.sex, p.age);
  const { squat, bench, deadlift } = p.lifts;
  const total = squat && bench && deadlift ? squat + bench + deadlift : null;

  const performances: ScoredPerformance[] = [];
  for (const perf of p.sports) {
    const event = EVENT_BY_KEY[perf.event];
    if (!event) continue;
    const result = scoreEvent(event, perf.value, p.sex, p.age, p.weightKg);
    if (result) performances.push({ perf, event, result });
  }
  const byAttr = (a: string) => performances.filter((s) => s.event.attr === a).map((s) => s.result.score);

  const scores: Record<AttrKey, number | null> = {
    str: lifts.length ? lifts.reduce((a, l) => a + l.score, 0) / lifts.length : null,
    end: bestWithBreadth(byAttr('end')),
    spd: bestWithBreadth(byAttr('spd')),
    bld: buildScore(body, p.sex),
    skl: bestWithBreadth(byAttr('skl')),
    edu: p.degree === 'none' && !p.extraDegrees ? null : educationScore(p.degree, p.extraDegrees),
    exp: expertiseScore(p.certs),
    lng: languageScore(p.languages),
  };

  const attributes: Attribute[] = (Object.keys(ATTR_META) as AttrKey[]).map((key) => ({
    key,
    ...ATTR_META[key],
    score: scores[key] == null ? null : Math.round(scores[key] as number),
  }));

  const physique = blend([scores.str, scores.end, scores.spd, scores.bld, scores.skl], PHYSIQUE_WEIGHTS);
  const mind = blend([scores.edu, scores.exp, scores.lng], MIND_WEIGHTS);
  const overall = 0.65 * Math.max(physique, mind) + 0.35 * Math.min(physique, mind);
  const level = clamp(Math.floor(overall), 1, 100);

  return {
    body,
    muscleBand: muscleBand(body.ffmi, p.sex),
    lifts,
    dots: total ? dots(total, p.weightKg, p.sex) : null,
    performances,
    attributes,
    physique,
    mind,
    overall,
    level,
    progress: level >= 100 ? 1 : clamp(overall - Math.floor(overall), 0, 1),
    rank: rankFor(level),
    title: classTitle(attributes, p),
  };
}

/** "Adjective Noun" from the two strongest attributes, e.g. "Tireless Titan". */
export function classTitle(attributes: Attribute[], p: Profile): string {
  // Only attributes that stand out name the class; an ordinary build is not "Colossus".
  const ranked = attributes
    .filter((a) => (a.score ?? 0) >= 20 && (a.key !== 'bld' || (a.score ?? 0) >= 45))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  if (!ranked.length) return 'Wanderer';
  const noun = (k: AttrKey) => {
    if (k !== 'exp') return NOUN[k];
    const d = dominantDomain(p.certs);
    return d ? DOMAIN_BY_KEY[d].title : NOUN.exp;
  };
  const [first, second] = ranked;
  return second ? `${ADJ[second.key]} ${noun(first.key)}` : noun(first.key);
}
