/** Shapes for the things of a street: beams, pipes, turned posts, letters. A thing looks to +y, so its reader has -x on his right. */
import { Mold, type Point, type Solid, type Stuff, type Tone } from './mold.ts';
import type { Model } from './things.ts';

/** What a part is made of: stuff, colour, the fourth number of the tone (mostly how much of its colour the thing chooses by itself). */
export type Made = readonly [Stuff, Tone, number?];

export const ZINC: Made = ['steel', [0.34, 0.35, 0.36]];
export const DARK: Made = ['steel', [0.036, 0.038, 0.043]];
export const IRON: Made = ['steel', [0.017, 0.018, 0.02]];
export const WHITE: Made = ['steel', [0.7, 0.7, 0.68]];
/** painted as the thing likes */
export const OWN: Made = ['steel', [0.95, 0.95, 0.95], 1];
export const BOARD: Made = ['slat', [0.29, 0.16, 0.075]];
export const CONCRETE: Made = ['concrete', [0.38, 0.37, 0.345]];
export const GRANITE: Made = ['granite', [0.31, 0.295, 0.28]];
export const BLACK: Made = ['polish', [0.03, 0.03, 0.033]];
export const RED: Made = ['polish', [0.125, 0.056, 0.046]];
export const BRONZE: Made = ['bronze', [0.115, 0.078, 0.046]];
/** nobody sees what is behind */
export const DIM: Made = ['pane', [0.5, 0.56, 0.58], 0];
export const CLEAR: Made = ['pane', [0.42, 0.5, 0.5], 1];
export const LED: Made = ['glow', [1, 0.87, 0.68]];

export const mold = (make: (m: Mold) => void): Solid => {
  const m = new Mold(0, 0, 0);
  make(m);
  return m.done();
};

/** Made when it is seen for the first time: nobody waits for fountains on a street that has none. */
export function model(near: (m: Mold) => void, far: ((m: Mold) => void) | null, close: number, reach: number, shade = true): Model {
  let [a, b]: (Solid | undefined)[] = [];
  return { close, reach, shade, get near() { return (a ??= mold(near)); }, get far() { return far ? (b ??= mold(far)) : undefined; } };
}

const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Point): Point => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const along = (a: Point, ...steps: [Point, number][]): Point => steps.reduce<Point>((p, [d, k]) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], a);

type Run = [number, number, number, number];
/** Four corners, counter-clockwise for somebody who looks at them. */
export function face(m: Mold, a: Point, b: Point, c: Point, d: Point, [stuff, tone, own]: Made, run?: Run): void {
  const [ab, ad] = [less(b, a), less(d, a)];
  m.quad(a, b, c, d, unit(cross(ab, less(c, a))), run ?? [0, a[2], Math.hypot(...ab), a[2] + Math.hypot(...ad)], stuff, tone, own);
}
/** Three corners, counter-clockwise. */
export function three(m: Mold, a: Point, b: Point, c: Point, [stuff, tone, own]: Made): void {
  const ab = less(b, a);
  const n = unit(cross(ab, less(c, a)));
  const [long, high] = [Math.hypot(...ab), Math.hypot(...less(c, a))];
  m.triangle(m.vertex(...a, ...n, 0, 0, stuff, tone, own), m.vertex(...b, ...n, long, 0, stuff, tone, own), m.vertex(...c, ...n, long / 2, high, stuff, tone, own));
}
/** An upright rectangle from its left to its right end, for somebody who stands before it. */
export const wall = (m: Mold, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], low: number, high: number, made: Made, run?: Run): void => face(m, [ax, ay, low], [bx, by, low], [bx, by, high], [ax, ay, high], made, run);
/** A flat rectangle, seen from above or from below. */
export const lid = (m: Mold, x0: number, y0: number, x1: number, y1: number, z: number, made: Made, below = false): void =>
  below ? face(m, [x0, y1, z], [x1, y1, z], [x1, y0, z], [x0, y0, z], made, [0, 0, x1 - x0, y1 - y0]) : face(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], made, [0, 0, x1 - x0, y1 - y0]);

