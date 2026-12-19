import type { TierKey } from '../model/tiers';
import { TIERS } from '../model/tiers';
import type { Body } from './body';
import { paintRuns, type Layer, type Run } from './layer';
import { MAT, mix, type Ramp } from './palette';

/** Everything an item needs to draw itself. */
export interface PaintCtx {
  B: Body;
  /** Behind the body (capes, wings, long hair). */
  back: Layer;
  body: Layer;
  /** Over the hair (crowns, circlets). */
  headgear: Layer;
  /** Glows and sparkles, drawn last without outline. */
  fx: Layer;
  /** Time in ms, for small animations. */
  t: number;
  /** Head bob, 0 or 1 px. */
  dy: number;
  motion: boolean;
}

export type ArmorLine = 'warrior' | 'mage';
export type WeaponKind = 'sword' | 'staff' | 'heavy';

export interface ArmorDef {
  id: string;
  name: string;
  tier: TierKey;
  line: ArmorLine;
  paint: (c: PaintCtx) => void;
  /** Extras drawn by the renderer. */
  halo?: boolean;
  aura?: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  tier: TierKey;
  kind: WeaponKind;
  paint: (c: PaintCtx, layer: Layer) => void;
}

export const tierIndex = (k: TierKey) => TIERS.findIndex((t) => t.key === k);

/* ------------------------------------------------------------------------------------------ */
/* Armour helpers                                                                              */
/* ------------------------------------------------------------------------------------------ */

type Pattern = (x: number, y: number, run: Run, r: Ramp) => string | null;

const cyl: Pattern = (x, _y, run, r) => {
  const len = run.x1 - run.x0 + 1;
  if (x === run.x0 && len >= 3) return r[0];
  if (x === run.x1) return r[2];
  if (x === run.x1 - 1 && len >= 6) return r[2];
  return r[1];
};

const quilt: Pattern = (x, y, run, r) => ((y - 31) % 3 === 2 || x === 29 || x === 34 ? r[2] : cyl(x, y, run, r));

const chain: Pattern = (x, y, run, r) => {
  if (x === run.x0) return r[0];
  if (x === run.x1) return r[3];
  return (x + y) % 2 === 0 ? r[1] : r[2];
};

const leather: Pattern = (x, y, run, r) => (x === 31 && y % 2 === 0 ? r[3] : cyl(x, y, run, r));

const plate: Pattern = (x, y, run, r) => {
  if (y <= 36) {
    if (x === 31) return r[0];
    if (x === 32) return r[2];
    if (y === 36) return r[2];
    return cyl(x, y, run, r);
  }
  return (y - 37) % 2 === 0 ? r[2] : cyl(x, y, run, r);
};

const folds: Pattern = (x, y, run, r) => ((x - 32) % 4 === 0 && x !== run.x0 && x !== run.x1 && y > 33 ? r[2] : cyl(x, y, run, r));

function torso(c: PaintCtx, r: Ramp, p: Pattern = cyl) {
  paintRuns(c.body, c.B.torso, (x, y, run) => p(x, y, run, r));
}

function sleeves(c: PaintCtx, r: Ramp, parts: Array<'upper' | 'fore' | 'hand'>, p: Pattern = cyl) {
  for (const arm of [c.B.armL, c.B.armR]) for (const part of parts) paintRuns(c.body, arm[part], (x, y, run) => p(x, y, run, r));
}

function legs(c: PaintCtx, r: Ramp, parts: Array<'thigh' | 'shin' | 'hips'>, p: Pattern = cyl) {
  const runs: Run[] = [];
  if (parts.includes('hips')) runs.push(...c.B.hips);
  if (parts.includes('thigh')) runs.push(...c.B.thighL, ...c.B.thighR);
  if (parts.includes('shin')) runs.push(...c.B.shinL, ...c.B.shinR);
  paintRuns(c.body, runs, (x, y, run) => p(x, y, run, r));
}

export function boots(c: PaintCtx, r: Ramp) {
  for (const runs of [c.B.bootL, c.B.bootR]) {
    paintRuns(c.body, runs, (x, y, run) => (y === 55 ? r[3] : y === 52 ? r[0] : cyl(x, y, run, r)));
  }
}

