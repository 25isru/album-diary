import { useEffect, useRef } from 'react';
import { drawReaction, REACT_H, REACT_W } from '../cat/react';
import type { Reaction as Kind } from '../data/reactions';
import { plays, sized } from './drawn';
import { calm } from './moves';

/** One of them, `h` high. */
export function Reaction({ kind, h, label }: { kind: Kind; h: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.round((h * REACT_W) / REACT_H);
  useEffect(() => {
    const el = ref.current!;
    const c = sized(el, w, h);
    if (calm()) return drawReaction(c, kind, w, h, 0.5);
    // Two of the same don't move as one.
    const from = Math.random() * 5;
    const draw = (t: number) => drawReaction(c, kind, w, h, t + from);
    draw(performance.now() / 1000);
    return plays(el, draw);
  }, [kind, w, h]);
  return <canvas ref={ref} style={{ width: w, height: h }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}