/** A box around x, y with its foot at z; `sides` = front, back, left, right, top, down. */
export function block(m: Mold, x: number, y: number, z: number, wide: number, deep: number, tall: number, made: Made, sides = 'fblrtd'): void {
  const [x0, x1, y0, y1, top] = [x - wide / 2, x + wide / 2, y - deep / 2, y + deep / 2, z + tall];
  if (sides.includes('f')) wall(m, [x1, y1], [x0, y1], z, top, made);
  if (sides.includes('b')) wall(m, [x0, y0], [x1, y0], z, top, made);
  if (sides.includes('r')) wall(m, [x1, y0], [x1, y1], z, top, made);
  if (sides.includes('l')) wall(m, [x0, y1], [x0, y0], z, top, made);
  if (sides.includes('t')) lid(m, x0, y0, x1, y1, top, made);
  if (sides.includes('d')) lid(m, x0, y0, x1, y1, z, made, true);
}

/** Like a box, but its top has another size than its foot: plinths, poles, roofs. */
export function taper(m: Mold, x: number, y: number, low: number, high: number, [w0, d0]: readonly [number, number], [w1, d1]: readonly [number, number], made: Made, sides = 'fblrt'): void {
  const at = (sx: number, sy: number, top: boolean): Point => [x + (sx * (top ? w1 : w0)) / 2, y + (sy * (top ? d1 : d0)) / 2, top ? high : low];
  const side = (ax: number, ay: number, bx: number, by: number) => face(m, at(ax, ay, false), at(bx, by, false), at(bx, by, true), at(ax, ay, true), made);
  if (sides.includes('f')) side(1, 1, -1, 1);
  if (sides.includes('b')) side(-1, -1, 1, -1);
  if (sides.includes('r')) side(1, -1, 1, 1);
  if (sides.includes('l')) side(-1, 1, -1, -1);
  if (sides.includes('t') && w1 > 0.01 && d1 > 0.01) lid(m, x - w1 / 2, y - d1 / 2, x + w1 / 2, y + d1 / 2, high, made);
  if (sides.includes('d')) lid(m, x - w0 / 2, y - d0 / 2, x + w0 / 2, y + d0 / 2, low, made, true);
}

/** A bar with four sides from a to b, `wide` across (or east to west if it stands), `thick` the other way. Boards get their grain along. */
export function beam(m: Mold, a: Point, b: Point, wide: number, thick: number, made: Made, ends = true): void {
  const t = unit(less(b, a));
  const s: Point = Math.abs(t[2]) > 0.99 ? [1, 0, 0] : unit(cross(t, [0, 0, 1]));
  const u = cross(t, s);
  const long = Math.hypot(...less(b, a));
  const [stuff, tone, own] = made;
  const corner = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([p, q]) => [(p * wide) / 2, (q * thick) / 2] as const);
  const at = (o: Point, k: number): Point => along(o, [s, corner[k][0]], [u, corner[k][1]]);
  const foot = stuff === 'slat' ? 0 : Math.min(a[2], b[2]);
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    const [normal, size] = k % 2 ? [u, wide] : [s, thick];
    const n: Point = k < 2 ? normal : [-normal[0], -normal[1], -normal[2]];
    if (stuff === 'slat') m.quad(at(b, k), at(a, k), at(a, next), at(b, next), n, [0, 0, long, size], stuff, tone, own);
    else m.quad(at(a, k), at(a, next), at(b, next), at(b, k), n, [0, foot, size, foot + long], stuff, tone, own);
  }
  if (!ends) return;
  m.quad(at(b, 0), at(b, 1), at(b, 2), at(b, 3), t, [0, 0, thick, wide], stuff, tone, own);
  m.quad(at(a, 3), at(a, 2), at(a, 1), at(a, 0), [-t[0], -t[1], -t[2]], [0, 0, thick, wide], stuff, tone, own);
}

