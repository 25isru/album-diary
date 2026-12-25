// Lays out the stats. Every stat says how tall it can be at a given width; pack() finds rows of them that end exactly at
// the edge, with nothing left over, and keeps the best page it finds: the most interesting first, sizes that vary, and
// no two of a kind next to each other. A new stat only has to say what sizes it can take.

/** The heights a stat can have at some width: anything from `min` to `max`, or only those in `list`. Null: not that wide. */
export type Room = { min: number; max: number; cost: number } | { list: number[]; cost: number } | null;

export interface Packable {
  /** What kind it is, so neighbours differ. */
  tag: string;
  room: (w: number) => Room;
}

export interface PackedRow {
  h: number;
  /** Which stat, and how many columns it takes. */
  cells: { i: number; c: number }[];
}

/** Kinds with covers or colour in them. A row without any looks bare. */
const VIVID = new Set(['one', 'wall', 'split', 'mood']);

export function pack(ms: Packable[], W: number, N: number): PackedRow[] {
  // Leaving out the last ones beats a page with holes.
  for (let n = ms.length; n > 0; n--) {
    const page = tryPack(ms.slice(0, n), W, N);
    if (page) return page;
  }
  return [];
}

interface Row extends PackedRow {
  cost: number;
  mask: number;
}

function tryPack(ms: Packable[], W: number, N: number): PackedRow[] | null {
  const n = ms.length;
  const all = (1 << n) - 1;
  const least = N > 6 ? 2 : 1;
  const rooms: Room[][] = ms.map((m) => Array.from({ length: N + 1 }, (_, c) => (c >= least ? m.room(c === N ? W : (W / N) * c) : null)));

  /** One height that suits everybody in the row. */
  const height = (cells: PackedRow['cells']): { h: number; cost: number } | null => {
    let min = 0;
    let max = 9999;
    let cost = 0;
    let list: number[] | null = null;
    for (const { i, c } of cells) {
      const r = rooms[i][c]!;
      cost += r.cost;
      if ('list' in r) list = list ? list.filter((h) => r.list.includes(h)) : r.list;
      else {
        min = Math.max(min, r.min);
        max = Math.min(max, r.max);
      }
    }
    if (min > max) return null;
    if (list) {
      const ok: number[] = list.filter((h) => h >= min && h <= max);
      return ok.length ? { h: ok.reduce((a, b) => (Math.abs(b - 302) < Math.abs(a - 302) ? b : a)), cost } : null;
    }
    return { h: cells.length === 1 || max >= 9999 || max - min < 30 ? min : min + Math.min(40, Math.floor((max - min) / 3)), cost };
  };

  const memo = new Map<number, Row[]>();
  /** Every row that could come next, once those in `done` have a place. */
  const nextRows = (done: number): Row[] => {
    const hit = memo.get(done);
    if (hit) return hit;
    const left: number[] = [];
    for (let i = 0; i < n; i++) if (!(done & (1 << i))) left.push(i);
    const near = left.slice(0, 6);
    const out: Row[] = [];
    const grow = (cells: PackedRow['cells'], used: number, mask: number) => {
      if (used === N) {
        const h = height(cells);
        if (h) out.push({ h: h.h, cost: h.cost + own(cells, done), cells, mask });
        return;
      }
      for (const i of near) {
        if (mask & (1 << i)) continue;
        for (let c = least; c <= N - used; c++) if (rooms[i][c]) grow([...cells, { i, c }], used + c, mask | (1 << i));
      }
    };
    // Starting with the next one, or with one of the few after it.
    left.slice(0, 4).forEach((i, k) => {
      for (let c = least; c <= (k ? N - 1 : N); c++) if (rooms[i][c]) grow([{ i, c }], c, 1 << i);
    });
    memo.set(done, out);
    return out;
  };

  const count = (mask: number) => {
    let k = 0;
    for (let m = mask; m; m &= m - 1) k++;
    return k;
  };
  /** What a row costs by itself. */
  const own = (cells: PackedRow['cells'], done: number): number => {
    const tags = cells.map(({ i }) => ms[i].tag);
    const at = count(done);
    let t = 0;
    if (N > 6) {
      for (let k = 1; k < tags.length; k++) if (tags[k] === tags[k - 1]) t += 3;
      if (cells.length === 1) t += 2;
      if (cells.length > 3) t += 1.5;
    }
    cells.forEach(({ i }, k) => { t += Math.abs(i - (at + k)) * 0.45; }); // out of order
    if (N > 2 && !tags.some((x) => VIVID.has(x))) t += 1.6;
    if (N === 2 && tags.length === 2 && tags[0] === 'one' && tags[1] === 'one') t -= 3;
    return t;
  };
  /** And what it costs under the one above it. */
  const under = (up: Row, row: Row): number => {
    let t = 0;
    if (N > 2 && up.cells.length === row.cells.length && up.cells.every((x, k) => x.c === row.cells[k].c)) t += 3;
    if (ms[up.cells[0].i].tag === ms[row.cells[0].i].tag) t += 2.5;
    if (ms[up.cells[up.cells.length - 1].i].tag === ms[row.cells[row.cells.length - 1].i].tag) t += 1.5;
    if (N > 2 && Math.abs(up.h - row.h) < 30) t += 1;
    return t;
  };

  interface Page { cost: number; done: number; last: Row | null; before: Page | null }
  let beam: Page[] = [{ cost: 0, done: 0, last: null, before: null }];
  let best: Page | null = null;
  while (beam.length) {
    const next: Page[] = [];
    for (const p of beam) {
      if (p.done === all) {
        if (!best || p.cost < best.cost) best = p;
        continue;
      }
      for (const row of nextRows(p.done)) next.push({ cost: p.cost + row.cost + (p.last ? under(p.last, row) : 0), done: p.done | row.mask, last: row, before: p });
    }
    next.sort((a, b) => a.cost - 1.2 * count(a.done) - (b.cost - 1.2 * count(b.done)));
    const seen = new Map<number, number>();
    beam = [];
    for (const p of next) {
      const k = seen.get(p.done) ?? 0;
      if (k >= 6) continue;
      seen.set(p.done, k + 1);
      beam.push(p);
      if (beam.length >= 160) break;
    }
  }
  if (!best) return null;
  const rows: PackedRow[] = [];
  for (let p: Page | null = best; p?.last; p = p.before) rows.unshift({ h: p.last.h, cells: p.last.cells });
  return rows;
}
