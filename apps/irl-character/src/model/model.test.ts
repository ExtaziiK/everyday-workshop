import { describe, expect, it } from 'vitest';
import { bodyMetrics, navyBodyFat } from './body';
import { compare, normalCdf } from './compare';
import { EVENT_BY_KEY, ageFactorEndurance, ageGrade, gradeBand, scoreEvent } from './events';
import { BLANK, EXAMPLE, normalizeProfile } from './example';
import { expertiseScore, languageScore } from './mind';
import { classTitle, scoreProfile } from './scoring';
import { dots, scoreLift } from './strength';
import type { Cert, Profile } from './types';
import { formatTime, parseTime } from './util';

const cert = (tier: Cert['tier'], i: number): Cert => ({ id: `c${i}`, name: `Cert ${i}`, tier, domain: 'cloud' });

describe('time parsing', () => {
  it('reads h:mm:ss, m:ss and seconds', () => {
    expect(parseTime('2:59:30')).toBe(10770);
    expect(parseTime('44:10')).toBe(2650);
    expect(parseTime('12,34')).toBeCloseTo(12.34);
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('1::2')).toBeNull();
  });
  it('formats back', () => {
    expect(formatTime(10770)).toBe('2:59:30');
    expect(formatTime(2650)).toBe('44:10');
    expect(formatTime(9.58)).toBe('9.58');
  });
});

describe('body', () => {
  it('matches the US Navy formula', () => {
    expect(navyBodyFat('male', 180, 85, 38)).toBeCloseTo(16.1, 1);
    expect(navyBodyFat('female', 165, 70, 32)).toBeNull();
  });
  it('falls back to a BMI estimate', () => {
    const m = bodyMetrics({ ...BLANK, heightCm: 175, weightKg: 75, age: 30 });
    expect(m.bodyFatSource).toBe('bmi');
    expect(m.bodyFat).toBeGreaterThan(10);
    expect(m.bodyFat).toBeLessThan(25);
  });
  it('normalises fat-free mass index to 1.80 m', () => {
    const m = bodyMetrics({ ...BLANK, heightCm: 180, weightKg: 80, bodyFatMode: 'known', bodyFatPct: 10 });
    expect(m.ffmi).toBeCloseTo(72 / 3.24, 2);
  });
});

describe('strength', () => {
  it('computes DOTS', () => {
    expect(dots(600, 83, 'male')).toBeCloseTo(405, 0);
  });
  it('scores a body-weight bench as intermediate for a man', () => {
    const r = scoreLift('bench', 80, 80, 'male', 30)!;
    expect(r.tier).toBe('Intermediate');
    expect(r.score).toBeCloseTo(40, 0);
  });
  it('is fair across body weights', () => {
    const light = scoreLift('bench', 70, 70, 'male', 30)!;
    const heavy = scoreLift('bench', 110, 110, 'male', 30)!;
    expect(heavy.score).toBeGreaterThan(light.score);
    expect(heavy.score - light.score).toBeLessThan(15);
  });
  it('credits older lifters', () => {
    expect(scoreLift('deadlift', 150, 80, 'male', 60)!.score).toBeGreaterThan(scoreLift('deadlift', 150, 80, 'male', 30)!.score);
  });
});

describe('sports', () => {
  it('age-grades a sub-3 marathon as local class', () => {
    const ag = ageGrade(EVENT_BY_KEY.runMarathon, 3 * 3600, 'male', 30, 75)!;
    expect(ag).toBeCloseTo(0.67, 2);
    expect(gradeBand(ag)).toBe('Local class');
  });
  it('gives older runners credit', () => {
    expect(ageFactorEndurance(25)).toBe(1);
    expect(ageFactorEndurance(50)).toBeLessThan(0.92);
    const young = scoreEvent(EVENT_BY_KEY.run10k, 45 * 60, 'female', 28, 60)!;
    const older = scoreEvent(EVENT_BY_KEY.run10k, 45 * 60, 'female', 55, 60)!;
    expect(older.score).toBeGreaterThan(young.score);
  });
  it('scores FTP by watts per kilo', () => {
    const r = scoreEvent(EVENT_BY_KEY.ftp, 320, 'male', 30, 80)!;
    expect(r.ageGrade).toBeCloseTo(4 / 6.4, 3);
  });
  it('scores climbing grades with a women’s adjustment', () => {
    const m = scoreEvent(EVENT_BY_KEY.boulder, 6, 'male', 30, 70)!;
    const w = scoreEvent(EVENT_BY_KEY.boulder, 6, 'female', 30, 60)!;
    expect(w.score).toBeGreaterThan(m.score);
  });
  it('treats a lower golf handicap as better', () => {
    expect(scoreEvent(EVENT_BY_KEY.golf, 5, 'male', 40, 80)!.score).toBeGreaterThan(scoreEvent(EVENT_BY_KEY.golf, 20, 'male', 40, 80)!.score);
  });
});