/** A round bar along points; its radius may change from one to the next. */
export function tube(m: Mold, points: Point[], radius: number | number[], sides: number, [stuff, tone, own]: Made): void {
  // across the plane of its sharpest bend: it hardly ever turns into that direction, and must not
  let [side, sharp]: [Point | null, number] = [null, 0.01];
  for (let i = 2; i < points.length; i++) {
    const across = cross(unit(less(points[i - 1], points[i - 2])), unit(less(points[i], points[i - 1])));
    if (Math.hypot(...across) > sharp) [side, sharp] = [unit(across), Math.hypot(...across)];
  }
  let [run, before]: [number, number[]] = [points[0][2], []];
  points.forEach((p, i) => {
    const t = unit(less(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
    // carried along from ring to ring, so that the bar does not twist
    const old: Point = side ?? (Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]);
    side = unit(along(old, [t, -(old[0] * t[0] + old[1] * t[1] + old[2] * t[2])]));
    const other = cross(t, side);
    const r = typeof radius === 'number' ? radius : radius[i];
    if (i) run += Math.hypot(...less(p, points[i - 1]));
    const ring: number[] = [];
    for (let k = 0; k <= sides; k++) {
      const [c, s] = [Math.cos((k / sides) * 2 * Math.PI), Math.sin((k / sides) * 2 * Math.PI)];
      const n = along([0, 0, 0], [side, c], [other, s]);
      const round = (k / sides) * 2 * Math.PI * r;
      ring.push(m.vertex(...along(p, [n, r]), ...n, stuff === 'slat' ? run : round, stuff === 'slat' ? round : run, stuff, tone, own));
    }
    for (let k = 0; i && k < sides; k++) {
      m.triangle(before[k], before[k + 1], ring[k + 1]);
      m.triangle(before[k], ring[k + 1], ring[k]);
    }
    before = ring;
  });
}

/** Rings on top of each other, from the foot up: x, y, z of the middle, half width, half depth. Sharp = every storey has an edge of its own. */
export function loft(m: Mold, rings: readonly (readonly [number, number, number, number, number])[], sides: number, [stuff, tone, own]: Made, sharp = false, from = 0, to = 2 * Math.PI): void {
  const at = (i: number, a: number): Point => [rings[i][0] + rings[i][3] * Math.cos(a), rings[i][1] + rings[i][4] * Math.sin(a), rings[i][2]];
  const angle = (k: number) => from + ((to - from) * k) / sides;
  const row = (i: number, low: number, high: number, run: number): number[] => {
    const out: number[] = [];
    const wide = Math.max(rings[i][3], rings[i][4], 0.02);
    for (let k = 0; k <= sides; k++) {
      const a = angle(k);
      const round: Point = [-Math.max(rings[i][3], 0.01) * Math.sin(a), Math.max(rings[i][4], 0.01) * Math.cos(a), 0];
      const n = unit(cross(round, less(at(high, a), at(low, a))));
      out.push(m.vertex(...at(i, a), ...n, a * wide, run, stuff, tone, own));
    }
    return out;
  };
  let run = rings[0][2];
  let low = row(0, 0, 1, run);
  for (let i = 1; i < rings.length; i++) {
    run += Math.hypot(rings[i][2] - rings[i - 1][2], rings[i][3] - rings[i - 1][3]);
    const high = sharp ? row(i, i - 1, i, run) : row(i, i - 1, Math.min(i + 1, rings.length - 1), run);
    for (let k = 0; k < sides; k++) {
      if (rings[i - 1][3] > 0.001) m.triangle(low[k], low[k + 1], high[k + 1]);
      if (rings[i][3] > 0.001) m.triangle(low[k], high[k + 1], high[k]);
    }
    low = sharp && i < rings.length - 1 ? row(i, i, i + 1, run) : high;
  }
}
/** Turned on a lathe: radius and height, from the foot up. */
export const lathe = (m: Mold, x: number, y: number, profile: readonly (readonly [number, number])[], sides: number, made: Made, sharp = false): void => loft(m, profile.map(([r, z]) => [x, y, z, r, r] as const), sides, made, sharp);
export const ball = (m: Mold, x: number, y: number, z: number, r: number, sides: number, made: Made, tall = 1): void => {
  const rows = Math.max(Math.round(sides / 2), 3);
  loft(m, Array.from({ length: rows + 1 }, (_, i) => [x, y, z - Math.cos((i / rows) * Math.PI) * r * tall, Math.sin((i / rows) * Math.PI) * r, Math.sin((i / rows) * Math.PI) * r] as const), sides, made);
};

/** A round plate around p that looks to n. */
export function disc(m: Mold, p: Point, n: Point, r: number, sides: number, [stuff, tone, own]: Made): void {
  const right: Point = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : unit(cross([0, 0, 1], n));
  const up = cross(n, right);
  const middle = m.vertex(...p, ...n, 0, 0, stuff, tone, own);
  let last = -1;
  for (let k = 0; k <= sides; k++) {
    const [c, s] = [Math.cos((k / sides) * 2 * Math.PI) * r, Math.sin((k / sides) * 2 * Math.PI) * r];
    const next = m.vertex(...along(p, [right, c], [up, s]), ...n, c, s, stuff, tone, own);
    if (k) m.triangle(middle, last, next);
    last = next;
  }
}

/** Paper behind glass. sort: 0 = an advertisement, 0.5 = a map, 1 = a list; lit = how bright it is from behind. */
export const poster = (m: Mold, a: readonly [number, number], b: readonly [number, number], low: number, high: number, sort: number, lit: number): void => wall(m, a, b, low, high, ['poster', [Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]) / (high - low) / 4, 1), sort, lit]], [0, 0, 1, 1]);

