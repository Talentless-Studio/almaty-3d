/**
 * Building tiles for the graphics card.
 *
 * Four out of five footprints have four corners, so they are drawn as instances of one little
 * house: 32 bytes a building, the corners in the attributes, the rest is worked out in the
 * vertex shader. All other footprints become walls and a flat roof, 24 bytes a corner, twice.
 *
 * Neither format stores normals or wall lengths per vertex of a triangle. They travel in
 * `flat` varyings, which come from one agreed corner of each triangle (the "provoking"
 * vertex); the index order below makes sure this is a corner that belongs to the face.
 */
import earcut from 'earcut';
import { decode } from '../../../shared/container.ts';
import { type GroundData, groundAt } from './ground.ts';
import { looksOf } from './paint.ts';

export interface TileMesh {
  /** instances: x0 y0 x1 y1 | x2 y2 x3 y3 (dm from the tile corner) | base, height (dm), look, slot | wall, roof (RGB565), ground at the corners (dm over the base, a byte each) */
  boxes: Int16Array<ArrayBuffer>;
  /** vertices: x y z (dm), wall length (dm) | height (dm), look, slot, wall direction | wall, roof (RGB565), highest ground and the one at this corner (dm over the base, a byte each), 0 */
  walls: Int16Array<ArrayBuffer>;
  wallIndex: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
  low: number;
  high: number;
  /** buildings inside the city limits */
  inCity: number;
  /** per slot: centre x, y, base, height, footprint radius (metres), info byte */
  spots: Float32Array<ArrayBuffer>;
  ids: Float64Array<ArrayBuffer>;
}

/** numbers in one instance and in one vertex */
export const BOX_SIZE = 16;
export const WALL_SIZE = 12;
/** `look` = kind (4 bits) | roof shape (2 bits) | wall material (2 bits) | random (8 bits) */
export const PITCHED = 1;
export const FLAT_FACE = 2;
const HOUSE = 0;
const OTHER = 11;

/** On a slope the first floor begins where the ground is highest: the city falls three metres in a hundred. Longer houses go down in steps. */
export const RISE = 2.5;

export interface Standing {
  /** the lowest corner, or the floor a part begins with */
  base: Float32Array;
  /** how much higher the first floor begins, metres: the plinth of a house on a slope */
  rise: Float32Array;
  /** ground at every corner, metres above the sea */
  earth: Float32Array;
}

/** Where every building stands on the ground of this map. */
export function standing({ rings, corners, x, y, raise }: Record<'rings' | 'corners' | 'x' | 'y' | 'raise', Int32Array>, ox: number, oy: number, ground: GroundData): Standing {
  const base = new Float32Array(rings.length);
  const rise = new Float32Array(rings.length);
  const earth = new Float32Array(x.length);
  for (let b = 0, ring = 0, c = 0; b < base.length; b++) {
    let [low, high] = [Infinity, -Infinity];
    for (let r = 0; r < rings[b]; r++, ring++) {
      for (const end = c + corners[ring]; c < end; c++) {
        earth[c] = groundAt(ground, ox + x[c] / 10, oy + y[c] / 10);
        low = Math.min(low, earth[c]);
        high = Math.max(high, earth[c]);
      }
    }
    base[b] = low + raise[b] / 10;
    rise[b] = raise[b] ? 0 : Math.min(high - low, RISE);
  }
  return { base, rise, earth };
}

