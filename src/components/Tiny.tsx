import { useEffect, useMemo, useRef } from 'react';
import { album, artUrl } from '../data/albums';
import { mondayOffset, monthDays, YEAR } from '../data/dates';
import { logOn, scheduledOn, todayKey, useData } from '../data/store';
import type { Album, State, UserId } from '../data/types';

// Hundreds of days at once, each a cover the size of a fingertip or smaller. Drawn on one canvas: that many
// pictures of their own would make the page heavy to scroll.

/** A day: its cover, faint if it's only planned, or a plain colour. `null` leaves it empty. */
export type TinyDay = { a: Album; faint?: boolean } | { c: string } | null;

const pictures = new Map<string, Promise<HTMLImageElement>>();
function picture(src: string): Promise<HTMLImageElement> {
  let p = pictures.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((done, fail) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => done(img);
      img.onerror = fail;
      img.src = src;
    });
    p.catch(() => pictures.delete(src));
    pictures.set(src, p);
  }
  return p;
}

const PAST = '#1f1f22';
const NEXT = '#161618';
const NOW = '#ffb52e';

/** What a person's days look like from far away. */
export function tinyDays(state: State, who: UserId, keys: string[]): TinyDay[] {
  const today = todayKey();
  return keys.map((k) => {
    const on = logOn(state, who, k);
    if (on) return { a: album(on.albumId) };
    const plan = scheduledOn(state, who, k);
    if (plan) return { a: album(plan.albumId), faint: true };
    return { c: k === today ? NOW : k < today ? PAST : NEXT };
  });
}

/** Days in rows of `cols`, filling `w`. A line of the ground colour keeps plain ones apart. */
export function Tiny({ days, cols, w, rows = Math.ceil(days.length / cols) }: { days: TinyDay[]; cols: number; w: number; rows?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cell = w / cols;
  const h = Math.round(cell * rows);
  useEffect(() => {
    const el = ref.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    const ctx = el.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    let live = true;
    days.forEach((d, i) => {
      if (!d) return;
      // Whole pixels, so covers meet without a seam.
      const x = Math.round((i % cols) * cell * dpr);
      const y = Math.round(Math.floor(i / cols) * cell * dpr);
      const x2 = Math.round(((i % cols) + 1) * cell * dpr);
      const y2 = Math.round((Math.floor(i / cols) + 1) * cell * dpr);
      if ('c' in d) {
        ctx.fillStyle = d.c;
        ctx.fillRect(x + dpr, y + dpr, x2 - x - dpr, y2 - y - dpr);
        return;
      }
      ctx.globalAlpha = d.faint ? 0.5 : 1;
      ctx.fillStyle = d.a.cover.bg;
      ctx.fillRect(x, y, x2 - x, y2 - y);
      ctx.globalAlpha = 1;
      if (!d.a.art) return;
      picture(artUrl(d.a, cell)).then((img) => {
        if (!live) return;
        ctx.clearRect(x, y, x2 - x, y2 - y);
        ctx.globalAlpha = d.faint ? 0.5 : 1;
        ctx.drawImage(img, x, y, x2 - x, y2 - y);
        ctx.globalAlpha = 1;
      }, () => {});
    });
    return () => {
      live = false;
    };
  }, [days, cols, w, h, cell]);
  return <canvas ref={ref} className="tiny" style={{ width: w, height: h }} aria-hidden="true" />;
}

/** The whole year: a row for each month, a column for each day. */
export function YearPicture({ who, w }: { who: UserId; w: number }) {
  const { state } = useData();
  const days = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const row = tinyDays(state, who, monthDays(YEAR, m));
    while (row.length < 31) row.push(null);
    return row;
  }).flat(), [state, who]);
  return <Tiny days={days} cols={31} w={w} />;
}

/** The whole year in `w` by `h`: the days one after the other, in as many rows as make them largest. */
export function YearIn({ who, w, h }: { who: UserId; w: number; h: number }) {
  const { state } = useData();
  const days = useMemo(() => tinyDays(state, who, Array.from({ length: 12 }, (_, m) => monthDays(YEAR, m)).flat()), [state, who]);
  let [rows, cell] = [1, 0];
  for (let r = 1; r <= days.length; r++) {
    const c = Math.min(h / r, w / Math.ceil(days.length / r));
    if (c > cell) [rows, cell] = [r, c];
  }
  const cols = Math.ceil(days.length / rows);
  return <Tiny days={days} cols={cols} rows={rows} w={Math.floor(cell * cols)} />;
}

/** A month, as small as a stamp. */
export function TinyMonth({ who, month, w }: { who: UserId; month: number; w: number }) {
  const { state } = useData();
  const days = useMemo(() => [...Array.from({ length: mondayOffset(YEAR, month) }, () => null), ...tinyDays(state, who, monthDays(YEAR, month))], [state, who, month]);
  return <Tiny days={days} cols={7} rows={6} w={w} />;
}