/** A wire that hangs through. Four numbers of the tone: colour and how thick, in units of 5 cm. */
export function wire(m: Mold, a: Point, b: Point, sag: number, thick: number, tone: Tone = [0.02, 0.02, 0.022], parts = 8): void {
  const at = (i: number): Point => {
    const t = i / parts;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - 4 * sag * t * (1 - t)];
  };
  let before = [0, 0];
  for (let i = 0; i <= parts; i++) {
    const n = unit(less(at(Math.min(i + 1, parts)), at(Math.max(i - 1, 0))));
    const pair = [-1, 1].map((s) => m.vertex(...at(i), ...n, s, i, 'cable', tone, Math.min(thick / 0.05, 1)));
    if (i) {
      m.triangle(before[0], before[1], pair[1]);
      m.triangle(before[0], pair[1], pair[0]);
    }
    before = pair;
  }
}

/** Letters one metre high: strokes on a plan, x to the right, y up. */
const LETTERS: Record<string, readonly (readonly number[])[]> = {
  А: [[0, 0, 0.32, 1, 0.64, 0], [0.12, 0.32, 0.52, 0.32]], Б: [[0.5, 1, 0, 1, 0, 0, 0.36, 0, 0.52, 0.14, 0.52, 0.42, 0.36, 0.56, 0, 0.56]], Г: [[0, 0, 0, 1, 0.48, 1]],
  Д: [[0, -0.16, 0, 0, 0.7, 0, 0.7, -0.16], [0.1, 0, 0.24, 1, 0.58, 1, 0.58, 0]], Е: [[0.5, 0, 0, 0, 0, 1, 0.5, 1], [0, 0.5, 0.42, 0.5]], И: [[0, 1, 0, 0, 0.55, 1, 0.55, 0]],
  К: [[0, 0, 0, 1], [0.5, 1, 0, 0.45], [0.14, 0.58, 0.55, 0]], Л: [[0, 0, 0.12, 0.1, 0.24, 1, 0.6, 1, 0.6, 0]], М: [[0, 0, 0, 1, 0.36, 0.35, 0.72, 1, 0.72, 0]], Н: [[0, 0, 0, 1], [0.55, 0, 0.55, 1], [0, 0.5, 0.55, 0.5]],
  О: [[0.16, 0, 0.44, 0, 0.6, 0.18, 0.6, 0.82, 0.44, 1, 0.16, 1, 0, 0.82, 0, 0.18, 0.16, 0]], Р: [[0, 0, 0, 1, 0.38, 1, 0.53, 0.86, 0.53, 0.58, 0.38, 0.44, 0, 0.44]], С: [[0.54, 0.84, 0.4, 1, 0.15, 1, 0, 0.82, 0, 0.18, 0.15, 0, 0.4, 0, 0.54, 0.16]], Т: [[0, 1, 0.62, 1], [0.31, 1, 0.31, 0]],
  У: [[0, 1, 0.3, 0.42], [0.6, 1, 0.22, 0, 0.06, 0]], Ф: [[0.15, 0.22, 0.6, 0.22, 0.75, 0.38, 0.75, 0.7, 0.6, 0.86, 0.15, 0.86, 0, 0.7, 0, 0.38, 0.15, 0.22], [0.375, 0, 0.375, 1.04]], Я: [[0.53, 0, 0.53, 1, 0.15, 1, 0, 0.86, 0, 0.6, 0.15, 0.46, 0.53, 0.46], [0.3, 0.46, 0, 0]],
  W: [[0, 1, 0.2, 0, 0.42, 0.75, 0.64, 0, 0.84, 1]], C: [[0.54, 0.84, 0.4, 1, 0.15, 1, 0, 0.82, 0, 0.18, 0.15, 0, 0.4, 0, 0.54, 0.16]], P: [[0, 0, 0, 1, 0.38, 1, 0.53, 0.86, 0.53, 0.58, 0.38, 0.44, 0, 0.44]],
};
export const wordWide = (text: string): number => [...text].reduce((w, c) => w + (LETTERS[c] ? Math.max(...LETTERS[c].flatMap((l) => l.filter((_, i) => i % 2 === 0))) + 0.24 : 0.4), -0.24);
/** A word of flat strokes; p = the left end of its line, way = where one reads, on the plan. */
export function word(m: Mold, text: string, p: Point, [dx, dy]: readonly [number, number], size: number, made: Made, bold = 0.15): void {
  let from = 0;
  const [stuff, tone, own] = made;
  const n: Point = [dy, -dx, 0];
  for (const c of text) {
    const strokes = LETTERS[c];
    if (!strokes) {
      from += 0.4;
      continue;
    }
    let wide = 0;
    for (const s of strokes) {
      for (let i = 0; i < s.length; i += 2) wide = Math.max(wide, s[i]);
      for (let i = 2; i < s.length; i += 2) {
        const [ax, ay, bx, by] = [s[i - 2], s[i - 1], s[i], s[i + 1]];
        const d = Math.hypot(bx - ax, by - ay) || 1;
        const [tx, ty] = [((bx - ax) / d) * bold * 0.5, ((by - ay) / d) * bold * 0.5];
        const at = (x: number, y: number): Point => [p[0] + dx * (from + x) * size, p[1] + dy * (from + x) * size, p[2] + y * size];
        m.quad(at(ax - tx + ty, ay - ty - tx), at(bx + tx + ty, by + ty - tx), at(bx + tx - ty, by + ty + tx), at(ax - tx - ty, ay - ty + tx), n, [0, 0, d * size, bold * size], stuff, tone, own);
      }
    }
    from += wide + 0.24;
  }
}

