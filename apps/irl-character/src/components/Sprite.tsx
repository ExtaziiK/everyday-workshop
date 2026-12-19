import { useEffect, useRef, useState } from 'react';
import type { Look } from '../model/types';
import { renderSprite } from '../sprite/render';
import { H, W } from '../sprite/layer';

/** True when the person asked their system for less motion. Follows changes live. */
const REDUCE = '(prefers-reduced-motion: reduce)';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(REDUCE).matches);
  useEffect(() => {
    const query = window.matchMedia?.(REDUCE);
    if (!query) return;
    const on = () => setReduced(query.matches);
    query.addEventListener?.('change', on);
    return () => query.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SpriteProps {
  look: Look;
  /** Highest unlocked tier index. */
  unlocked: number;
  /** Size of one sprite pixel on screen, in CSS pixels. */
  scale: number;
  animate?: boolean;
  armor?: string;
  weapon?: string;
  shadow?: boolean;
  /** Part of the 64 x 64 sprite to show. */
  crop?: Crop;
  /** Accessible description; leave empty for decorative thumbnails. */
  label?: string;
  className?: string;
}

const FULL: Crop = { x: 0, y: 0, w: W, h: H };

/** Draws the pixel character on a canvas at whole-pixel scale. */
export function Sprite({ look, unlocked, scale, animate = false, armor, weapon, shadow, crop = FULL, label, className }: SpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const moving = animate && !reduced;
  // Inputs as one string so a new but equal look object does not redraw.
  const key = JSON.stringify([look, unlocked, armor, weapon, shadow, moving]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = ctx.createImageData(W, H);
    const draw = (t: number) => {
      const { layer } = renderSprite({ look, unlocked, t, motion: moving, armor, weapon, shadow });
      layer.toRGBA(img.data);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(img, -crop.x, -crop.y);
    };
    if (!moving) {
      draw(0);
      return;
    }
    let raf = 0;
    let last = -1;
    const start = performance.now();
    const loop = (now: number) => {
      const t = now - start;
      // About 12 frames a second is plenty for a bob, a blink and a glow.
      const frame = Math.floor(t / 80);
      if (frame !== last) {
        last = frame;
        draw(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, crop.x, crop.y, crop.w, crop.h]);

  return (
    <canvas
      ref={ref}
      width={crop.w}
      height={crop.h}
      className={`sprite${className ? ` ${className}` : ''}`}
      style={{ width: crop.w * scale, height: crop.h * scale }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    />
  );
}
