/**
 * Fountains. The map knows nothing but their edge: a wall of granite stands there, the water behind it
 * lies level and goes down the hill in steps, and jets rise in rows or in a ring.
 */
import earcut from 'earcut';
import type { Site } from './lines.ts';
import { jet } from './models-parts.ts';
import type { Mold, Point, Tone } from './mold.ts';
import { depth } from './places.ts';
import { chance, type Line } from './raster.ts';

/** x, y and what runs from this corner to the next one: its wall, the border of a block, a fall of water, the foot of one */
export type Corner = [number, number, number];
const [WALL, CUT, FALL, FOOT] = [0, 1, 2, 3];
const STONES: Tone[] = [[0.4, 0.38, 0.35], [0.3, 0.285, 0.275], [0.165, 0.105, 0.09]];
/** what burns under the water at night */
const LIGHTS: Tone[] = [[0.75, 0.9, 1], [0.3, 0.6, 1], [1, 0.86, 0.6], [0.35, 0.9, 0.85]];
const WATER: Tone = [0.03, 0.06, 0.06];
/** thickness of the wall, how high it stands over the ground, how far under its top the water ends */
const [THICK, TALL, BELOW] = [0.34, 0.44, 0.12];

const between = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);
const flat = (s: Corner[]) => Float32Array.from(s.flatMap(([x, y]) => [x, y]));

/** The part of a shape for which `side` is not less than nothing; the new edge is called `made`. */
export function cut(s: Corner[], side: (x: number, y: number) => number, made: number): Corner[] {
  const out: Corner[] = [];
  s.forEach(([x, y, edge], i) => {
    const [ex, ey] = s[(i + 1) % s.length];
    const [a, b] = [side(x, y), side(ex, ey)];
    if (a >= 0) out.push([x, y, edge]);
    if (a >= 0 !== b >= 0) out.push([x + ((ex - x) * a) / (a - b), y + ((ey - y) * a) / (a - b), a >= 0 ? made : edge]);
  });
  return out;
}
/** Edges of one kind that hang together. */
function runs(s: Corner[]): [number, Line][] {
  const out: [number, Line][] = [];
  const from = Math.max(s.findIndex((c, i) => c[2] !== s[(i + s.length - 1) % s.length][2]), 0);
  s.forEach((_, i) => {
    const [[x, y, edge], [ex, ey]] = [s[(from + i) % s.length], s[(from + i + 1) % s.length]];
    const last = out[out.length - 1];
    if (last?.[0] === edge) last[1].push(ex, ey);
    else out.push([edge, [x, y, ex, ey]]);
  });
  return out;
}
/** Corners against the clock: outside is to the right of whoever walks along. */
export function turned(ring: Float32Array): Corner[] {
  let area = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) area += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  const out: Corner[] = [];
  for (let i = 0; i < ring.length; i += 2) out.push([ring[i], ring[i + 1], WALL]);
  return area < 0 ? out.reverse() : out;
}
const back = (l: Line): Line => l.map((_, i) => l[l.length - 2 - i + 2 * (i % 2)]);

/** A shape seen from above, all of it at one height. */
export function sheet(m: Mold, s: Corner[], put: (x: number, y: number) => number): void {
  const k = s.map(([x, y]) => put(x, y));
  const t = earcut(s.flatMap(([x, y]) => [x, y]));
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [s[t[i]], s[t[i + 1]], s[t[i + 2]]];
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) m.triangle(k[t[i]], k[t[i + 1]], k[t[i + 2]]);
    else m.triangle(k[t[i]], k[t[i + 2]], k[t[i + 1]]);
  }
}

/** Water that goes straight up and comes down around itself. */
function upright(m: Mold, x: number, y: number, z: number, tall: number, phase: number, light: Tone): void {
  const at = (h: number): Point => [x, y, z + h * tall];
  jet(m, [at(0), at(0.55), at(1)], [0.05, 0.075, 0.15], phase, light);
  jet(m, [at(1.03), at(0.62), at(0)], [0.05, 0.16 + 0.03 * tall, 0.2 + 0.06 * tall], phase, light, true);
  foam(m, x, y, z, 0.3 + 0.1 * tall, phase, light);
}
/** Where water comes down it is white. */
function foam(m: Mold, x: number, y: number, z: number, wide: number, phase: number, light: Tone): void {
  const mid = m.vertex(x, y, z + 0.03, 0, 0, 1, 0, 0.4, 'jet', light, 0.5 + phase * 0.49);
  const ring = [0, 1, 2, 3, 4, 5].map((k) => m.vertex(x + Math.cos((k * Math.PI) / 3) * wide, y + Math.sin((k * Math.PI) / 3) * wide, z + 0.03, 0, 0, 1, 1, (k % 2) * 0.6, 'jet', light, 0.5 + phase * 0.49));
  ring.forEach((v, k) => m.triangle(mid, v, ring[(k + 1) % 6]));
}
/** A thread from x, y that comes down `far` metres farther on. */
function arc(m: Mold, x: number, y: number, z: number, dx: number, dy: number, far: number, tall: number, phase: number, light: Tone): void {
  jet(m, [0, 0.14, 0.3, 0.5, 0.7, 0.86, 1].map((t): Point => [x + dx * far * t, y + dy * far * t, z + 4 * tall * t * (1 - t)]), [0.025, 0.03, 0.036, 0.045, 0.055, 0.07, 0.09], phase, light);
  foam(m, x + dx * far, y + dy * far, z, 0.28, phase, light);
}

