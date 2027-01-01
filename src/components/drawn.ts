// Everything Fiona draws in a page is drawn by one clock, twelve times a second, the way a drawn film is, and only while you
// can see it. With many of them at once they take turns, so no single frame has to wait for all of them.

interface Film { draw: (t: number) => void; on: boolean; last: number }
const films = new Map<Element, Film>();
const STEP = 1000 / 12;
let raf = 0;
let last = 0;
function tick(now: number) {
  raf = 0;
  const on = [...films.values()].filter((f) => f.on);
  const turns = Math.ceil(on.length * Math.min(1, (now - last) / STEP));
  last = now;
  for (const f of on.filter((x) => now - x.last >= STEP - 4).sort((a, b) => a.last - b.last).slice(0, turns)) {
    f.last = now;
    f.draw(now / 1000);
  }
  start();
}
function start() {
  if (!raf && !document.hidden && [...films.values()].some((f) => f.on)) raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', start);
const eye = new IntersectionObserver((list) => {
  for (const e of list) {
    const f = films.get(e.target);
    if (f) f.on = e.isIntersecting;
  }
  start();
});

/** Calls `draw` with the time in seconds for as long as `el` can be seen. Gives back what stops it. */
export function plays(el: Element, draw: (t: number) => void): () => void {
  films.set(el, { draw, on: false, last: 0 });
  eye.observe(el);
  return () => {
    films.delete(el);
    eye.unobserve(el);
  };
}

/** Makes a canvas `w` by `h`, sharp. */
export function sized(v: HTMLCanvasElement, w: number, h: number) {
  const k = Math.min(3, window.devicePixelRatio || 1);
  v.width = Math.round(w * k);
  v.height = Math.round(h * k);
  const c = v.getContext('2d')!;
  c.setTransform(k, 0, 0, k, 0, 0);
  return c;
}