export function belt(c: PaintCtx, r: Ramp, buckle?: string, y = 40) {
  const run = c.B.torso.find((t) => t.y === y) ?? c.B.torso[c.B.torso.length - 1];
  for (let x = run.x0; x <= run.x1; x++) c.body.set(x, y, x === run.x0 ? r[1] : x === run.x1 ? r[3] : r[2]);
  if (buckle) {
    c.body.set(31, y, buckle);
    c.body.set(32, y, buckle);
  }
}

/** A robe or coat skirt from the hips down to `bottom`, flaring out. With `split` the front opens. */
export function skirt(c: PaintCtx, r: Ramp, bottom: number, flare: number, opts: { split?: boolean; trim?: string; pattern?: Pattern } = {}) {
  const runs: Run[] = [];
  const h = c.B.hipHalf;
  for (let y = 41; y <= bottom; y++) {
    const half = h + Math.round(((y - 41) * flare) / Math.max(1, bottom - 41));
    runs.push({ y, x0: 32 - half, x1: 31 + half });
  }
  const p = opts.pattern ?? folds;
  paintRuns(c.body, runs, (x, y, run) => {
    if (opts.split && y >= 45 && (x === 31 || x === 32)) return null;
    if (y === bottom) return opts.trim ?? r[3];
    return p(x, y, run, r);
  });
  if (opts.split) for (let y = 45; y <= bottom; y++) {
    if (y >= 44 && y <= 51) {
      c.body.clear(31, y);
      c.body.clear(32, y);
    }
  }
}

const PAULDRON_LARGE = ['..1111.', '.122222', '1222223', '2222233', '.33333.'];
const PAULDRON_SMALL = ['.111.', '12223', '.333.'];
const PAULDRON_ROYAL = ['..aaaa..', '.a11111a', 'a1222222', '12222223', '22222233', '.bbbbbb.'];

function pauldrons(c: PaintCtx, kind: 'large' | 'small' | 'royal', r: Ramp, trim: Ramp = r, gem?: string) {
  const map = kind === 'large' ? PAULDRON_LARGE : kind === 'small' ? PAULDRON_SMALL : PAULDRON_ROYAL;
  const w = map[0].length;
  const s = c.B.shoulderHalf;
  const x0 = kind === 'small' ? 32 - s - 4 : kind === 'large' ? 32 - s - 5 : 32 - s - 6;
  const y0 = kind === 'small' ? 31 : 30;
  const pal = { '1': r[0], '2': r[1], '3': r[2], '4': r[3], a: trim[1], b: trim[2], j: gem };
  c.body.stamp(map, x0, y0, pal);
  c.body.stamp(map, 63 - (x0 + w - 1), y0, pal, true);
  if (gem) {
    c.body.set(x0 + 3, y0 + 2, gem);
    c.body.set(63 - (x0 + 3), y0 + 2, gem);
  }
}

function collar(c: PaintCtx, r: Ramp, high = false) {
  for (let x = 28; x <= 35; x++) c.body.set(x, 31, x < 30 ? r[0] : x > 33 ? r[2] : r[1]);
  if (high) for (let x = 29; x <= 34; x++) c.body.set(x, 30, x === 29 ? r[0] : x === 34 ? r[2] : r[1]);
}

function centerTrim(c: PaintCtx, col: string, from = 32, to = 40) {
  for (let y = from; y <= to; y++) {
    c.body.set(31, y, col);
    c.body.set(32, y, mix(col, '#000000', 0.18));
  }
}

function cape(c: PaintCtx, r: Ramp, trim?: string) {
  const s = c.B.shoulderHalf;
  const wave = c.motion && Math.floor(c.t / 600) % 2 === 1;
  const runs: Run[] = [];
  for (let y = 31; y <= 54; y++) {
    const half = s + 2 + Math.floor((y - 31) / 4);
    runs.push({ y, x0: 32 - half, x1: 31 + half });
  }
  paintRuns(c.back, runs, (x, y, run) => {
    if (y === 54) {
      const notch = ((x + (wave ? 1 : 0)) % 4) === 0;
      if (notch) return null;
      return trim ?? r[3];
    }
    if (x === run.x0) return r[0];
    if (x === run.x1) return r[3];
    if ((x - 32 + (wave && y > 46 ? 1 : 0)) % 5 === 0) return r[2];
    return r[1];
  });
  if (trim) paintRuns(c.back, runs.filter((run) => run.y === 53), () => trim);
}

