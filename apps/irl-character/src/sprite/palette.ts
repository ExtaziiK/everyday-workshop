/** A four-step colour ramp for pixel shading: highlight, base, shade, deep shade. */
export type Ramp = readonly [string, string, string, string];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Moves a hue part of the way towards a target hue along the shorter arc. */
function towards(h: number, target: number, amount: number): number {
  const d = ((target - h + 540) % 360) - 180;
  return h + d * amount;
}

/** Shifts lightness (and saturation) with the usual pixel-art hue shift: highlights lean yellow, shadows lean blue-violet. */
export function shade(hex: string, dl: number, ds = 0): string {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const target = dl > 0 ? 55 : 245;
  const hue = s < 0.06 ? h : towards(h, target, Math.min(0.35, Math.abs(dl) * 0.6));
  return rgbToHex(...hslToRgb(hue, clamp01(s + ds), clamp01(l + dl)));
}

export const ramp = (base: string, spread = 1): Ramp => [
  shade(base, 0.13 * spread, -0.02),
  base,
  shade(base, -0.13 * spread, 0.04),
  shade(base, -0.25 * spread, 0.06),
];

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Outline ink. */
export const INK = '#1b1424';

export const SKINS: Array<{ label: string; ramp: Ramp; blush: string }> = [
  { label: 'Porcelain', ramp: ['#fff0e4', '#f6d8c2', '#e2b398', '#bf8c72'], blush: '#f2a9a0' },
  { label: 'Light', ramp: ['#fbe1c6', '#eec29c', '#d29d74', '#ab7552'], blush: '#e99a83' },
  { label: 'Tan', ramp: ['#ecba8f', '#d49a69', '#b07a4c', '#8a5a35'], blush: '#d9805f' },
  { label: 'Brown', ramp: ['#c48a62', '#a56d48', '#855334', '#663c22'], blush: '#b75f45' },
  { label: 'Deep', ramp: ['#94654a', '#764b33', '#5c3824', '#432618'], blush: '#94473a' },
  { label: 'Ebony', ramp: ['#6e4a37', '#563625', '#43291b', '#2f1c12'], blush: '#763a2e' },
];

export const HAIR_COLORS: Array<{ label: string; ramp: Ramp }> = [
  { label: 'Black', ramp: ['#56556a', '#33323f', '#22212c', '#16151d'] },
  { label: 'Dark brown', ramp: ['#8a5c3c', '#623d26', '#472a19', '#2f1b10'] },
  { label: 'Brown', ramp: ['#b97f4b', '#8d5a31', '#6a4021', '#4a2b15'] },
  { label: 'Auburn', ramp: ['#d9774a', '#a94a2b', '#7e331d', '#572012'] },
  { label: 'Blonde', ramp: ['#fbe7a1', '#e8c264', '#c09441', '#8f6a2b'] },
  { label: 'Platinum', ramp: ['#fbf8ee', '#e2dccb', '#bcb4a0', '#908977'] },
  { label: 'Red', ramp: ['#f2685a', '#c93a30', '#952720', '#661915'] },
  { label: 'Teal', ramp: ['#7fe3d6', '#35b3a3', '#22867a', '#165b53'] },
  { label: 'Pink', ramp: ['#ffb8d4', '#ee7fae', '#c45a88', '#913f64'] },
];

export const EYE_COLORS: Array<{ label: string; iris: string; dark: string }> = [
  { label: 'Brown', iris: '#7a4a26', dark: '#4a2a14' },
  { label: 'Hazel', iris: '#9a7a32', dark: '#5e4a1c' },
  { label: 'Green', iris: '#3f9a58', dark: '#245c34' },
  { label: 'Blue', iris: '#3f7fd6', dark: '#244b85' },
  { label: 'Grey', iris: '#7d8a99', dark: '#4b5561' },
  { label: 'Amber', iris: '#d39320', dark: '#8a5a10' },
  { label: 'Ink', iris: '#3a3148', dark: '#1e1828' },
];

export const SUIT_COLORS: Array<{ label: string; ramp: Ramp }> = [
  { label: 'Charcoal', ramp: ramp('#555b6b') },
  { label: 'Crimson', ramp: ramp('#c23a32') },
  { label: 'Forest', ramp: ramp('#2f7f52') },
  { label: 'Ocean', ramp: ramp('#2f72b8') },
  { label: 'Mustard', ramp: ramp('#d6a33c') },
  { label: 'Snow', ramp: ['#ffffff', '#e9e6df', '#c7c2b8', '#9e998f'] },
  { label: 'Ink', ramp: ramp('#2c2f3d', 0.8) },
  { label: 'Coral', ramp: ramp('#ff6b3d') },
];

/** Materials for armour and weapons. */
export const MAT = {
  cloth: ramp('#c8b48c'),
  linen: ramp('#e6dcc4'),
  rope: ramp('#b08a55'),
  wood: ramp('#9a6a3e'),
  darkwood: ramp('#6b4628'),
  leather: ramp('#8f5d36'),
  darkleather: ramp('#5e3d24'),
  iron: ramp('#8d949e'),
  steel: ramp('#b4bfcc'),
  darksteel: ramp('#5a6577', 0.9),
  gold: ['#fff1a8', '#f0c24a', '#c48e24', '#8f6214'] as Ramp,
  silver: ['#ffffff', '#d9dee6', '#a9b1bd', '#7a828f'] as Ramp,
  celestial: ['#ffffff', '#f4f1e8', '#d6d0c2', '#a9a395'] as Ramp,
  royal: ramp('#b3263a'),
  moss: ramp('#6f8a3c'),
  teal: ramp('#2f8f8a'),
  crimson: ramp('#a82c35'),
  midnight: ramp('#2e3f7a'),
  sky: ramp('#7fb7ff'),
  ember: ramp('#ff8a3d'),
  crystal: ['#e9fbff', '#9fe6ff', '#56b6e8', '#2f78b0'] as Ramp,
  rune: ['#e9fffb', '#7ff5e6', '#2fc8b8', '#1a8a80'] as Ramp,
  emerald: ['#c9ffd9', '#5fd68a', '#2e9a5a', '#1d6a3d'] as Ramp,
  ruby: ['#ffd0d0', '#ff5a5a', '#c42f3a', '#851b25'] as Ramp,
  sapphire: ['#d6e6ff', '#5f8fff', '#3557c9', '#22398a'] as Ramp,
  star: ['#ffffff', '#fff6c8', '#ffd75e', '#e0a92c'] as Ramp,
  lightning: ['#ffffff', '#e6f7ff', '#8fd8ff', '#3f9fe0'] as Ramp,
  shadow: ['#3a3348', '#2a2436', '#1d1826', '#120f18'] as Ramp,
} satisfies Record<string, Ramp>;
