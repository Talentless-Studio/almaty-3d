/**
 * Distances painted into a grid: how far every point of a block is from the edge of a road,
 * of a path, from a wall. Kerbs, aryks and rows of trees are the level lines of these fields.
 */

/** A square grid; the value of a cell belongs to its middle. */
export interface Grid {
  size: number;
  /** metres */
  step: number;
  /** middle of the first cell */
  x: number;
  y: number;
}

export type Field = Float32Array;

/** Everything closer than `half` to the segment is inside. Keeps the largest value, and who it came from. */
export function splat(g: Grid, f: Field, owner: Int16Array | null, no: number, ax: number, ay: number, bx: number, by: number, half: number, reach: number): void {
  const { size, step } = g;
  const far = half + reach;
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const j0 = Math.max(Math.ceil((Math.min(ay, by) - far - g.y) / step), 0);
  const j1 = Math.min(Math.floor((Math.max(ay, by) + far - g.y) / step), size - 1);
  const x0 = Math.min(ax, bx) - far;
  const x1 = Math.max(ax, bx) + far;
  const len = Math.sqrt(long);
  // along a row the segment is near only for a stretch; for steep segments that saves most of the work
  const slope = Math.abs(dy) > 1e-3 ? dx / dy : 0;
  const wide = Math.abs(dy) > 1e-3 ? (far * len) / Math.abs(dy) : Infinity;
  for (let j = j0; j <= j1; j++) {
    const y = g.y + j * step;
    let [lo, hi] = [x0, x1];
    if (wide < 1e4) {
      const middle = ax + (y - ay) * slope;
      lo = Math.max(lo, middle - wide);
      hi = Math.min(hi, middle + wide);
    }
    const i0 = Math.max(Math.ceil((lo - g.x) / step), 0);
    const i1 = Math.min(Math.floor((hi - g.x) / step), size - 1);
    for (let i = i0, k = j * size + i0; i <= i1; i++, k++) {
      const px = g.x + i * step - ax;
      const py = y - ay;
      const t = long > 0 ? Math.min(Math.max((px * dx + py * dy) / long, 0), 1) : 0;
      const v = half - Math.hypot(px - dx * t, py - dy * t);
      if (v > f[k]) {
        f[k] = v;
        if (owner) owner[k] = no;
      }
    }
  }
}

/** The same for a polygon with holes: inside positive, outside negative, metres to its edge. */
export function splatArea(g: Grid, f: Field, owner: Int16Array | null, no: number, rings: Float32Array[], reach: number, grow = 0): void {
  const { size, step } = g;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rings.slice(0, 1)) for (let i = 0; i < r.length; i += 2) [x0, y0, x1, y1] = [Math.min(x0, r[i]), Math.min(y0, r[i + 1]), Math.max(x1, r[i]), Math.max(y1, r[i + 1])];
  const i0 = Math.max(Math.floor((x0 - reach - g.x) / step), 0);
  const i1 = Math.min(Math.ceil((x1 + reach - g.x) / step), size - 1);
  const j0 = Math.max(Math.floor((y0 - reach - g.y) / step), 0);
  const j1 = Math.min(Math.ceil((y1 + reach - g.y) / step), size - 1);
  if (i0 > i1 || j0 > j1) return;
  const w = i1 - i0 + 1;
  const h = j1 - j0 + 1;
  const edge = new Float32Array(w * h).fill(-reach);
  const own: Grid = { size: w, step, x: g.x + i0 * step, y: g.y + j0 * step };
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) splatBox(own, h, edge, r[j], r[j + 1], r[i], r[i + 1], reach);
  const crossings: number[] = [];
  for (let j = 0; j < h; j++) {
    const y = own.y + j * step;
    crossings.length = 0;
    for (const r of rings) {
      for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
        if (r[i + 1] > y !== r[k + 1] > y) crossings.push(r[i] + ((y - r[i + 1]) / (r[k + 1] - r[i + 1])) * (r[k] - r[i]));
      }
    }
    crossings.sort((a, b) => a - b);
    let inside = false;
    for (let i = 0, c = 0; i < w; i++) {
      const x = own.x + i * step;
      for (; c < crossings.length && crossings[c] <= x; c++) inside = !inside;
      const v = (inside ? -edge[j * w + i] : edge[j * w + i]) + grow;
      const k = (j + j0) * size + i + i0;
      if (v > f[k]) {
        f[k] = v;
        if (owner) owner[k] = no;
      }
    }
  }
}

