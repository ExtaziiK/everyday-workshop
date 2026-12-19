import type { Build } from '../model/types';
import type { Run } from './layer';

/** Pixel layout of the figure (64 x 64 canvas, centre line between x = 31 and 32).
 *  Head y 12-29, neck 30, torso 31-40, hips 41-43, legs 44-51, boots 52-55, shadow 56-57. */
export interface Arm {
  upper: Run[];
  fore: Run[];
  hand: Run[];
}

export interface Body {
  build: Build;
  neck: Run[];
  torso: Run[];
  hips: Run[];
  thighL: Run[];
  thighR: Run[];
  shinL: Run[];
  shinR: Run[];
  bootL: Run[];
  bootR: Run[];
  /** The figure's right arm, on the viewer's left. Holds the weapon. */
  armL: Arm;
  armR: Arm;
  /** Torso half-width per row, from y = 31. */
  torsoHalf: number[];
  shoulderHalf: number;
  hipHalf: number;
  /** Where the weapon's grip sits (centre of the holding hand). */
  grip: { x: number; y: number };
  holding: boolean;
}

export const HEAD_TOP = 12;
/** Half-width of the head per row from y = 12 (18 rows, 18 px at the widest). */
export const HEAD_HALF = [3, 5, 6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 5, 3];

export const headRuns = (dy = 0): Run[] => HEAD_HALF.map((h, r) => ({ y: HEAD_TOP + r + dy, x0: 32 - h, x1: 31 + h }));

const TORSO: Record<Build, { half: number[]; hip: number; arm: number; leg: number }> = {
  slim: { half: [5, 6, 6, 6, 6, 6, 5, 5, 5, 5], hip: 5, arm: 3, leg: 4 },
  regular: { half: [6, 7, 7, 7, 7, 6, 6, 6, 5, 5], hip: 5, arm: 3, leg: 4 },
  broad: { half: [7, 8, 8, 8, 8, 7, 7, 7, 6, 6], hip: 6, arm: 4, leg: 5 },
};

const span = (y0: number, y1: number, x0: number, x1: number): Run[] => {
  const out: Run[] = [];
  for (let y = y0; y <= y1; y++) out.push({ y, x0, x1 });
  return out;
};

export function bodyLayout(build: Build, holding: boolean): Body {
  const t = TORSO[build] ?? TORSO.regular;
  const s = t.half[1];
  const torso = t.half.map((h, i) => ({ y: 31 + i, x0: 32 - h, x1: 31 + h }));
  const hips = span(41, 43, 32 - t.hip, 31 + t.hip);
  const lx0 = 31 - t.leg;
  const rx1 = 32 + t.leg;
  const thighL = span(44, 47, lx0, 30);
  const thighR = span(44, 47, 33, rx1);
  const shinL = span(48, 51, lx0, 30);
  const shinR = span(48, 51, 33, rx1);
  const bootL: Run[] = [
    { y: 52, x0: lx0, x1: 30 },
    { y: 53, x0: lx0 - 1, x1: 30 },
    { y: 54, x0: lx0 - 2, x1: 30 },
    { y: 55, x0: lx0 - 2, x1: 30 },
  ];
  const bootR: Run[] = bootL.map((r) => ({ y: r.y, x0: 63 - r.x1, x1: 63 - r.x0 }));

  // The weapon arm reaches out a little; without a weapon it hangs straight.
  const ax1 = 31 - s;
  const ax0 = ax1 - t.arm + 1;
  const armL: Arm = holding
    ? { upper: span(32, 35, ax0, ax1), fore: span(36, 38, ax0 - 2, ax1 - 2), hand: span(39, 41, ax0 - 4, ax0 - 2) }
    : { upper: span(32, 35, ax0, ax1), fore: span(36, 38, ax0 - 1, ax1 - 1), hand: span(39, 41, ax0 - 1, ax0 + 1) };
  const mirror = (runs: Run[]) => runs.map((r) => ({ y: r.y, x0: 63 - r.x1, x1: 63 - r.x0 }));
  const restL: Arm = { upper: span(32, 35, ax0, ax1), fore: span(36, 38, ax0 - 1, ax1 - 1), hand: span(39, 41, ax0 - 1, ax0 + 1) };
  const armR: Arm = { upper: mirror(restL.upper), fore: mirror(restL.fore), hand: mirror(restL.hand) };
  const hand = armL.hand[1];
  return {
    build,
    neck: [{ y: 30, x0: 30, x1: 33 }],
    torso,
    hips,
    thighL,
    thighR,
    shinL,
    shinR,
    bootL,
    bootR,
    armL,
    armR,
    torsoHalf: t.half,
    shoulderHalf: s,
    hipHalf: t.hip,
    grip: { x: Math.round((hand.x0 + hand.x1) / 2), y: hand.y },
    holding,
  };
}
