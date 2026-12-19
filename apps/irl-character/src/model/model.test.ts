import { describe, expect, it } from 'vitest';
import { lognormal, normal, point, probit, scoreFromShare, standing, countStanding, formatTop, upper, lower } from './stats';
import { METRICS, METRIC_BY_KEY, BAND_WEIGHTS, effectiveRatio, navyBodyFat, rankMetric } from './metrics';
import { CATEGORY_WEIGHTS, categoryScore, overallScore, scoreProfile, subScore } from './scoring';
import { TIERS, tierIndexForLevel } from './tiers';
import { DEFAULT_LOOK, EXAMPLE, LIMITS, blankProfile, migrateV1, nearestSkin, normalizeProfile } from './profile';
import { decodeShare, encodeShare } from './share';
import type { Profile } from './types';
import { ARMORS, WEAPONS, resolveArmor, resolveWeapon, tierIndex } from '../sprite/gear';
import { EYE_STYLES, HAIR_STYLES, SUIT_STYLES } from '../sprite/art';
import { EYE_COLORS, HAIR_COLORS, SKINS, SUIT_COLORS } from '../sprite/palette';
import { renderSprite } from '../sprite/render';
import { H, W } from '../sprite/layer';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const withBody = (body: Partial<Profile['body']>, base: Profile = EXAMPLE): Profile => ({ ...clone(base), body: { ...clone(base.body), ...body } });
const withSpirit = (spirit: Partial<Profile['spirit']>, base: Profile = EXAMPLE): Profile => ({ ...clone(base), spirit: { ...clone(base.spirit), ...spirit } });
const top = (p: Profile, key: string, scope: 'world' | 'age' = 'world') => scoreProfile(p, scope).metrics[key]?.top;

describe('stats', () => {
  it('normal tails and probit agree', () => {
    expect(upper(0)).toBeCloseTo(0.5, 7);
    expect(upper(1.959964)).toBeCloseTo(0.025, 5);
    expect(lower(-1)).toBeCloseTo(0.158655, 5);
    for (const p of [0.001, 0.02, 0.3, 0.5, 0.77, 0.999]) expect(lower(probit(p))).toBeCloseTo(p, 6);
  });

  it('standing counts ties and both directions', () => {
    const d = [normal(100, 15)];
    expect(standing(d, 100, 'higher').top).toBeCloseTo(0.5, 6);
    expect(standing(d, 130, 'higher').top).toBeCloseTo(0.02275, 4);
    expect(standing(d, 70, 'lower').top).toBeCloseTo(0.02275, 4);
    const withNone = [point(0, 0.4), lognormal(10, 0.5, 0.6)];
    const zero = countStanding(withNone, 0);
    expect(zero.top).toBeCloseTo(1, 6);
    expect(zero.mid).toBeCloseTo(0.8, 6);
  });

  it('score is 50 at the median and rises with rarer results', () => {
    expect(scoreFromShare(0.5)).toBeCloseTo(50, 6);
    expect(scoreFromShare(0.16)).toBeGreaterThan(62);
    expect(scoreFromShare(0.001)).toBeGreaterThan(scoreFromShare(0.01));
    expect(scoreFromShare(0)).toBeLessThanOrEqual(100);
    expect(scoreFromShare(1)).toBeGreaterThanOrEqual(0);
  });

  it('formats the top share without false precision', () => {
    expect(formatTop(0.5)).toBe('Top 50%');
    expect(formatTop(1)).toBe('Top 100%');
    expect(formatTop(0.0146)).toBe('Top 1%');
    expect(formatTop(0.0099)).toBe('Top 1%');
    expect(formatTop(0.004)).toBe('Top 0.4%');
    expect(formatTop(0.00095)).toBe('Top 0.1%');
    expect(formatTop(0.00045)).toBe('Top 0.04%');
    expect(formatTop(0.0000001)).toBe('Top 0.01%');
    expect(formatTop(Number.NaN)).toBe('');
  });
});