/**
 * A thread of water along points, the way it flows, as two ribbons that cross; r.x runs over its width, r.y along it.
 * What `falls` is thinner. `light` = the lamp under it.
 */
export function jet(m: Mold, line: Point[], wide: number | number[], phase: number, light: Tone = [0.75, 0.9, 1], falls = false): void {
  for (const s of [0, 1]) {
    let [run, before]: [number, number[]] = [0, []];
    line.forEach((p, i) => {
      const q = line[Math.min(i + 1, line.length - 1)];
      const o = line[Math.max(i - 1, 0)];
      const [dx, dy] = [q[0] - o[0], q[1] - o[1]];
      const d = Math.hypot(dx, dy);
      // across the way it flies, and level; one that goes straight up has two sides of its own
      const [ax, ay] = d > 0.01 ? (s ? [dy / d, -dx / d] : [dx / d, dy / d]) : s ? [1, 0] : [0, 1];
      if (i) run += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1], p[2] - line[i - 1][2]);
      const half = typeof wide === 'number' ? wide : wide[i];
      const lift = d > 0.01 && !s ? 0.5 : 0;
      const pair = [-1, 1].map((k) => m.vertex(p[0] + ax * k * half * (lift ? 0.4 : 1), p[1] + ay * k * half * (lift ? 0.4 : 1), p[2] - k * half * lift, ay, -ax, 0, k, run, 'jet', light, (falls ? 0.5 : 0) + phase * 0.49));
      if (i) {
        m.triangle(before[0], before[1], pair[1]);
        m.triangle(before[0], pair[1], pair[0]);
      }
      before = pair;
    });
  }
}
