import type { Look } from '../model/types';
import { EYES_BY_KEY, HAIR_BY_KEY, type HairStyle } from './art';
import { bodyLayout, headRuns, type Body } from './body';
import { ARMORS, WEAPONS, belt, boots, resolveArmor, resolveWeapon, skirt, type ArmorDef, type PaintCtx, type WeaponDef } from './gear';
import { H, Layer, W, fillRuns, type Run } from './layer';
import { EYE_COLORS, HAIR_COLORS, INK, MAT, SKINS, SUIT_COLORS, mix, ramp, type Ramp } from './palette';

export interface SpriteOptions {
  look: Look;
  /** Highest unlocked tier index (0 = Novice ... 5 = God). */
  unlocked: number;
  /** Milliseconds, for idle animation. */
  t?: number;
  motion?: boolean;
  /** Override the equipped items, e.g. for picker previews. */
  armor?: string;
  weapon?: string;
  shadow?: boolean;
}

export interface SpriteResult {
  layer: Layer;
  armor: ArmorDef | null;
  weapon: WeaponDef | null;
}

const DENIM = ramp('#3f5f94');
const SNEAKER: Ramp = ['#ffffff', '#ecebe6', '#c9c6bd', '#8d8a83'];

function drawSuit(c: PaintCtx, look: Look, skin: Ramp) {
  const B = c.B;
  const suit = SUIT_COLORS[look.suitColor]?.ramp ?? SUIT_COLORS[0].ramp;
  const arms = (parts: Array<'upper' | 'fore'>, r: Ramp) => {
    for (const p of parts) {
      fillRuns(c.body, B.armL[p], r, 'round');
      fillRuns(c.body, B.armR[p], r, 'round');
    }
  };
  const legsRuns: Run[] = [...B.thighL, ...B.thighR, ...B.shinL, ...B.shinR];
  fillRuns(c.body, B.neck, skin, 'flat');
  fillRuns(c.body, B.armL.hand, skin);
  fillRuns(c.body, B.armR.hand, skin);
  fillRuns(c.body, B.torso, suit);
  c.body.rect(31, 31, 2, 1, skin[2]); // neckline
  switch (look.suit) {
    case 'tee':
      arms(['upper'], suit);
      arms(['fore'], skin);
      fillRuns(c.body, [...B.hips], DENIM);
      fillRuns(c.body, legsRuns, DENIM);
      boots(c, SNEAKER);
      break;
    case 'twotone':
      arms(['upper', 'fore'], suit);
      fillRuns(c.body, [...B.hips], MAT.shadow);
      fillRuns(c.body, legsRuns, MAT.shadow);
      boots(c, MAT.darkleather);
      break;
    case 'stripe': {
      arms(['upper', 'fore'], suit);
      fillRuns(c.body, [...B.hips], suit);
      fillRuns(c.body, legsRuns, suit);
      const light = mix(suit[1], '#ffffff', 0.78);
      for (const run of B.torso.filter((r) => r.y === 34 || r.y === 35)) for (let x = run.x0; x <= run.x1; x++) c.body.set(x, run.y, run.y === 35 ? mix(light, suit[2], 0.35) : light);
      for (const arm of [B.armL, B.armR]) for (const run of arm.upper.filter((r) => r.y === 34)) for (let x = run.x0; x <= run.x1; x++) c.body.set(x, run.y, light);
      boots(c, MAT.darkleather);
      break;
    }
    case 'tunic':
      arms(['upper', 'fore'], suit);
      fillRuns(c.body, legsRuns, ramp(suit[2]));
      skirt(c, suit, 46, 1);
      belt(c, MAT.leather, MAT.gold[1]);
      boots(c, MAT.leather);
      break;
    default:
      arms(['upper', 'fore'], suit);
      fillRuns(c.body, [...B.hips], suit);
      fillRuns(c.body, legsRuns, suit);
      boots(c, MAT.darkleather);
  }
}

function hairColor(style: HairStyle, ch: string, x: number, y: number, layer: string[][] | null, r: Ramp, map: string[], i: number, j: number): string | null {
  switch (ch) {
    case 'h':
      return r[0];
    case 'd':
      return r[2];
    case 'D':
      return r[3];
    case 'b':
      return r[1];
    case 'r':
      return '#d8434b';
    case '#': {
      const below = map[j + 1]?.[i];
      const above = map[j - 1]?.[i];
      const bottom = below === undefined || below === '.' || below === 's';
      const right = x >= 37;
      if (style.curly && (x + 2 * y) % 5 === 0) return bottom || right ? r[3] : r[2];
      if (bottom && right) return r[3];
      if (bottom || right) return r[2];
      if ((above === undefined || above === '.') && x >= 24 && x <= 30) return r[0];
      return r[1];
    }
    default:
      void layer;
      return null;
  }
}