export function buildTile(bytes: Uint8Array, ground: GroundData, hidden: Set<number>, firstVertex: boolean): TileMesh {
  const { header, raw } = decode(bytes);
  const [ox, oy] = header.origin as [number, number];
  const id = raw('id');
  const info = raw('info');
  const rings = raw('rings');
  const corners = raw('corners');
  const x = raw('x');
  const y = raw('y');
  const height = raw('height');
  const [raise, wall, roof, shape] = ['raise', 'wall', 'roof', 'shape'].map(raw);
  const n = id.length;

  const { base, rise, earth } = standing({ rings, corners, x, y, raise }, ox, oy, ground);
  const spots = new Float32Array(n * 6);
  let low = Infinity;
  let high = -Infinity;
  for (let b = 0, ring = 0, c = 0; b < n; b++) {
    const z = base[b];
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let r = 0; r < rings[b]; r++, ring++) {
      for (const end = c + corners[ring]; c < end; c++) {
        x0 = Math.min(x0, x[c]);
        x1 = Math.max(x1, x[c]);
        y0 = Math.min(y0, y[c]);
        y1 = Math.max(y1, y[c]);
      }
    }
    low = Math.min(low, z);
    high = Math.max(high, z + rise[b] + height[b] / 10);
    spots.set([ox + (x0 + x1) / 20, oy + (y0 + y1) / 20, z, height[b] / 10, Math.hypot(x1 - x0, y1 - y0) / 20, info[b]], b * 6);
  }
  if (!n) low = high = 0;
  low = Math.floor(low - SKIRT);

  const boxes: number[] = [];
  const walls: number[] = [];
  const index: number[] = [];
  const triangle = firstVertex ? (own: number, b: number, c: number) => index.push(own, b, c) : (own: number, b: number, c: number) => index.push(b, c, own);

  for (let b = 0, ring = 0, c = 0; b < n; b++) {
    const first = c;
    const firstRing = ring;
    let count = 0;
    for (let r = 0; r < rings[b]; r++) count += corners[ring + r];
    ring += rings[b];
    c += count;
    if (hidden.has(id[b])) continue;

    const kind = info[b] >> 4;
    let random = Math.floor(((Math.abs(id[b]) * 0.6180339887498949) % 1) * 256);
    const z = Math.round((base[b] - low) * 10);
    const top3 = shape[b] & 7;
    const over = (corner: number) => Math.min(Math.max(Math.round((earth[corner] - base[b]) * 10), 0), 255);
    const looks = (pitched: boolean) => looksOf(kind, random, height[b] / 10, pitched, ox + x[first] / 10, oy + y[first] / 10, wall[b], roof[b], shape[b] >> 3);

    if (rings[b] === 1 && count === 4) {
      // the long side goes first, the ridge of the roof runs along it
      const side = (i: number) => Math.hypot(x[first + ((i + 1) % 4)] - x[first + (i % 4)], y[first + ((i + 1) % 4)] - y[first + (i % 4)]);
      const s = side(0) + side(2) >= side(1) + side(3) ? 0 : 1;
      const p = [0, 1, 2, 3].map((i) => first + ((i + s) % 4));
      if (convex(x, y, p)) {
        const footprint = Math.abs((x[p[2]] - x[p[0]]) * (y[p[3]] - y[p[1]]) - (x[p[3]] - x[p[1]]) * (y[p[2]] - y[p[0]])) / 200;
        // 1 = somebody has written that it is flat, 2 to 4 = gabled, hipped, a pyramid
        const pitched = top3 ? top3 >= 2 && top3 <= 4 : (kind === HOUSE || kind === OTHER) && height[b] <= 85 && footprint < 320 && footprint > 28 && random % 16 !== 0;
        const { wall: w, roof: t, material } = looks(pitched);
        // the shader makes gables of the lower 45 % and hips of the rest
        if (pitched && top3) random = top3 === 2 ? Math.floor(random * 0.44) : 116 + Math.floor(random * 0.54);
        boxes.push(x[p[0]], y[p[0]], x[p[1]], y[p[1]], x[p[2]], y[p[2]], x[p[3]], y[p[3]], z, height[b], kind | (pitched ? PITCHED << 4 : 0) | (material << 6) | (random << 8), b, w, t, over(p[0]) | (over(p[1]) << 8), over(p[2]) | (over(p[3]) << 8));
        continue;
      }
    }

    const { wall: w, roof: t, material } = looks(false);
    const look = kind | (material << 6) | (random << 8);
    const start = walls.length / WALL_SIZE;
    const top = start + count;
    const up = Math.round(rise[b] * 10);
    for (let r = firstRing, q = first; r < ring; q += corners[r], r++) {
      const m = corners[r];
      for (let i = 0; i < m; i++) {
        const [a, d] = [q + i, q + ((i + 1) % m)];
        const [dx, dy] = [x[d] - x[a], y[d] - y[a]];
        // the direction the wall looks at, a full turn = 65536
        const turn = Math.round((Math.atan2(-dx, dy) / (2 * Math.PI)) * 65536) & 65535;
        walls.push(x[a], y[a], z - SKIRT * 10, Math.min(Math.round(Math.hypot(dx, dy)), 32767), height[b], look, b, turn, w, t, up | (over(a) << 8), 0);
      }
    }
    for (let i = 0; i < count; i++) walls.push(x[first + i], y[first + i], z + height[b], 0, height[b], look | (FLAT_FACE << 4), b, 0, w, t, up | (over(first + i) << 8), 0);
    for (let r = firstRing, q = 0; r < ring; q += corners[r], r++) {
      const m = corners[r];
      for (let i = 0; i < m; i++) {
        const [a, d] = [q + i, q + ((i + 1) % m)];
        triangle(start + a, start + d, top + d);
        triangle(start + a, top + d, top + a);
      }
    }
    const flat: number[] = [];
    const holes: number[] = [];
    for (let r = firstRing, q = 0; r < ring; q += corners[r], r++) {
      if (r > firstRing) holes.push(q);
      for (let i = 0; i < corners[r]; i++) flat.push(x[first + q + i], y[first + q + i]);
    }
    const lid = earcut(flat, holes.length ? holes : undefined);
    for (let i = 0; i < lid.length; i += 3) {
      const [p, q, r] = [lid[i], lid[i + 1], lid[i + 2]];
      const turn = (flat[2 * q] - flat[2 * p]) * (flat[2 * r + 1] - flat[2 * p + 1]) - (flat[2 * q + 1] - flat[2 * p + 1]) * (flat[2 * r] - flat[2 * p]);
      if (turn > 0) triangle(top + p, top + q, top + r);
      else triangle(top + p, top + r, top + q);
    }
  }

  const vertices = walls.length / WALL_SIZE;
  return {
    boxes: Int16Array.from(boxes),
    walls: Int16Array.from(walls),
    wallIndex: vertices < 65536 ? Uint16Array.from(index) : Uint32Array.from(index),
    low,
    high,
    inCity: info.reduce((sum, i) => sum + ((i & 12) === 4 ? 1 : 0), 0), // a building of several parts counts once
    spots,
    ids: Float64Array.from(id),
  };
}

/** Walls go this far below the lowest corner, metres. */
export const SKIRT = 3;

function convex(x: Int32Array, y: Int32Array, p: number[]): boolean {
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = [p[i], p[(i + 1) % 4], p[(i + 2) % 4]];
    if ((x[b] - x[a]) * (y[c] - y[b]) - (y[b] - y[a]) * (x[c] - x[b]) <= 0) return false;
  }
  return true;
}