/** All of a fountain that lies in the square of `size` metres at x0, y0; the blocks beside it draw the rest. */
export function basin({ still: m, level }: Site, rings: Float32Array[], x0: number, y0: number, size: number, random: number): void {
  const ring = turned(rings[0]);
  const [xs, ys] = [ring.map((c) => c[0]), ring.map((c) => c[1])];
  const [west, east, south, north] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (east < x0 || west > x0 + size || north < y0 || south > y0 + size) return;
  const [cx, cy] = [(west + east) / 2, (south + north) / 2];
  const tone = STONES[Math.floor(random * 2.99)];
  const light = LIGHTS[Math.floor((random * 7.7) % 4)];
  const mine = (x: number, y: number) => x >= x0 && x < x0 + size && y >= y0 && y < y0 + size;

  // ---- downhill, and how many steps it takes
  const e = between(Math.max(east - west, north - south) / 2, 2, 12);
  let [gx, gy] = [level(cx - e, cy) - level(cx + e, cy), level(cx, cy - e) - level(cx, cy + e)];
  const steep = Math.hypot(gx, gy);
  [gx, gy] = steep > 1e-3 ? [gx / steep, gy / steep] : [0, 1];
  const down = (x: number, y: number) => (x - cx) * gx + (y - cy) * gy;
  const [top, end] = [Math.min(...ring.map(([x, y]) => down(x, y))), Math.max(...ring.map(([x, y]) => down(x, y)))];
  const ground = ring.map(([x, y]) => level(x, y));
  const steps = between(Math.round((Math.max(...ground) - Math.min(...ground)) / 0.6), 1, 10);
  const edge = (k: number) => top + ((end - top) * k) / steps;
  const pools = Array.from({ length: steps }, (_, k) => {
    let s = ring;
    if (k) s = cut(s, (x, y) => down(x, y) - edge(k), FOOT);
    if (k < steps - 1) s = cut(s, (x, y) => edge(k + 1) - down(x, y), FALL);
    const under = s.map(([x, y]) => level(x, y));
    return { s, rim: Math.max(...under) + TALL, deep: Math.max(...under) - Math.min(...under) + TALL + 0.2 };
  });

  pools.forEach(({ s, rim, deep }, k) => {
    if (s.length < 3) return;
    const water = rim - BELOW;
    const own = [(x: number) => x - x0, (x: number) => x0 + size - x, (_: number, y: number) => y - y0, (_: number, y: number) => y0 + size - y].reduce((p, side) => (p.length > 2 ? cut(p, side, CUT) : p), s);
    if (own.length > 2) {
      sheet(m, own, (x, y) => m.vertex(x, y, water, 0, 0, 1, x - cx, y - cy, 'water', WATER, 1));
      const parts = runs(own);
      parts.forEach(([kind, line], i) => {
        if (kind === WALL) {
          m.pull(line, [[-THICK, -0.5], [-THICK, 0], [0.04, 0]], () => rim, 'granite', tone, 0, random, false, 1);
          m.pull(back(line), [[0, -deep], [0, -0.07], [-0.04, -0.07], [-0.04, 0]], () => rim, 'granite', tone, 0, random);
          // a post at each end of it that has a fall beside it
          for (const s of [1, -1]) {
            if (parts[(i + s + parts.length) % parts.length][0] !== FALL) continue;
            const [x, y, bx, by] = s > 0 ? [...line.slice(-2), ...line.slice(-4, -2)] : line;
            const d = Math.hypot(bx - x, by - y) || 1;
            const [dx, dy] = [(bx - x) / d, (by - y) / d];
            m.box(x + dx * 0.2 + (dy * s * THICK) / 2, y + dy * 0.2 - (dx * s * THICK) / 2, rim - deep, 0.5, THICK + 0.16, deep + 0.1, dx, dy, 'granite', tone, random);
          }
        } else if (kind === FALL) {
          const fall = Math.max(rim - pools[k + 1].rim, 0.05);
          m.pull(back(line), [[0, -fall - 0.4], [0, -0.015], [0.3, -0.015]], () => water, 'granite', tone, 0, random, false, 1);
          // water runs over it as wide as it is
          let before: number[] = [];
          for (let q = 0; q < line.length; q += 2) {
            const pair = [[0, 0.012, 0], [0.05, -0.06, 0.1], [0.13, -fall, 0.1 + fall]].map(([out, h, run]) => m.vertex(line[q] + gx * out, line[q + 1] + gy * out, water + h, gx, gy, 0, 0, run, 'jet', light, 0.3));
            for (let j = 0; before.length && j < 2; j++) {
              m.triangle(before[j], before[j + 1], pair[j + 1]);
              m.triangle(before[j], pair[j + 1], pair[j]);
            }
            before = pair;
          }
        }
      });
    }
    jets(s, water);
  });

  // ---- islands
  for (const hole of rings.slice(1)) {
    const s = turned(hole);
    const [hx, hy] = [s.reduce((a, c) => a + c[0], 0) / s.length, s.reduce((a, c) => a + c[1], 0) / s.length];
    const pool = pools.find((_, k) => down(hx, hy) <= edge(k + 1) + 1e-6);
    if (!mine(hx, hy) || !pool) continue;
    m.pull(back(runs(s)[0][1]), [[0, -0.6], [0, 0]], () => pool.rim, 'granite', tone, 0, random, false, 1);
    sheet(m, s, (x, y) => m.vertex(x, y, pool.rim, 0, 0, 1, x - hx, y - hy, 'granite', tone, random));
  }

  // ---- jets
  function jets(s: Corner[], z: number): void {
    const rooms = [flat(s), ...rings.slice(1)];
    // along its longest side
    let [long, dx, dy] = [0, 1, 0];
    s.forEach(([x, y], i) => {
      const [ex, ey] = s[(i + 1) % s.length];
      const d = Math.hypot(ex - x, ey - y);
      if (d > long + 0.01) [long, dx, dy] = [d, (ex - x) / d, (ey - y) / d];
    });
    const [u, v] = [s.map(([x, y]) => (x - cx) * dx + (y - cy) * dy), s.map(([x, y]) => (y - cy) * dx - (x - cx) * dy)];
    const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)];
    const [length, wide, mid] = [u1 - u0, v1 - v0, (v0 + v1) / 2];
    const at = (a: number, b: number): Point => [cx + dx * a - dy * b, cy + dy * a + dx * b, z];
    const phase = (x: number, y: number) => chance(x * 3, y * 3, 91);
    const rise = (x: number, y: number, tall: number) => {
      if (mine(x, y) && depth(rooms, x, y) > 0.45) upright(m, x, y, z, tall, phase(x, y), light);
    };
    const edgy = s.length < 7 || steps > 1;
    if (!edgy && Math.abs(length - wide) < 0.15 * wide) {
      // a round one: threads from the rim to the middle, the tallest jet there
      const R = wide / 2;
      const [px, py] = at((u0 + u1) / 2, mid);
      rise(px, py, between(0.42 * R + 0.8, 1.3, 5));
      const n = Math.round(between((2 * Math.PI * R) / 1.5, 6, 26));
      for (let i = 0; i < n; i++) {
        const [c, q] = [Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)];
        const [x, y] = [px + c * R * 0.84, py + q * R * 0.84];
        if (mine(x, y) && depth(rooms, x, y) > 0.2) arc(m, x, y, z, -c, -q, R * 0.5, 0.25 * R + 0.35, phase(x, y), light);
        if (R > 6 && i % 2) rise(px + c * R * 0.42, py + q * R * 0.42, 0.24 * R + 0.5);
      }
      return;
    }
    const rows = wide > 15 ? [0, -0.27, 0.27] : [0];
    const gap = Math.max(between(wide / 4, 1.3, 2.8), (length * rows.length) / 42);
    const n = Math.max(Math.floor((length - 1) / gap), 1);
    const tall = between(0.17 * wide + 1, 1.1, 4.2);
    for (let i = 0; i <= n; i++) {
      const a = (u0 + u1) / 2 + (i - n / 2) * gap;
      // taller towards the middle of the row
      for (const r of rows) rise(...(at(a, mid + r * wide).slice(0, 2) as [number, number]), tall * (r ? 0.62 : 1) * (0.7 + 0.3 * Math.cos((i / n - 0.5) * Math.PI)));
      if (wide < 4.5) continue;
      for (const w of [-1, 1]) {
        const [x, y] = at(a + gap / 2, mid + w * (wide / 2 - THICK - 0.25));
        const far = between(wide * 0.3, 1.2, 4.5);
        if (i < n && mine(x, y) && depth(rooms, x, y) > 0.2) arc(m, x, y, z, dy * w, -dx * w, far, 0.36 * far + 0.25, phase(x, y), light);
      }
    }
  }
}