function drawHairPart(layer: Layer, style: HairStyle, part: 'front' | 'back', r: Ramp, skin: Ramp, dy: number) {
  const art = style[part];
  if (!art) return;
  art.map.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      const x = art.x + i;
      const y = art.y + j + dy;
      if (ch === 's') {
        if ((x + y) % 2 === 0) layer.set(x, y, mix(skin[2], r[3], 0.55));
        else layer.set(x, y, mix(skin[1], r[2], 0.35));
        continue;
      }
      const col = hairColor(style, ch, x, y, null, part === 'back' ? ([r[1], r[2], r[2], r[3]] as Ramp) : r, art.map, i, j);
      if (col) layer.set(x, y, col);
    }
  });
}

function drawHead(head: Layer, look: Look, dy: number, blink: boolean) {
  const skinDef = SKINS[look.skin] ?? SKINS[1];
  const s = skinDef.ramp;
  const runs = headRuns(dy);
  runs.forEach((run, r) => {
    const last = r === runs.length - 1;
    for (let x = run.x0; x <= run.x1; x++) {
      let col = s[1];
      if (last) col = s[2];
      else if (x === run.x1 || (x === run.x1 - 1 && r >= 4 && r <= 13)) col = s[2];
      else if (x === run.x0 && r >= 3) col = s[0];
      head.set(x, run.y, col);
    }
  });
  // Ears.
  for (let y = 20; y <= 22; y++) {
    head.set(22, y + dy, y === 21 ? s[2] : s[1]);
    head.set(41, y + dy, y === 21 ? s[3] : s[2]);
  }
  const eye = EYES_BY_KEY[look.eyes] ?? EYES_BY_KEY.round;
  const ec = EYE_COLORS[look.eyeColor] ?? EYE_COLORS[0];
  const pal = { k: mix(ec.dark, INK, 0.8), e: '#f3efe6', w: '#ffffff', i: ec.iris, j: ec.dark };
  for (const side of [eye.left, eye.right]) {
    if (blink) {
      const width = side.map[0].length;
      const y = side.y + Math.max(1, side.map.length - 2);
      for (let i = 0; i < width; i++) head.set(side.x + i, y + dy, pal.k);
    } else head.stamp(side.map, side.x, side.y + dy, pal);
  }
  const mouth = mix(s[3], '#b4504a', 0.45);
  head.set(31, 26 + dy, mouth);
  head.set(32, 26 + dy, mouth);
  const blush = mix(s[1], skinDef.blush, 0.5);
  for (const x of [25, 26, 37, 38]) if (head.get(x, 25 + dy) === s[1] || head.get(x, 25 + dy) === s[0]) head.set(x, 25 + dy, blush);
}

/** Casts a soft shadow from the fringe onto the forehead. */
function fringeShadow(head: Layer, hair: Layer, skin: Ramp) {
  for (let y = 14; y < 24; y++) {
    for (let x = 23; x <= 40; x++) {
      if (hair.has(x, y) && !hair.has(x, y + 1)) {
        const under = head.get(x, y + 1);
        if (under === skin[1] || under === skin[0]) head.set(x, y + 1, skin[2]);
      }
    }
  }
}

/** The halo floats a few pixels above the top of the hair. */
function haloY(head: Layer): number {
  for (let y = 0; y < H; y++) for (let x = 25; x <= 38; x++) if (head.has(x, y)) return Math.max(3, y - 3);
  return 7;
}

function halo(fx: Layer, cy: number, t: number, motion: boolean) {
  void t;
  void motion;
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = 22; x <= 41; x++) {
      const nx = (x - 31.5) / 7.5;
      const ny = (y - cy) / 2.2;
      const d = Math.abs(Math.sqrt(nx * nx + ny * ny) - 1);
      if (d < 0.17) fx.set(x, y, y <= cy ? MAT.star[0] : MAT.star[2], 1);
      else if (d < 0.42) fx.set(x, y, MAT.star[1], 0.4);
    }
  }
}