function wings(c: PaintCtx, r: Ramp, tip: Ramp) {
  const flap = c.motion && Math.floor(c.t / 700) % 2 === 1 ? 1 : 0;
  for (const side of [-1, 1]) {
    const X = (x: number) => (side < 0 ? x : 63 - x);
    // Feathers hang from the leading edge, the outer ones longest and slanting outwards.
    for (let i = 6; i >= 0; i--) {
      const fx0 = 23 - 2 * i;
      const top = 27 - Math.round(i * 2.1) - flap;
      const len = 9 + Math.round(i * 1.7);
      for (let k = 0; k < len; k++) {
        const y = top + k;
        // The outermost tip stays 5 px from the edge so the outline and aura fit on the canvas.
        const x = fx0 - Math.floor((k * i) / 18);
        const rr = k >= len - 2 ? tip : r;
        c.back.set(X(x), y, side < 0 ? rr[0] : rr[1]);
        c.back.set(X(x + 1), y, rr[1]);
        c.back.set(X(x + 2), y, side < 0 ? rr[2] : rr[0]);
      }
    }
    // Small coverts along the top edge.
    for (let i = 0; i <= 15; i++) {
      const x = 23 - i;
      const y = 25 - Math.round(i * 1.0) - flap;
      for (let k = 0; k < 4; k++) c.back.set(X(x), y + k, k < 2 ? r[0] : r[1]);
    }
  }
}

function runeDots(c: PaintCtx, pts: Array<[number, number]>, col: string) {
  const glow = c.motion ? 0.45 + 0.35 * Math.sin(c.t / 380) : 0.6;
  for (const [x, y] of pts) {
    c.body.set(x, y, col);
    c.fx.set(x, y, '#ffffff', glow * 0.5);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (!c.fx.has(x + dx, y + dy)) c.fx.set(x + dx, y + dy, col, glow * 0.35);
  }
}

function crown(c: PaintCtx, r: Ramp, gem: string) {
  const map = ['1..1..1..1', '21.1221.12', '2222j22222', '3333333333'];
  c.headgear.stamp(map, 27, 8 + c.dy, { '1': r[0], '2': r[1], '3': r[2], j: gem });
}

function circlet(c: PaintCtx, r: Ramp, gem: string) {
  for (let x = 24; x <= 39; x++) c.headgear.set(x, 17 + c.dy, x < 28 ? r[0] : x > 35 ? r[2] : r[1]);
  c.headgear.set(31, 17 + c.dy, gem);
  c.headgear.set(32, 17 + c.dy, gem);
  c.headgear.set(31, 16 + c.dy, r[0]);
  c.headgear.set(32, 16 + c.dy, r[1]);
}

