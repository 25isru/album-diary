import { useEffect, useLayoutEffect, useRef } from 'react';
import { buildAt } from '../cat/ages';
import { mug, NEUTRAL } from '../cat/mood';
import { drawSticker, startOf, stillOf, STICKER_H, STICKER_W, type Art } from '../cat/stickers';
import { artUrl, knownAlbum } from '../data/albums';
import { titleOf } from '../data/talk';
import { stickerSays } from '../data/stickers';
import { plays, sized } from './drawn';
import { calm, carries, lands } from './moves';
import { flyTo } from './useDragSwap';

// Fiona as a sticker: in the list you pick from, in the conversation, and on her way from one to the other.

const pictures = new Map<string, HTMLImageElement>();
/** The album she has. `then` is for when its picture comes in later. */
function artOf(albumId: string | undefined, then?: () => void): Art {
  const a = albumId ? knownAlbum(albumId) : undefined;
  const src = a?.art ? artUrl(a, 70) : '';
  let img = pictures.get(src);
  if (src && !img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onerror = () => pictures.delete(src);
    pictures.set(src, img);
  }
  if (then && img && !img.complete) img.addEventListener('load', then, { once: true });
  return { img: img ?? null, colour: a?.cover.bg ?? '#2b2b2f' };
}
const highOf = (w: number) => Math.round((w * STICKER_H) / STICKER_W);

/** When each one began, so a second copy of it does the same thing at the same moment. */
const began = new Map<string, number>();
/** The same for the ones in the list. */
const starts = new WeakMap<Element, number>();

/** `of`: the message it's in. It begins when you first see it. Without one it's in the list you pick from. */
export function Sticker({ name, albumId, w, of }: { name: string; albumId?: string; w: number; of?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = highOf(w);
  // The one you just picked comes here by itself, and goes on with what it was doing.
  useLayoutEffect(() => {
    const ghost = of && !began.has(of) ? lands() : null;
    if (!ghost) return;
    began.set(of!, Number(ghost.dataset.from));
    flyTo(ghost, ref.current);
  }, []);
  const art = albumId && knownAlbum(albumId)?.art;
  useEffect(() => {
    const el = ref.current!;
    const c = sized(el, w, h);
    const show = (t: number) => drawSticker(c, name, w, t, artOf(albumId));
    if (calm()) {
      const still = () => show(stillOf(name));
      artOf(albumId, still);
      return still();
    }
    const first = performance.now() / 1000 - startOf(name);
    const draw = (now: number) => {
      if (of && !began.has(of)) began.set(of, now);
      show(now - (of ? began.get(of)! : first));
    };
    starts.set(el, first);
    const now = performance.now() / 1000;
    show(now - (of ? began.get(of) ?? now : first));
    return plays(el, draw);
  }, [name, albumId, art, w, h, of]);
  return <canvas ref={ref} role="img" aria-label={stickerSays(name, titleOf(albumId))} style={{ width: w, height: h }} />;
}

/** This one is about to go, from the list into the conversation, where it's `w` wide. */
export function throwIt(from: HTMLCanvasElement | null, name: string, albumId: string | undefined, w: number) {
  const r = from?.getBoundingClientRect();
  if (!from || !r?.width || calm()) return;
  const ghost = document.createElement('canvas');
  ghost.className = 'drag-ghost';
  ghost.style.cssText = `width: ${w}px; height: ${highOf(w)}px; transform: translate3d(${r.left}px, ${r.top}px, 0) scale(${r.width / w})`;
  const c = sized(ghost, w, highOf(w));
  const first = starts.get(from) ?? 0;
  ghost.dataset.from = String(first);
  const draw = (now: number) => drawSticker(c, name, w, now - first, artOf(albumId));
  draw(performance.now() / 1000);
  document.body.append(ghost);
  const stop = plays(ghost, draw);
  window.setTimeout(stop, 1200);
  carries(ghost);
}

const FACE = 40;
const HEAD = 0.78;
const GROWN_UP = buildAt(365);
/** Her, at the end of the field you write in. She sits still there, and blinks. With her stickers open she's glad. */
export function HerFace({ open }: { open: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = sized(ref.current!, FACE, FACE);
    const show = (t: number, shut = false) => {
      c.clearRect(0, 0, FACE, FACE);
      mug(c, FACE / 2, FACE / 2 + 4, HEAD, { ...NEUTRAL, lookX: 0, smile: open ? 1 : 0, open: shut ? 0 : 1, tilt: open ? Math.sin(t * 3.4) * 5 : 0 }, t, GROWN_UP, open ? undefined : '#a3a2a6');
    };
    show(1);
    if (calm()) return;
    if (open) return plays(ref.current!, show);
    let timer = 0;
    const blink = (shut: boolean) => {
      show(1, shut);
      timer = window.setTimeout(blink, shut ? 130 : 3000 + Math.random() * 5000, !shut);
    };
    timer = window.setTimeout(blink, 2000, true);
    return () => window.clearTimeout(timer);
  }, [open]);
  return <canvas ref={ref} aria-hidden="true" style={{ width: FACE, height: FACE }} />;
}