/** `splat` with half = 0 for a grid that is not square. */
function splatBox(g: Grid, rows: number, f: Field, ax: number, ay: number, bx: number, by: number, far: number): void {
  const { size, step } = g;
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const j0 = Math.max(Math.ceil((Math.min(ay, by) - far - g.y) / step), 0);
  const j1 = Math.min(Math.floor((Math.max(ay, by) + far - g.y) / step), rows - 1);
  const slope = Math.abs(dy) > 1e-3 ? dx / dy : 0;
  const wide = Math.abs(dy) > 1e-3 ? (far * Math.sqrt(long)) / Math.abs(dy) : Infinity;
  for (let j = j0; j <= j1; j++) {
    const y = g.y + j * step;
    const middle = ax + (y - ay) * slope;
    const lo = Math.max(Math.min(ax, bx) - far, wide < 1e4 ? middle - wide : -Infinity);
    const hi = Math.min(Math.max(ax, bx) + far, wide < 1e4 ? middle + wide : Infinity);
    const i0 = Math.max(Math.ceil((lo - g.x) / step), 0);
    const i1 = Math.min(Math.floor((hi - g.x) / step), size - 1);
    for (let i = i0; i <= i1; i++) {
      const px = g.x + i * step - ax;
      const py = y - ay;
      const t = long > 0 ? Math.min(Math.max((px * dx + py * dy) / long, 0), 1) : 0;
      const v = -Math.hypot(px - dx * t, py - dy * t);
      const k = j * size + i;
      if (v > f[k]) f[k] = v;
    }
  }
}

const row = new Float32Array(4096);
/** Averages over `r` cells to each side, along x and along y. Straight edges stay where they are, corners get round. */
export function soften(f: Field, size: number, r: number): void {
  const n = 2 * r + 1;
  for (const [along, across] of [[1, size], [size, 1]]) {
    for (let j = 0; j < size; j++) {
      const at = j * across;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += f[at + Math.max(i, 0) * along];
      for (let i = 0; i < size; i++) {
        row[i] = sum / n;
        sum += f[at + Math.min(i + r + 1, size - 1) * along] - f[at + Math.max(i - r, 0) * along];
      }
      for (let i = 0; i < size; i++) f[at + i * along] = row[i];
    }
  }
}

/** Between four cells, like the graphics card does it. */
export function sample(g: Grid, f: Field, x: number, y: number): number {
  const fx = Math.min(Math.max((x - g.x) / g.step, 0), g.size - 1.001);
  const fy = Math.min(Math.max((y - g.y) / g.step, 0), g.size - 1.001);
  const [i, j] = [Math.floor(fx), Math.floor(fy)];
  const [u, v] = [fx - i, fy - j];
  const k = j * g.size + i;
  return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + g.size] * (1 - u) + f[k + g.size + 1] * u) * v;
}
export function nearest<T extends ArrayLike<number>>(g: Grid, f: T, x: number, y: number): number {
  const i = Math.min(Math.max(Math.round((x - g.x) / g.step), 0), g.size - 1);
  const j = Math.min(Math.max(Math.round((y - g.y) / g.step), 0), g.size - 1);
  return f[j * g.size + i];
}

/** x, y, x, y… The larger values lie to the left of it. */
export type Line = number[];

/** The lines along which the field has this value (marching squares), `skip` cells at a time. */
export function contour(g: Grid, f: Field, level: number, skip = 2): Line[] {
  const n = Math.floor((g.size - 1) / skip);
  const w = n + 1;
  const next = new Int32Array(w * w * 2).fill(-1);
  const entered = new Uint8Array(w * w * 2);
  const at = (i: number, j: number) => f[j * skip * g.size + i * skip] - level;
  // an edge of the grid is known by its lower left corner: 2k runs along x, 2k + 1 along y
  const link = (from: number, to: number) => {
    next[from] = to;
    entered[to] = 1;
  };
  let any = false;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i, j) > 0, at(i + 1, j) > 0, at(i + 1, j + 1) > 0, at(i, j + 1) > 0];
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
      if (code === 0 || code === 15) continue;
      any = true;
      const k = 2 * (j * w + i);
      const [low, right, high, left] = [k, k + 3, k + 2 * w, k + 1];
      switch (code) {
        case 1: link(low, left); break;
        case 2: link(right, low); break;
        case 3: link(right, left); break;
        case 4: link(high, right); break;
        case 5: link(low, right); link(high, left); break;
        case 6: link(high, low); break;
        case 7: link(high, left); break;
        case 8: link(left, high); break;
        case 9: link(low, high); break;
        case 10: link(right, high); link(left, low); break;
        case 11: link(right, high); break;
        case 12: link(left, right); break;
        case 13: link(low, right); break;
        case 14: link(left, low); break;
      }
    }
  }
  if (!any) return [];
  const wide = g.step * skip;
  const point = (e: number, out: Line) => {
    const k = e >> 1;
    const [i, j] = [k % w, Math.floor(k / w)];
    const v0 = at(i, j);
    const t = Math.min(Math.max(v0 / (v0 - ((e & 1) ? at(i, j + 1) : at(i + 1, j)) || 1), 0), 1);
    out.push(g.x + (i + ((e & 1) ? 0 : t)) * wide, g.y + (j + ((e & 1) ? t : 0)) * wide);
  };
  const lines: Line[] = [];
  const follow = (start: number) => {
    const line: Line = [];
    let e = start;
    while (e >= 0) {
      point(e, line);
      const to = next[e];
      next[e] = -1;
      if (to === start) {
        point(to, line);
        break;
      }
      e = to;
    }
    if (line.length >= 4) lines.push(line);
  };
  for (let e = 0; e < next.length; e++) if (next[e] >= 0 && !entered[e]) follow(e);
  for (let e = 0; e < next.length; e++) if (next[e] >= 0) follow(e);
  return lines;
}