/* ------------------------------------------------------------------------------------------ */
/* Armour                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export const ARMORS: ArmorDef[] = [
  {
    id: 'padded',
    name: 'Padded vest',
    tier: 'novice',
    line: 'warrior',
    paint: (c) => {
      torso(c, MAT.cloth, quilt);
      belt(c, MAT.rope);
      boots(c, MAT.leather);
    },
  },
  {
    id: 'apprentice',
    name: 'Apprentice robe',
    tier: 'novice',
    line: 'mage',
    paint: (c) => {
      torso(c, MAT.moss);
      sleeves(c, MAT.moss, ['upper', 'fore']);
      skirt(c, MAT.moss, 51, 2);
      belt(c, MAT.rope);
      collar(c, MAT.linen);
      boots(c, MAT.leather);
    },
  },
  {
    id: 'leather',
    name: 'Leather armor',
    tier: 'intermediate',
    line: 'warrior',
    paint: (c) => {
      torso(c, MAT.leather, leather);
      // Chest strap.
      for (let y = 31; y <= 40; y++) {
        const x = 26 + Math.round((y - 31) * 1.1);
        c.body.set(x, y, MAT.darkleather[1]);
        c.body.set(x + 1, y, MAT.darkleather[2]);
      }
      sleeves(c, MAT.darkleather, ['fore']);
      pauldrons(c, 'small', MAT.darkleather);
      belt(c, MAT.darkleather, MAT.gold[1]);
      boots(c, MAT.leather);
    },
  },
  {
    id: 'traveler',
    name: "Traveler's coat",
    tier: 'intermediate',
    line: 'mage',
    paint: (c) => {
      torso(c, MAT.teal);
      sleeves(c, MAT.teal, ['upper', 'fore']);
      skirt(c, MAT.teal, 49, 2, { split: true });
      collar(c, MAT.linen, true);
      for (const y of [33, 35, 37]) c.body.set(32, y, MAT.gold[1]);
      belt(c, MAT.darkleather, MAT.gold[1]);
      boots(c, MAT.darkleather);
    },
  },
  {
    id: 'chainmail',
    name: 'Chainmail',
    tier: 'veteran',
    line: 'warrior',
    paint: (c) => {
      torso(c, MAT.iron, chain);
      sleeves(c, MAT.iron, ['upper'], chain);
      skirt(c, MAT.iron, 46, 1, { pattern: chain });
      pauldrons(c, 'small', MAT.steel);
      belt(c, MAT.leather, MAT.steel[0]);
      boots(c, MAT.iron);
    },
  },
  {
    id: 'battlerobe',
    name: 'Battle robe',
    tier: 'veteran',
    line: 'mage',
    paint: (c) => {
      torso(c, MAT.crimson);
      sleeves(c, MAT.crimson, ['upper', 'fore']);
      skirt(c, MAT.crimson, 51, 3, { trim: MAT.gold[2] });
      centerTrim(c, MAT.gold[1], 32, 50);
      pauldrons(c, 'small', MAT.steel);
      belt(c, MAT.darkleather, MAT.gold[0]);
      boots(c, MAT.darkleather);
    },
  },
  {
    id: 'plate',
    name: 'Plate armor',
    tier: 'expert',
    line: 'warrior',
    paint: (c) => {
      torso(c, MAT.steel, plate);
      sleeves(c, MAT.steel, ['fore', 'hand']);
      skirt(c, MAT.steel, 45, 1, { pattern: (x, y, run, r) => ((y - 41) % 2 === 1 ? r[2] : cyl(x, y, run, r)) });
      legs(c, MAT.steel, ['shin']);
      pauldrons(c, 'large', MAT.steel);
      belt(c, MAT.darkleather, MAT.steel[0]);
      boots(c, MAT.steel);
    },
  },
  {
    id: 'runerobe',
    name: 'Runed robe',
    tier: 'expert',
    line: 'mage',
    paint: (c) => {
      torso(c, MAT.midnight);
      sleeves(c, MAT.midnight, ['upper', 'fore']);
      skirt(c, MAT.midnight, 51, 3, { trim: MAT.silver[1] });
      collar(c, MAT.silver, true);
      centerTrim(c, MAT.silver[1], 32, 40);
      belt(c, MAT.darkleather, MAT.rune[1]);
      boots(c, MAT.darkleather);
      runeDots(
        c,
        [
          [28, 34],
          [35, 34],
          [27, 47],
          [30, 49],
          [33, 49],
          [36, 47],
        ],
        MAT.rune[1],
      );
    },
  },
  {
    id: 'royal',
    name: 'Royal plate',
    tier: 'lord',
    line: 'warrior',
    paint: (c) => {
      cape(c, MAT.royal, MAT.gold[1]);
      torso(c, MAT.gold, plate);
      sleeves(c, MAT.gold, ['fore', 'hand']);
      legs(c, MAT.gold, ['shin']);
      // Tabard.
      paintRuns(c.body, [...c.B.torso.filter((r) => r.y >= 37), ...[41, 42, 43, 44, 45, 46, 47].map((y) => ({ y, x0: 29, x1: 34 }))], (x, y) => {
        if (x < 29 || x > 34) return null;
        if (x === 29 || x === 34 || y === 47) return MAT.gold[1];
        return y % 3 === 0 ? MAT.royal[2] : MAT.royal[1];
      });
      pauldrons(c, 'royal', MAT.gold, MAT.royal, MAT.ruby[1]);
      boots(c, MAT.gold);
      crown(c, MAT.gold, MAT.ruby[1]);
    },
  },
  {
    id: 'archmage',
    name: 'Archmage robe',
    tier: 'lord',
    line: 'mage',
    paint: (c) => {
      cape(c, MAT.royal, MAT.gold[1]);
      torso(c, MAT.linen);
      sleeves(c, MAT.linen, ['upper', 'fore']);
      skirt(c, MAT.linen, 51, 3, { trim: MAT.gold[1] });
      // Red over-robe panels.
      paintRuns(c.body, c.B.torso, (x, _y, run) => (x <= run.x0 + 1 || x >= run.x1 - 1 ? MAT.royal[x <= run.x0 ? 0 : 1] : null));
      centerTrim(c, MAT.gold[1], 32, 50);
      collar(c, MAT.gold, true);
      pauldrons(c, 'small', MAT.gold);
      boots(c, MAT.royal);
      circlet(c, MAT.gold, MAT.sapphire[1]);
    },
  },
  {
    id: 'celestial',
    name: 'Celestial plate',
    tier: 'god',
    line: 'warrior',
    halo: true,
    aura: '#ffe7a3',
    paint: (c) => {
      wings(c, MAT.celestial, MAT.star);
      torso(c, MAT.celestial, plate);
      paintRuns(c.body, c.B.torso, (x, y, run) => (x === run.x0 || x === run.x1 || y === 31 ? MAT.star[2] : null));
      sleeves(c, MAT.celestial, ['fore', 'hand']);
      skirt(c, MAT.celestial, 46, 1, { trim: MAT.star[2], pattern: (x, y, run, r) => ((y - 41) % 2 === 1 ? r[2] : cyl(x, y, run, r)) });
      legs(c, MAT.celestial, ['shin']);
      pauldrons(c, 'royal', MAT.celestial, MAT.star, MAT.sky[1]);
      boots(c, MAT.celestial);
      runeDots(c, [[31, 34], [32, 34]], MAT.sky[0]);
    },
  },
  {
    id: 'astral',
    name: 'Astral vestments',
    tier: 'god',
    line: 'mage',
    halo: true,
    aura: '#bfe6ff',
    paint: (c) => {
      cape(c, MAT.midnight, MAT.star[2]);
      torso(c, MAT.midnight);
      sleeves(c, MAT.midnight, ['upper', 'fore']);
      skirt(c, MAT.midnight, 51, 4, { trim: MAT.star[2] });
      centerTrim(c, MAT.star[2], 31, 50);
      collar(c, MAT.star, true);
      pauldrons(c, 'small', MAT.star);
      boots(c, MAT.star);
      const stars: Array<[number, number]> = [
        [27, 34],
        [36, 36],
        [26, 45],
        [29, 48],
        [35, 46],
        [37, 50],
        [24, 50],
      ];
      runeDots(c, stars, '#ffffff');
      circlet(c, MAT.star, MAT.sky[0]);
    },
  },
];

export const ARMOR_BY_ID = Object.fromEntries(ARMORS.map((a) => [a.id, a])) as Record<string, ArmorDef>;

/* ------------------------------------------------------------------------------------------ */
/* Weapons. Maps use '1'-'4' main ramp, 'a'-'c' accent ramp, 'w'/'x' grip, 'j' gem, 'o' glow. */
/* Each map has an anchor: the grip pixel that sits in the hand.                                */
/* ------------------------------------------------------------------------------------------ */

