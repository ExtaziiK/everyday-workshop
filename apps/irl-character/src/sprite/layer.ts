import { INK, hexToRgb, mix, type Ramp } from './palette';

export const W = 64;
export const H = 64;

/** One drawing layer of the sprite: a colour (hex) and an opacity per pixel. */
export class Layer {
  c: Array<string | null> = new Array(W * H).fill(null);
  a = new Float32Array(W * H);

  set(x: number, y: number, color: string | null | undefined, alpha = 1) {
    if (!color || x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y | 0) * W + (x | 0);
    this.c[i] = color;
    this.a[i] = alpha;
  }

  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    return this.c[y * W + x];
  }

  has(x: number, y: number) {
    return this.get(x, y) != null;
  }

  clear(x: number, y: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.c[y * W + x] = null;
    this.a[y * W + x] = 0;
  }

  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, color, alpha);
  }

  /** Draws a character map. `pal` maps each character to a colour; '.' and ' ' are skipped. */
  stamp(map: readonly string[], x: number, y: number, pal: Record<string, string | undefined>, flip = false) {
    map.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = flip ? row[row.length - 1 - i] : row[i];
        if (ch === '.' || ch === ' ') continue;
        this.set(x + i, y + j, pal[ch]);
      }
    });
  }

  /** Selective outline: every empty pixel touching this layer gets a darkened copy of its neighbour. */
  outline(strength = 0.72) {
    const add: Array<[number, string]> = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (this.c[y * W + x]) continue;
        const n = this.get(x, y + 1) ?? this.get(x, y - 1) ?? this.get(x + 1, y) ?? this.get(x - 1, y);
        if (n) add.push([y * W + x, mix(n, INK, strength)]);
      }
    }
    for (const [i, col] of add) {
      this.c[i] = col;
      this.a[i] = 1;
    }
  }

  /** Copies this layer on top of `dst`, keeping per-pixel opacity. */
  over(dst: Layer, dx = 0, dy = 0) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const col = this.c[y * W + x];
        if (!col) continue;
        const a = this.a[y * W + x];
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        const under = dst.get(tx, ty);
        if (a >= 1 || !under) dst.set(tx, ty, col, under ? 1 : a);
        else dst.set(tx, ty, mix(under, col, a), 1);
      }
    }
  }

  /** RGBA bytes for an ImageData. */
  toRGBA(out = new Uint8ClampedArray(W * H * 4)): Uint8ClampedArray {
    for (let i = 0; i < W * H; i++) {
      const col = this.c[i];
      if (!col) {
        out[i * 4 + 3] = 0;
        continue;
      }
      const [r, g, b] = hexToRgb(col);
      out[i * 4] = r;
      out[i * 4 + 1] = g;
      out[i * 4 + 2] = b;
      out[i * 4 + 3] = Math.round(255 * Math.min(1, this.a[i]));
    }
    return out;
  }
}

/** A horizontal run of pixels on one row. */
export interface Run {
  y: number;
  x0: number;
  x1: number;
}

export type Shading = 'round' | 'flat' | 'innerRight' | 'innerLeft';

/** Fills runs with a ramp, shaded like a cylinder lit from the upper left. */
export function fillRuns(layer: Layer, runs: Run[], r: Ramp, how: Shading = 'round') {
  for (const { y, x0, x1 } of runs) {
    const len = x1 - x0 + 1;
    for (let x = x0; x <= x1; x++) {
      let c = r[1];
      if (how !== 'flat') {
        if (x === x0 && len >= 3) c = how === 'innerLeft' ? r[3] : r[0];
        else if (x === x1) c = how === 'innerRight' ? r[3] : r[2];
        else if (x === x1 - 1 && len >= 6) c = r[2];
      }
      layer.set(x, y, c);
    }
  }
}

/** Paints runs pixel by pixel; returning null leaves a pixel as it was. */
export function paintRuns(layer: Layer, runs: Run[], fn: (x: number, y: number, run: Run) => string | null | undefined) {
  for (const run of runs) for (let x = run.x0; x <= run.x1; x++) {
    const c = fn(x, run.y, run);
    if (c) layer.set(x, run.y, c);
  }
}

export const rowsOf = (runs: Run[]) => {
  const ys = runs.map((r) => r.y);
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
};
