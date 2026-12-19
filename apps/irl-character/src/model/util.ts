export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Piecewise-linear lookup through [x, y] anchors sorted by x (clamped at both ends). */
export function interp(x: number, anchors: ReadonlyArray<readonly [number, number]>): number {
  if (!Number.isFinite(x)) return anchors[0][1];
  if (x <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [x1, y1] = anchors[i];
    if (x <= x1) {
      const [x0, y0] = anchors[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return anchors[anchors.length - 1][1];
}

let counter = 0;
export const uid = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Parses "2:59:30", "44:10", "12.34" or "59" into seconds. Returns null when invalid. */
export function parseTime(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const parts = t.split(':');
  if (parts.length > 3 || parts.some((p) => p === '' || !/^\d+(\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  let s = 0;
  for (const n of nums) s = s * 60 + n;
  return s > 0 ? s : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Formats seconds as h:mm:ss, m:ss or s.cc depending on size. */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  if (sec < 60) return (Math.round(sec * 100) / 100).toFixed(2);
  const whole = Math.round(sec * 10) / 10;
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const sRaw = whole % 60;
  const s = Number.isInteger(sRaw) ? pad(sRaw) : sRaw.toFixed(1).padStart(4, '0');
  return h > 0 ? `${h}:${pad(m)}:${s}` : `${m}:${s}`;
}

/** Ordered-score blend: the best attribute weighs most, so specialists still score well. */
export function blend(scores: Array<number | null | undefined>, weights: number[]): number {
  const sorted = scores.map((s) => (s == null ? 0 : s)).sort((a, b) => b - a);
  return sorted.reduce((acc, v, i) => acc + v * (weights[i] ?? 0), 0);
}

/** Best result plus a small bonus for breadth, capped at 100. */
export function bestWithBreadth(scores: number[]): number | null {
  if (!scores.length) return null;
  const sorted = [...scores].sort((a, b) => b - a);
  const rest = sorted.slice(1);
  const bonus = rest.length ? (0.1 * rest.reduce((a, b) => a + b, 0)) / rest.length : 0;
  return clamp(sorted[0] + bonus, 0, 100);
}