/** Cuts lines at the border of a square. */
export function within(lines: Line[], x0: number, y0: number, size: number): Line[] {
  const [x1, y1] = [x0 + size, y0 + size];
  const out: Line[] = [];
  for (const line of lines) {
    let piece: Line = [];
    for (let i = 2; i < line.length; i += 2) {
      let [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      let [t0, t1] = [0, 1];
      const [dx, dy] = [bx - ax, by - ay];
      let miss = false;
      for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
        if (p === 0) miss ||= q < 0;
        else if (p < 0) t0 = Math.max(t0, q / p);
        else t1 = Math.min(t1, q / p);
      }
      if (miss || t0 >= t1) {
        if (piece.length >= 4) out.push(piece);
        piece = [];
        continue;
      }
      [bx, by] = [ax + dx * t1, ay + dy * t1];
      [ax, ay] = [ax + dx * t0, ay + dy * t0];
      if (!piece.length) piece.push(ax, ay);
      piece.push(bx, by);
      if (t1 < 1) {
        out.push(piece);
        piece = [];
      }
    }
    if (piece.length >= 4) out.push(piece);
  }
  return out;
}

/** Leaves out points that nobody would miss (Douglas and Peucker). */
export function thin(line: Line, tolerance: number): Line {
  const n = line.length / 2;
  if (n < 3) return line;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const b = stack.pop()!;
    const a = stack.pop()!;
    const [ax, ay] = [line[2 * a], line[2 * a + 1]];
    const [dx, dy] = [line[2 * b] - ax, line[2 * b + 1] - ay];
    const len = Math.hypot(dx, dy);
    let [worst, at] = [tolerance, -1];
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [line[2 * i] - ax, line[2 * i + 1] - ay];
      const d = len > 1e-6 ? Math.abs(px * dy - py * dx) / len : Math.hypot(px, py);
      if (d > worst) [worst, at] = [d, i];
    }
    if (at >= 0) {
      keep[at] = 1;
      stack.push(a, at, at, b);
    }
  }
  const out: Line = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(line[2 * i], line[2 * i + 1]);
  return out;
}

export const length = (line: Line): number => {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2) sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return sum;
};

/** Walks along a line and stops every `gap` metres, half a gap after the start: x, y, direction, how far. */
export function along(line: Line, gap: number, stop: (x: number, y: number, dx: number, dy: number, run: number) => void, first = gap / 2): void {
  let run = 0;
  let want = first;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay] = [line[i - 2], line[i - 1]];
    const [dx, dy] = [line[i] - ax, line[i + 1] - ay];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    while (want <= run + len) {
      const t = (want - run) / len;
      stop(ax + dx * t, ay + dy * t, dx / len, dy / len, want);
      want += gap;
    }
    run += len;
  }
}

/** More points, so that no piece is longer than `most` metres. */
export function split(line: Line, most: number): Line {
  const out: Line = [line[0], line[1]];
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / most);
    for (let k = 1; k <= n; k++) out.push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  }
  return out;
}

/** Numbers that belong to a place for good. */
export function chance(x: number, y: number, salt = 0): number {
  let h = (Math.imul(Math.floor(x) | 0, 1597334673) ^ Math.imul(Math.floor(y) | 0, 3812015801 | 0) ^ Math.imul(salt + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A point in a ring of corners x, y. */
export function holds(ring: ArrayLike<number>, x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd;
  }
  return odd;
}