function aura(final: Layer, color: string, t: number, motion: boolean) {
  const solid = (x: number, y: number) => {
    const i = y * W + x;
    return !!final.c[i] && final.a[i] > 0.5;
  };
  const dist = new Int8Array(W * H).fill(-1);
  const queue: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (solid(x, y)) {
        dist[y * W + x] = 0;
        queue.push(y * W + x);
      }
  for (let qi = 0; qi < queue.length; qi++) {
    const i = queue[qi];
    const d = dist[i];
    if (d >= 3) continue;
    const x = i % W;
    const y = (i / W) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (dist[j] !== -1) continue;
      dist[j] = d + 1;
      queue.push(j);
    }
  }
  const pulse = motion ? 0.85 + 0.15 * Math.sin(t / 450) : 1;
  const strength = [0, 0.5, 0.28, 0.12];
  const glow = new Layer();
  for (let i = 0; i < W * H; i++) {
    const d = dist[i];
    if (d > 0) glow.set(i % W, (i / W) | 0, color, strength[d] * pulse);
  }
  // Glow goes under existing translucent pixels (the ground shadow) and into empty ones.
  for (let i = 0; i < W * H; i++) {
    if (!glow.c[i]) continue;
    if (final.c[i] && final.a[i] > 0.5) continue;
    const x = i % W;
    const y = (i / W) | 0;
    const under = final.get(x, y);
    if (under) final.set(x, y, mix(under, color, glow.a[i]), Math.max(final.a[i], glow.a[i]));
    else final.set(x, y, color, glow.a[i]);
  }
}

function sparkles(fx: Layer, t: number, color: string) {
  let seed = Math.floor(t / 280) * 9301 + 49297;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let k = 0; k < 5; k++) {
    const x = 8 + Math.floor(rnd() * 48);
    const y = 6 + Math.floor(rnd() * 46);
    if (fx.has(x, y)) continue;
    fx.set(x, y, '#ffffff', 0.95);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      fx.set(x + dx, y + dy, color, 0.55);
  }
}

function groundShadow(layer: Layer) {
  for (let y = 56; y <= 57; y++) {
    for (let x = 19; x <= 44; x++) {
      const nx = (x - 31.5) / 12;
      const ny = (y - 56.5) / 1.6;
      if (nx * nx + ny * ny <= 1) layer.set(x, y, '#000000', 0.2);
    }
  }
}

export function renderSprite(o: SpriteOptions): SpriteResult {
  const look = o.look;
  const t = o.t ?? 0;
  const motion = !!o.motion;
  const armor = resolveArmor(o.armor ?? look.armor, o.unlocked);
  const weapon = resolveWeapon(o.weapon ?? look.weapon, o.unlocked);
  const B: Body = bodyLayout(look.build, !!weapon);
  const dy = motion && Math.floor(t / 650) % 2 === 1 ? 1 : 0;
  const blink = motion && t % 4300 < 150;

  const back = new Layer();
  const body = new Layer();
  const weaponLayer = new Layer();
  const head = new Layer();
  const hair = new Layer();
  const headgear = new Layer();
  const fx = new Layer();
  const c: PaintCtx = { B, back, body, headgear, fx, t, dy, motion };

  const skin = (SKINS[look.skin] ?? SKINS[1]).ramp;
  const hairRamp = (HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]).ramp;
  const style = HAIR_BY_KEY[look.hair] ?? HAIR_BY_KEY.short;

  drawHairPart(back, style, 'back', hairRamp, skin, dy);
  drawSuit(c, look, skin);
  armor?.paint(c);

  if (weapon) {
    weapon.paint(c, weaponLayer);
    // The holding hand wraps over the grip.
    for (const run of B.armL.hand) for (let x = run.x0; x <= run.x1; x++) {
      const col = body.get(x, run.y);
      if (col) weaponLayer.set(x, run.y, col);
    }
  }

  drawHead(head, look, dy, blink);
  drawHairPart(hair, style, 'front', hairRamp, skin, dy);
  if (style.key === 'bald') {
    head.set(27, 14 + dy, skin[0]);
    head.set(28, 14 + dy, skin[0]);
    head.set(27, 15 + dy, skin[0]);
  }
  fringeShadow(head, hair, skin);
  hair.over(head);
  headgear.over(head);

  back.outline();
  body.outline();
  weaponLayer.outline();
  head.outline();

  const final = new Layer();
  if (o.shadow !== false) groundShadow(final);
  back.over(final);
  body.over(final);
  head.over(final);
  weaponLayer.over(final);
  if (armor?.halo) halo(fx, haloY(head), t, motion);
  fx.over(final);
  if (armor?.aura) {
    aura(final, armor.aura, t, motion);
    if (motion) {
      const sp = new Layer();
      sparkles(sp, t, armor.aura);
      sp.over(final);
    }
  }
  return { layer: final, armor, weapon };
}

export { ARMORS, WEAPONS };