interface WeaponArt {
  map: string[];
  ax: number;
  /** Either the grip row (sits in the hand) or an absolute top row. */
  ay?: number;
  top?: number;
  main: Ramp;
  accent: Ramp;
  grip: Ramp;
  gem?: string;
  glow?: string;
}

const rep = (row: string, n: number) => Array.from({ length: n }, () => row);
/** Ornament on top, then a pole down to the ground (y = 55). */
const staffMap = (top: number, head: string[], pole: string, end: string) => [...head, ...rep(pole, 55 - top - head.length), end];
/** Head on top, then a haft down to y = 46. */
const haftMap = (top: number, head: string[], haft: string, end: string) => [...head, ...rep(haft, 46 - top - head.length), end];

const SWORD_SHORT = ['..1..', '.123.', ...rep('.123.', 11), 'abbbc', '..w..', '..w..', '..x..', '..b..'];
const SWORD_LONG = ['...1...', '..123..', ...rep('..123..', 16), 'aabbbcc', '..abc..', '...w...', '...w...', '...x...', '..bjb..'];
const SWORD_RUNE = [
  '...1...',
  '..123..',
  '..123..',
  '..1o3..',
  '..123..',
  '..123..',
  '..1o3..',
  '..123..',
  '..123..',
  '..1o3..',
  '..123..',
  '..123..',
  '..1o3..',
  '..123..',
  '..123..',
  '..1o3..',
  '..123..',
  '..123..',
  'aabjbcc',
  '..abc..',
  '...w...',
  '...w...',
  '...x...',
  '..bjb..',
];
const SWORD_GRAND = ['.....1.....', '....1f2....', ...rep('...12f23...', 18), '.aabbjbbcc.', 'aab.....bcc', '.....w.....', '.....w.....', '.....x.....', '....bjb....'];