describe('metrics', () => {
  it('band weights add up to one', () => {
    expect(BAND_WEIGHTS.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it('every metric has a method note with a source', () => {
    for (const m of METRICS) {
      expect(m.method.population.length, m.key).toBeGreaterThan(3);
      expect(m.method.model.length, m.key).toBeGreaterThan(10);
      expect(m.method.sources.length, m.key).toBeGreaterThan(0);
    }
  });

  it('heavier lifts rank higher, scaled for body weight', () => {
    const tops = [60, 100, 140].map((kg) => top(withBody({ bench: kg }), 'bench')!);
    expect(tops[0]).toBeGreaterThan(tops[1]);
    expect(tops[1]).toBeGreaterThan(tops[2]);
    // The same weight means more for a lighter lifter...
    expect(effectiveRatio(100, 60, 'male')).toBeGreaterThan(effectiveRatio(100, 80, 'male'));
    // ...but the same body-weight multiple means more for a heavier one (strength grows with weight^(2/3)).
    expect(effectiveRatio(80, 60, 'male')).toBeLessThan(effectiveRatio(106.7, 80, 'male'));
    expect(effectiveRatio(80, 80, 'male')).toBeCloseTo(1, 9);
  });

  it('faster races rank higher', () => {
    const tops = [30 * 60, 24 * 60, 18 * 60].map((s) => top(withBody({ run5k: s }), 'run5k')!);
    expect(tops[0]).toBeGreaterThan(tops[1]);
    expect(tops[1]).toBeGreaterThan(tops[2]);
    expect(tops[2]).toBeLessThan(0.01);
  });

  it('a sub-3-hour marathon is rare', () => {
    expect(top(withBody({ runMarathon: 2 * 3600 + 59 * 60 }), 'runMarathon')!).toBeLessThan(0.002);
  });

  it('counts rank higher with more reps, books and languages', () => {
    const push = [5, 20, 50].map((n) => top(withBody({ pushups: n }), 'pushups')!);
    expect(push[0]).toBeGreaterThan(push[1]);
    expect(push[1]).toBeGreaterThan(push[2]);
    const books = [0, 5, 50].map((n) => top(withSpirit({ books: n }), 'books')!);
    expect(books[0]).toBeCloseTo(1, 6);
    expect(books[1]).toBeGreaterThan(books[2]);
    const langs = (levels: Array<'native' | 'C1' | 'B1'>) => top(withSpirit({ languages: levels.map((level, i) => ({ id: `l${i}`, name: `L${i}`, level })) }), 'languages')!;
    expect(langs(['native'])).toBeCloseTo(1, 6);
    expect(langs(['native', 'C1'])).toBeGreaterThan(langs(['native', 'C1', 'C1']));
  });

  it('chess ratings convert between sites in the right direction', () => {
    const at = (chessRating: number, chessPlatform: Profile['spirit']['chessPlatform']) => top(withSpirit({ chessRating, chessPlatform }), 'chess')!;
    expect(at(1500, 'lichess-rapid')).toBeGreaterThan(at(1500, 'chesscom-rapid'));
    expect(at(800, 'chesscom-rapid')).toBeGreaterThan(at(1800, 'chesscom-rapid'));
  });

  it('a median result sits near the middle of its own age group', () => {
    const p = withBody({ grip: 40 }, { ...clone(EXAMPLE), age: 35 });
    expect(top(p, 'grip', 'age')!).toBeCloseTo(0.5, 2);
    const v = withBody({ vo2max: 42.4 }, { ...clone(EXAMPLE), age: 35 });
    expect(top(v, 'vo2max', 'age')!).toBeCloseTo(0.5, 2);
  });

  it('body fat needs a measurement, and leaner ranks higher', () => {
    const none = withBody({ bodyFatMode: 'none', bodyFatPct: undefined });
    expect(scoreProfile(none).metrics.bodyFat).toBeUndefined();
    expect(scoreProfile(none).metrics.ffmi).toBeUndefined();
    expect(top(withBody({ bodyFatPct: 12 }), 'bodyFat')!).toBeLessThan(top(withBody({ bodyFatPct: 25 }), 'bodyFat')!);
    const navy = navyBodyFat('male', 180, 85, 38);
    expect(navy).not.toBeNull();
    expect(navy!).toBeGreaterThan(10);
    expect(navy!).toBeLessThan(25);
  });

  it('height is shown but not scored', () => {
    const s = scoreProfile(EXAMPLE);
    expect(s.metrics.height.scored).toBe(false);
    expect(s.subs.physique.best).not.toBe('height');
    const tall = scoreProfile({ ...clone(EXAMPLE), heightCm: 200, body: { ...clone(EXAMPLE.body), bodyFatMode: 'none' } });
    const short = scoreProfile({ ...clone(EXAMPLE), heightCm: 160, body: { ...clone(EXAMPLE.body), bodyFatMode: 'none' } });
    expect(tall.overall).toBeCloseTo(short.overall, 9);
  });

  it('world scope mixes the age bands', () => {
    const m = METRIC_BY_KEY.grip;
    const young = rankMetric(m, 45, { ...clone(EXAMPLE), age: 25 }, 'age').top;
    const old = rankMetric(m, 45, { ...clone(EXAMPLE), age: 75 }, 'age').top;
    const world = rankMetric(m, 45, clone(EXAMPLE), 'world').top;
    expect(world).toBeLessThan(young);
    expect(world).toBeGreaterThan(old);
  });
});

describe('scoring', () => {
  it('weights are complete and ordered', () => {
    expect(CATEGORY_WEIGHTS.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(categoryScore([50, 50, 50, 50, 50])).toBeCloseTo(50, 6);
    expect(categoryScore([80, null, null, null, null])).toBeCloseTo(80 * CATEGORY_WEIGHTS[0], 6);
  });

  it('a subcategory never scores below its best metric', () => {
    expect(subScore([])).toBeNull();
    expect(subScore([70])).toBe(70);
    expect(subScore([70, 30, 20])).toBe(70);
    expect(subScore([70, 70, 70])!).toBeGreaterThan(70);
    expect(subScore([70, 100, 100, 100, 100])!).toBeLessThanOrEqual(100);
  });

  it('the stronger side counts more', () => {
    expect(overallScore(80, 40)).toBeCloseTo(64, 6);
    expect(overallScore(40, 80)).toBeCloseTo(64, 6);
  });

  it('tiers start at level 1 and climb', () => {
    expect(TIERS[0].min).toBe(1);
    for (let i = 1; i < TIERS.length; i++) expect(TIERS[i].min).toBeGreaterThan(TIERS[i - 1].min);
    expect(tierIndexForLevel(1)).toBe(0);
    expect(tierIndexForLevel(TIERS[3].min)).toBe(3);
    expect(tierIndexForLevel(99)).toBe(TIERS.length - 1);
  });

  it('the example lands in the Expert tier as a Ranger', () => {
    const s = scoreProfile(EXAMPLE);
    expect(s.tier.key).toBe('expert');
    expect(s.level).toBeGreaterThanOrEqual(67);
    expect(s.level).toBeLessThan(75);
    expect(s.title.split('-')).toContain('Ranger');
    expect(s.filled).toBeGreaterThanOrEqual(8);
  });

  it('a blank character is a level 1 Wanderer', () => {
    const s = scoreProfile(blankProfile());
    expect(s.level).toBe(1);
    expect(s.filled).toBe(0);
    expect(s.title).toBe('Wanderer');
    expect(s.body).toBe(0);
    expect(s.spirit).toBe(0);
  });
});

describe('profiles', () => {
  it('the example and a blank profile survive a round trip unchanged', () => {
    expect(normalizeProfile(clone(EXAMPLE))).toEqual(EXAMPLE);
    const blank = blankProfile();
    expect(normalizeProfile(clone(blank))).toEqual(blank);
  });

  it('rejects things that are not profiles', () => {
    for (const bad of [null, undefined, 3, 'x', [], [EXAMPLE], { v: 3 }, { hello: 1 }]) expect(normalizeProfile(bad)).toBeNull();
  });

  it('drops hostile or out-of-range values', () => {
    const raw = {
      v: 2,
      name: 'A'.repeat(500) + '\u0007',
      sex: 'robot',
      age: 1e9,
      heightCm: 'tall',
      weightKg: Number.NaN,
      look: { skin: 99, hair: '__proto__', hairColor: -1, eyes: 'constructor', eyeColor: 1.5, suit: 'toString', suitColor: '2', build: 'huge', armor: 'hacked', weapon: 'none' },
      body: { bench: -5, squat: 9999, deadlift: '200', run5k: 60, pushups: 12.6, bodyFatMode: 'magic', bodyFatPct: 2 },
      spirit: {
        degree: 'wizard',
        extraDegrees: 50,
        certs: [...Array.from({ length: 100 }, (_, i) => ({ id: `c${i}`, name: 'X', tier: 'legendary', domain: 'moon' })), 'oops'],
        languages: [{ id: '<script>', name: 7, level: 'Z9' }],
        books: -1,
        chessPlatform: 'go',
        chessRating: 99999,
      },
    };
    const p = normalizeProfile(raw)!;
    expect(p.name.length).toBe(40);
    expect(p.sex).toBe('male');
    expect(p.age).toBe(30);
    expect(p.heightCm).toBe(175);
    expect(p.weightKg).toBe(75);
    expect(p.look).toEqual({ ...DEFAULT_LOOK, weapon: 'none' });
    expect(p.body).toEqual({ bodyFatMode: 'none', pushups: 13 });
    expect(p.spirit.degree).toBeUndefined();
    expect(p.spirit.extraDegrees).toBe(0);
    expect(p.spirit.certs.length).toBe(60);
    expect(p.spirit.certs[0]).toMatchObject({ tier: 'associate', domain: 'other' });
    expect(p.spirit.languages[0].id).not.toBe('<script>');
    expect(p.spirit.languages[0]).toMatchObject({ name: '', level: 'B1' });
    expect(p.spirit.books).toBeUndefined();
    expect(p.spirit.chessPlatform).toBe('chesscom-rapid');
    expect(p.spirit.chessRating).toBeUndefined();
  });

  it('keeps every look option the pickers offer', () => {
    const look = {
      skin: SKINS.length - 1,
      build: 'broad',
      hair: HAIR_STYLES.at(-1)!.key,
      hairColor: HAIR_COLORS.length - 1,
      eyes: EYE_STYLES.at(-1)!.key,
      eyeColor: EYE_COLORS.length - 1,
      suit: SUIT_STYLES.at(-1)!.key,
      suitColor: SUIT_COLORS.length - 1,
      armor: ARMORS.at(-1)!.id,
      weapon: WEAPONS.at(-1)!.id,
    };
    expect(normalizeProfile({ ...clone(EXAMPLE), look })!.look).toEqual(look);
  });

  it('converts first-version saves', () => {
    const v1 = {
      name: 'Sam',
      sex: 'female',
      age: 41,
      heightCm: 168,
      weightKg: 61,
      bodyFatMode: 'estimate',
      skin: '#4a2f20',
      lifts: { bench: 55, squat: 90, deadlift: 115, pullups: 4 },
      sports: [
        { id: 'a', event: 'runMarathon', value: 4 * 3600 },
        { id: 'b', event: 'runMarathon', value: 3 * 3600 + 50 * 60 },
        { id: 'c', event: 'ftp', value: 190 },
        { id: 'd', event: 'boulder', value: 4 },
        { id: 'e', event: 'run5k', value: 5 },
      ],
      degree: 'doctorate',
      extraDegrees: 1,
      certs: [{ id: 'x', name: 'PMP', tier: 'professional', domain: 'project' }],
      languages: [{ id: 'l', name: 'Polish', level: 'native' }],
    };
    const p = normalizeProfile(v1)!;
    expect(p.v).toBe(2);
    expect(p).toMatchObject({ name: 'Sam', sex: 'female', age: 41, heightCm: 168, weightKg: 61 });
    expect(p.look.skin).toBe(SKINS.length - 1);
    expect(p.body).toEqual({ bench: 55, squat: 90, deadlift: 115, pullups: 4, runMarathon: 3 * 3600 + 50 * 60, ftp: 190, bodyFatMode: 'none' });
    expect(p.spirit).toMatchObject({ degree: 'doctorate', extraDegrees: 1 });
    expect(p.spirit.certs).toHaveLength(1);
    expect(p.spirit.languages[0].name).toBe('Polish');
    expect(migrateV1({}).body).toEqual({ bodyFatMode: 'none' });
    expect(nearestSkin('#e2b48c')).toBe(1);
    expect(nearestSkin('nope')).toBe(DEFAULT_LOOK.skin);
  });

  it('limits leave room for world records', () => {
    expect(LIMITS.runMarathon.min).toBeLessThan(2 * 3600 + 35);
    expect(LIMITS.run5k.min).toBeLessThan(12 * 60 + 35);
    expect(LIMITS.deadlift.max).toBeGreaterThan(501);
  });
});

describe('share links', () => {
  it('round-trips a profile through the link', () => {
    const link = encodeShare(EXAMPLE);
    expect(link).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeShare('#' + link)).toEqual(EXAMPLE);
  });

  it('keeps non-Latin names intact', () => {
    const p = { ...clone(EXAMPLE), name: 'Zoë 李' };
    expect(decodeShare(encodeShare(p))!.name).toBe('Zoë 李');
  });

  it('ignores anything that is not a profile link', () => {
    const broken = btoa('{"v":2,"name":').replace(/=+$/, '').padEnd(32, 'A');
    for (const bad of ['', '#', '#top', '#abc', '#' + 'a'.repeat(30), '#' + '%%%'.repeat(10), '#' + broken]) expect(decodeShare(bad)).toBeNull();
  });
});

describe('gear', () => {
  it('each tier has one warrior and one mage armour, and a sword, staff and heavy weapon', () => {
    TIERS.forEach((t) => {
      expect(ARMORS.filter((a) => a.tier === t.key).map((a) => a.line).sort()).toEqual(['mage', 'warrior']);
      expect(WEAPONS.filter((w) => w.tier === t.key).map((w) => w.kind).sort()).toEqual(['heavy', 'staff', 'sword']);
    });
    expect(new Set([...ARMORS.map((a) => a.id), ...WEAPONS.map((w) => w.id)]).size).toBe(ARMORS.length + WEAPONS.length);
  });

  it('locked choices fall back to the best unlocked item of the same kind', () => {
    expect(resolveArmor('auto', 0)!.id).toBe('padded');
    expect(resolveArmor('auto', 5)!.id).toBe('celestial');
    expect(resolveArmor('plate', 1)!.id).toBe('leather');
    expect(resolveArmor('runerobe', 2)!.id).toBe('battlerobe');
    expect(resolveArmor('plate', 3)!.id).toBe('plate');
    expect(resolveArmor('none', 5)).toBeNull();
    expect(resolveArmor('unknown', 2)!.line).toBe('warrior');
    expect(resolveWeapon('thunder', 5)!.id).toBe('thunder');
    expect(resolveWeapon('thunder', 2)!.id).toBe('warhammer');
    expect(resolveWeapon('auto', 0)!.kind).toBe('sword');
    expect(resolveWeapon('none', 5)).toBeNull();
    for (const a of ARMORS) expect(tierIndex(resolveArmor(a.id, 0)!.tier)).toBe(0);
  });
});

describe('sprite', () => {
  it('art maps are rectangular and use known symbols', () => {
    for (const h of HAIR_STYLES) {
      for (const part of [h.front, h.back]) {
        if (!part) continue;
        const width = part.map[0].length;
        part.map.forEach((row, i) => {
          expect(row.length, `${h.key} row ${i}`).toBe(width);
          expect(row).toMatch(/^[.#hdDbsr]+$/);
        });
      }
    }
    for (const e of EYE_STYLES) for (const side of [e.left, e.right]) side.map.forEach((row) => expect(row.length, e.key).toBe(side.map[0].length));
  });

  it('every armour and weapon draws inside the canvas, still and animated', () => {
    for (const a of ARMORS) {
      for (const w of WEAPONS) {
        for (const t of [0, 1234]) {
          const { layer, armor, weapon } = renderSprite({ look: { ...DEFAULT_LOOK, armor: a.id, weapon: w.id }, unlocked: 5, t, motion: t > 0 });
          expect(armor!.id).toBe(a.id);
          expect(weapon!.id).toBe(w.id);
          for (let i = 0; i < W; i++) {
            expect(layer.has(i, H - 1), `${a.id}+${w.id} bottom`).toBe(false);
            expect(layer.has(0, i), `${a.id}+${w.id} left`).toBe(false);
            expect(layer.has(W - 1, i), `${a.id}+${w.id} right`).toBe(false);
          }
        }
      }
    }
  });

  it('draws every look option', () => {
    for (const hair of HAIR_STYLES)
      for (const eyes of EYE_STYLES)
        for (const build of ['slim', 'regular', 'broad'] as const) {
          const { layer } = renderSprite({ look: { ...DEFAULT_LOOK, hair: hair.key, eyes: eyes.key, build }, unlocked: 0 });
          let n = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layer.has(x, y)) n++;
          expect(n).toBeGreaterThan(600);
        }
  });
});