describe('mind', () => {
  it('stops a pile of entry certificates from beating a few hard ones', () => {
    const many = expertiseScore(Array.from({ length: 10 }, (_, i) => cert('foundational', i)))!;
    const few = expertiseScore([0, 1, 2].map((i) => cert('professional', i)))!;
    expect(few).toBeGreaterThan(many);
    expect(expertiseScore([])).toBeNull();
  });
  it('rewards more languages, with diminishing returns', () => {
    const native = { id: 'a', name: 'French', level: 'native' } as const;
    const c1 = (id: string, name: string) => ({ id, name, level: 'C1' }) as const;
    const one = languageScore([native])!;
    const two = languageScore([native, c1('b', 'English')])!;
    const three = languageScore([native, c1('b', 'English'), c1('c', 'Spanish')])!;
    expect(two).toBeGreaterThan(one);
    expect(three - two).toBeLessThan(two - one);
  });
});

describe('sheet', () => {
  it('scores the example character', () => {
    const s = scoreProfile(EXAMPLE);
    expect(s.level).toBeGreaterThan(30);
    expect(s.level).toBeLessThan(80);
    expect(s.attributes.find((a) => a.key === 'str')!.score).toBeGreaterThan(40);
    expect(s.title.split(' ').length).toBeGreaterThanOrEqual(2);
  });
  it('gives specialists a fair physique score', () => {
    const runner: Profile = { ...BLANK, sports: [{ id: 'm', event: 'runMarathon', value: 2 * 3600 + 10 * 60 }] };
    const s = scoreProfile(runner);
    expect(s.physique).toBeGreaterThan(55);
  });
  it('names the class after the two best attributes', () => {
    const s = scoreProfile({ ...BLANK, lifts: { bench: 160, squat: 220, deadlift: 260 }, weightKg: 90 });
    expect(classTitle(s.attributes, BLANK)).toMatch(/Titan$/);
  });
  it('always reaches level 1 or more', () => {
    expect(scoreProfile({ ...BLANK, languages: [] }).level).toBeGreaterThanOrEqual(1);
  });
  it('calls a blank character a Wanderer', () => {
    expect(scoreProfile(BLANK).title).toBe('Wanderer');
  });
});

describe('comparisons', () => {
  it('has a correct normal CDF', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1)).toBeCloseTo(0.1587, 3);
  });
  it('builds world facts for the example', () => {
    const facts = compare(EXAMPLE, scoreProfile(EXAMPLE));
    const height = facts.find((f) => f.key === 'height')!;
    expect(height.headline).toMatch(/Taller than about 9\d% of men/);
    expect(facts.some((f) => f.key === 'education' && /master's/.test(f.headline))).toBe(true);
  });
});

describe('build without a measurement', () => {
  it('does not read a heavy BMI as muscle', () => {
    const heavy: Profile = { ...BLANK, age: 45, heightCm: 175, weightKg: 118 };
    const sheet = scoreProfile(heavy);
    expect(sheet.body.bodyFatSource).toBe('bmi');
    expect(sheet.attributes.find((a) => a.key === 'bld')!.score!).toBeLessThan(25);
    expect(sheet.body.muscle).toBeLessThanOrEqual(0.25);
    expect(sheet.title).not.toMatch(/Colossus|Sculpted/);
  });

  it('rewards measured lean muscle', () => {
    const lean: Profile = { ...BLANK, heightCm: 180, weightKg: 88, bodyFatMode: 'known', bodyFatPct: 11 };
    expect(scoreProfile(lean).attributes.find((a) => a.key === 'bld')!.score!).toBeGreaterThan(55);
  });
});

describe('saved data', () => {
  it('normalises partial or bad input', () => {
    expect(normalizeProfile(null)).toBeNull();
    const p = normalizeProfile({ heightCm: 190, sex: 'female', skin: 'red' })!;
    expect(p.heightCm).toBe(190);
    expect(p.sex).toBe('female');
    expect(p.skin).toBe(BLANK.skin);
    expect(p.sports).toEqual([]);
  });

  it('drops anything unusable from a hostile share link', () => {
    const p = normalizeProfile({
      name: 'x'.repeat(500),
      age: 'old',
      heightCm: 9999,
      lifts: { bench: -5, squat: 'heavy', deadlift: 200, extra: 5 },
      sports: [{ event: 'teleport', value: 1 }, { event: 'runMarathon', value: 'fast' }, { event: 'boulder', value: 99 }, { event: 'run5k', value: 1200 }, 'junk'],
      certs: [{ name: '' }, { name: 'Real one', tier: 'mythic', domain: 'magic' }, null],
      languages: [{ name: 42, level: 'Z9' }],
      degree: 'wizard',
      bodyFatMode: 'guess',
      extraDegrees: 1e9,
      __proto__: { polluted: true },
    })!;
    expect(p.name.length).toBe(40);
    expect(p.age).toBe(BLANK.age);
    expect(p.heightCm).toBe(BLANK.heightCm);
    expect(p.lifts).toEqual({ deadlift: 200 });
    expect(p.sports.map((s) => s.event)).toEqual(['run5k']);
    expect(p.certs).toHaveLength(1);
    expect(p.certs[0]).toMatchObject({ name: 'Real one', tier: 'associate', domain: 'other' });
    expect(p.languages[0]).toMatchObject({ name: '', level: 'B1' });
    expect(p.degree).toBe(BLANK.degree);
    expect(p.bodyFatMode).toBe('estimate');
    expect(p.extraDegrees).toBe(0);
    expect(Object.keys(p)).not.toContain('polluted');
    expect(() => scoreProfile(p)).not.toThrow();
  });

  it('keeps the example intact', () => {
    expect(normalizeProfile(JSON.parse(JSON.stringify(EXAMPLE)))).toEqual(EXAMPLE);
  });
});