const STAFF_STICK = staffMap(13, ['.11.', '1223', '.23.'], '.wx.', '.xx.');
const STAFF_OAK = staffMap(8, ['1.....3', '12...23', '.12j23.', '..1jj3.', '..2jj3.', '...23..'], '...wx..', '...xx..');
const STAFF_CRYSTAL = staffMap(5, ['...a...', '..aab..', '.aabbc.', '.abbbc.', 'aabbbcc', '.abbbc.', '..bcc..', '..123..', '...23..'], '...wx..', '...xx..');
const STAFF_ARCANE = staffMap(3, ['...111...', '..1...3..', '.1.....3.', '.1..o..3.', '.1.ojo.3.', '.1..o..3.', '..1...3..', '...123...', '....23...', '....23...'], '....wx...', '....xx...');
const STAFF_SUN = staffMap(
  2,
  ['.....a.....', '..a..a..a..', '...abbba...', '..abbbbbc..', 'aabbbjbbbcc', '..abbbbbc..', '...abbbc...', '..a..b..c..', '.....b.....', '.....23....', '.....23....'],
  '.....wx....',
  '.....xx....',
);
const STAFF_STAR = staffMap(
  1,
  ['.....o.....', '....oao....', '..o.aba.o..', '...oabao...', 'oaaabjbaaao', '...oabao...', '..o.aba.o..', '....oao....', '.....o.....', '.....a.....', '.....23....', '.....23....'],
  '.....wx....',
  '.....xx....',
);

const AXE_HATCHET = ['...122wx', '.11222wx', '122223wx', '122233wx', '.23333wx', '...334wx', ...rep('......wx', 13), '......xx'];
const AXE_IRON = ['........wx', '...11...wx', '..1122..wx', '.112223.wx', '.1222233wx', '12222333wx', '12222333wx', '.1222333wx', '.122333.wx', '..1233..wx', '...33...wx', ...rep('........wx', 13), '........xx'];
const HAMMER_WAR = haftMap(5, ['....12...', '.1111113.', '112222233', '1aaaaaab3', '122222233', '1aaaaaab3', '122222233', '.3333334.'], '....wx...', '....xx...');
const AXE_BATTLE = haftMap(
  3,
  ['.......12......', '..11...wx...33.', '.1122..wx..233.', '11222bbwxbb2333', '12o22bbwxbb2o23', '12222bbwxbb2223', '11222bbwxbb2333', '.1122..wx..233.', '..11...wx...33.'],
  '.......wx......',
  '.......xx......',
);
const HAMMER_GREAT = haftMap(2, ['.11111111113.', '1122222222233', '1aaaaajaaaab3', '1222222222233', '1222222222233', '1aaaaajaaaab3', '.33333333334.'], '......wx.....', '......xx.....');
const HAMMER_THUNDER = haftMap(2, ['.11111111113.', '11o2222222233', '1aaaaajaaaab3', '12222o2222233', '1222222o22233', '1aaaaajaaaab3', '.33333333334.'], '......wx.....', '......xx.....');

