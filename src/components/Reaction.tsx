import { useEffect, useRef } from 'react';
import { drawReaction, REACT_H, REACT_W } from '../cat/react';
import type { Reaction as Kind } from '../data/reactions';

// The reactions are all drawn by one clock, twelve times a second, the way a drawn film is, and only while you can see them.

interface Face { draw: (t: number) => void; on: boolean }
const faces = new Set<Face>();
const byCanvas = new WeakMap<Element, Face>();
const STEP = 1000 / 12;
let raf = 0;
let last = 0;
function tick(now: number) {
  raf = 0;
  if (now - last >= STEP - 4) {
    last = now;
    for (const f of faces) if (f.on) f.draw(now / 1000);
  }
  start();
}
function start() {
  if (!raf && !document.hidden && [...faces].some((f) => f.on)) raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', start);
const eye = new IntersectionObserver((list) => {
  for (const e of list) {
    const f = byCanvas.get(e.target);
    if (f) f.on = e.isIntersecting;
  }
  start();
});

/** One of them, `h` high. */
export function Reaction({ kind, h, label }: { kind: Kind; h: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.round((h * REACT_W) / REACT_H);
  useEffect(() => {
    const el = ref.current!;
    const c = el.getContext('2d')!;
    const k = Math.min(3, window.devicePixelRatio || 1);
    el.width = Math.round(w * k);
    el.height = Math.round(h * k);
    c.setTransform(k, 0, 0, k, 0, 0);
    // Two of the same don't move as one.
    const from = Math.random() * 5;
    const face: Face = { draw: (t) => drawReaction(c, kind, w, h, t + from), on: false };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return drawReaction(c, kind, w, h, 0.5);
    face.draw(performance.now() / 1000);
    faces.add(face);
    byCanvas.set(el, face);
    eye.observe(el);
    return () => {
      faces.delete(face);
      eye.unobserve(el);
    };
  }, [kind, w, h]);
  return <canvas ref={ref} style={{ width: w, height: h }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}