function drawWeapon(c: PaintCtx, layer: Layer, a: WeaponArt) {
  const x0 = c.B.grip.x - a.ax;
  const y0 = a.top ?? c.B.grip.y - (a.ay ?? 0);
  const pal: Record<string, string | undefined> = {
    '1': a.main[0],
    '2': a.main[1],
    '3': a.main[2],
    '4': a.main[3],
    f: a.glow ?? a.main[2],
    a: a.accent[0],
    b: a.accent[1],
    c: a.accent[2],
    w: a.grip[1],
    x: a.grip[2],
    j: a.gem ?? a.accent[0],
    o: a.glow ?? a.main[0],
  };
  layer.stamp(a.map, x0, y0, pal);
  if (a.glow) {
    const pulse = c.motion ? 0.35 + 0.25 * Math.sin(c.t / 300) : 0.45;
    a.map.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.' || row[i] === 'w' || row[i] === 'x') continue;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const ch = a.map[j + dy]?.[i + dx];
          if ((ch === undefined || ch === '.') && !c.fx.has(x0 + i + dx, y0 + j + dy)) c.fx.set(x0 + i + dx, y0 + j + dy, a.glow, pulse);
        }
      }
    });
  }
}

const held = (art: Omit<WeaponArt, 'ax' | 'ay' | 'top'>, ax: number, ay: number) => (c: PaintCtx, l: Layer) => drawWeapon(c, l, { ...art, ax, ay });
const planted = (art: Omit<WeaponArt, 'ax' | 'ay' | 'top'>, ax: number, top: number) => (c: PaintCtx, l: Layer) => drawWeapon(c, l, { ...art, ax, top });

export const WEAPONS: WeaponDef[] = [
  { id: 'woodsword', name: 'Wooden sword', tier: 'novice', kind: 'sword', paint: held({ map: SWORD_SHORT, main: MAT.wood, accent: MAT.darkwood, grip: MAT.leather }, 2, 15) },
  { id: 'walkstick', name: 'Walking stick', tier: 'novice', kind: 'staff', paint: planted({ map: STAFF_STICK, main: MAT.wood, accent: MAT.wood, grip: MAT.wood }, 1, 13) },
  { id: 'hatchet', name: 'Hatchet', tier: 'novice', kind: 'heavy', paint: held({ map: AXE_HATCHET, main: MAT.iron, accent: MAT.iron, grip: MAT.wood }, 6, 14) },
  { id: 'ironsword', name: 'Iron sword', tier: 'intermediate', kind: 'sword', paint: held({ map: SWORD_SHORT, main: MAT.iron, accent: MAT.darkleather, grip: MAT.leather }, 2, 15) },
  { id: 'oakstaff', name: 'Oak staff', tier: 'intermediate', kind: 'staff', paint: planted({ map: STAFF_OAK, main: MAT.wood, accent: MAT.wood, grip: MAT.wood, gem: MAT.emerald[1] }, 3, 8) },
  { id: 'ironaxe', name: 'Iron axe', tier: 'intermediate', kind: 'heavy', paint: held({ map: AXE_IRON, main: MAT.iron, accent: MAT.iron, grip: MAT.wood }, 8, 19) },
  { id: 'longsword', name: 'Steel longsword', tier: 'veteran', kind: 'sword', paint: held({ map: SWORD_LONG, main: MAT.steel, accent: MAT.iron, grip: MAT.darkleather, gem: MAT.steel[0] }, 3, 21) },
  { id: 'crystalstaff', name: 'Crystal staff', tier: 'veteran', kind: 'staff', paint: planted({ map: STAFF_CRYSTAL, main: MAT.darkwood, accent: MAT.crystal, grip: MAT.darkwood, glow: MAT.crystal[1] }, 3, 5) },
  { id: 'warhammer', name: 'War hammer', tier: 'veteran', kind: 'heavy', paint: planted({ map: HAMMER_WAR, main: MAT.steel, accent: MAT.darkleather, grip: MAT.darkwood }, 4, 5) },
  { id: 'runeblade', name: 'Runeblade', tier: 'expert', kind: 'sword', paint: held({ map: SWORD_RUNE, main: MAT.darksteel, accent: MAT.darksteel, grip: MAT.darkleather, gem: MAT.rune[1], glow: MAT.rune[1] }, 3, 21) },
  { id: 'arcanestaff', name: 'Arcane staff', tier: 'expert', kind: 'staff', paint: planted({ map: STAFF_ARCANE, main: MAT.silver, accent: MAT.silver, grip: MAT.midnight, gem: MAT.sapphire[0], glow: MAT.sapphire[1] }, 4, 3) },
  { id: 'battleaxe', name: 'Battle axe', tier: 'expert', kind: 'heavy', paint: planted({ map: AXE_BATTLE, main: MAT.darksteel, accent: MAT.iron, grip: MAT.darkleather, glow: MAT.rune[1] }, 7, 3) },
  { id: 'kingsblade', name: 'Kingsblade', tier: 'lord', kind: 'sword', paint: held({ map: SWORD_GRAND, main: MAT.silver, accent: MAT.gold, grip: MAT.royal, gem: MAT.ruby[1] }, 5, 23) },
  { id: 'sunstaff', name: 'Sun staff', tier: 'lord', kind: 'staff', paint: planted({ map: STAFF_SUN, main: MAT.gold, accent: MAT.gold, grip: MAT.royal, gem: MAT.ruby[1], glow: MAT.ember[0] }, 5, 2) },
  { id: 'greathammer', name: 'Great hammer', tier: 'lord', kind: 'heavy', paint: planted({ map: HAMMER_GREAT, main: MAT.steel, accent: MAT.gold, grip: MAT.royal, gem: MAT.ruby[1] }, 6, 2) },
  { id: 'starblade', name: 'Starblade', tier: 'god', kind: 'sword', paint: held({ map: SWORD_GRAND, main: MAT.star, accent: MAT.gold, grip: MAT.sky, gem: MAT.sky[0], glow: MAT.star[0] }, 5, 23) },
  { id: 'eternity', name: 'Staff of eternity', tier: 'god', kind: 'staff', paint: planted({ map: STAFF_STAR, main: MAT.celestial, accent: MAT.star, grip: MAT.celestial, gem: '#ffffff', glow: MAT.sky[0] }, 5, 1) },
  { id: 'thunder', name: 'Thunder hammer', tier: 'god', kind: 'heavy', paint: planted({ map: HAMMER_THUNDER, main: MAT.celestial, accent: MAT.star, grip: MAT.sky, gem: MAT.sky[0], glow: MAT.lightning[2] }, 6, 2) },
];

export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w])) as Record<string, WeaponDef>;

/** What the character actually wears: the chosen item if unlocked, otherwise the best unlocked
 *  item of the same line or kind; 'auto' picks the best unlocked warrior armour and sword. */
export function resolveArmor(choice: string, unlockedTier: number): ArmorDef | null {
  if (choice === 'none') return null;
  const chosen = ARMOR_BY_ID[choice];
  const line: ArmorLine = chosen?.line ?? 'warrior';
  if (chosen && tierIndex(chosen.tier) <= unlockedTier) return chosen;
  const options = ARMORS.filter((a) => a.line === line && tierIndex(a.tier) <= unlockedTier);
  return options[options.length - 1] ?? null;
}

export function resolveWeapon(choice: string, unlockedTier: number): WeaponDef | null {
  if (choice === 'none') return null;
  const chosen = WEAPON_BY_ID[choice];
  const kind: WeaponKind = chosen?.kind ?? 'sword';
  if (chosen && tierIndex(chosen.tier) <= unlockedTier) return chosen;
  const options = WEAPONS.filter((w) => w.kind === kind && tierIndex(w.tier) <= unlockedTier);
  return options[options.length - 1] ?? null;
}

