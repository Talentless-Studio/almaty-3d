/**
 * Where feet can go at a landmark: its stairs, terraces and the ice of Medeu, found in the triangles
 * of its model. From the ground around it everything is within reach that no step higher than a
 * knee cuts off and that leaves room for a head; the rest of the model is a wall.
 */
import { type GroundData, groundAt } from '../city/ground.ts';
import { MARK_STEP, type MarkMesh } from '../city/marks.ts';

export interface Feet {
  x: number;
  y: number;
  /** metres along a square, squares along a side */
  step: number;
  size: number;
  /** centimetres over `z` */
  floor: Int16Array<ArrayBuffer>;
  z: number;
  /** 1/64 m to the nearest wall, 0 inside of it */
  room: Uint8Array<ArrayBuffer>;
  /** 1 where there is ice */
  ice: Uint8Array<ArrayBuffer>;
}

/** Heights a square knows about: from so many metres under its ground, in slices of half a metre. */
const UNDER = 5;
const SLICE = 0.5;
const SLICES = 32;
const LEVELS = 3;
/** the highest step, and what has to be free over it */
const KNEE = 0.6;
const [SHIN, HEAD] = [0.55, 1.85];

export function feetOf(mesh: MarkMesh, x: number, y: number, radius: number, ground: GroundData, step = radius > 100 ? 0.75 : 0.5): Feet {
  const half = radius * 1.05 + 6;
  const size = Math.ceil((2 * half) / step);
  const z = groundAt(ground, x, y);
  const n = size * size;
  const earth = new Float32Array(n);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) earth[k] = groundAt(ground, x - half + (i + 0.5) * step, y - half + (j + 0.5) * step) - z;
  let [low, high] = [Infinity, -Infinity];
  for (const e of earth) [low, high] = [Math.min(low, e), Math.max(high, e)];
  low -= UNDER;
  high += SLICES * SLICE - UNDER;

  const full = new Uint32Array(n);
  const levels = new Float32Array(n * LEVELS).fill(NaN);
  const icy = new Float32Array(n).fill(NaN);
  const fill = (k: number, h: number) => {
    const s = Math.floor((h - earth[k] + UNDER) / SLICE);
    if (s >= 0 && s < SLICES) full[k] |= 1 << s;
  };
  const { spot, index, slots } = mesh;
  const ice = slots.findIndex((s) => s.name === 'ice');
  const p = new Float64Array(9);
  for (let t = 0; t < index.length; t += 3) {
    for (let c = 0; c < 3; c++) {
      const v = index[t + c] * 4;
      // in squares from the corner of the grid, and metres
      p[3 * c] = (spot[v] * MARK_STEP + half) / step;
      p[3 * c + 1] = (spot[v + 1] * MARK_STEP + half) / step;
      p[3 * c + 2] = spot[v + 2] * MARK_STEP;
    }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p;
    const [least, most] = [Math.min(az, bz, cz), Math.max(az, bz, cz)];
    if (least > high || most < low) continue;
    const across = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    // how far the face leans: metres up for every metre along
    const [u, v] = across ? [((bz - az) * (cy - ay) - (cz - az) * (by - ay)) / across, ((cz - az) * (bx - ax) - (bz - az) * (cx - ax)) / across] : [Infinity, 0];
    const lean = Math.hypot(u, v) / step;
    if (lean < 1.4) {
      const [i0, i1] = [Math.max(Math.ceil(Math.min(ax, bx, cx) - 0.5), 0), Math.min(Math.floor(Math.max(ax, bx, cx) - 0.5), size - 1)];
      const [j0, j1] = [Math.max(Math.ceil(Math.min(ay, by, cy) - 0.5), 0), Math.min(Math.floor(Math.max(ay, by, cy) - 0.5), size - 1)];
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const [qx, qy] = [i + 0.5 - ax, j + 0.5 - ay];
          const s = (qx * (cy - ay) - (cx - ax) * qy) / across;
          const r = ((bx - ax) * qy - qx * (by - ay)) / across;
          if (s < -1e-6 || r < -1e-6 || s + r > 1 + 1e-6) continue;
          const k = j * size + i;
          const h = az + u * qx + v * qy;
          fill(k, h);
          // both sides of a face: the models are not sure which one is up
          let l = k * LEVELS;
          const last = l + LEVELS;
          while (l < last && !Number.isNaN(levels[l]) && Math.abs(levels[l] - h) > 0.25) l++;
          if (l < last) levels[l] = Number.isNaN(levels[l]) ? h : Math.max(levels[l], h);
          if (spot[index[t] * 4 + 3] === ice) icy[k] = h;
        }
      }
    }
    if (lean > 0.5) {
      // the lines in which the face cuts the slices
      for (let h = Math.max(least, low) + 0.02; h < Math.min(most, high); h += SLICE * 0.8) {
        let [x0, y0, x1, y1, found] = [0, 0, 0, 0, 0];
        for (let c = 0; c < 9; c += 3) {
          const d = (c + 3) % 9;
          const [h0, h1] = [p[c + 2], p[d + 2]];
          if (h0 < h === h1 < h) continue;
          const f = (h - h0) / (h1 - h0);
          const [px, py] = [p[c] + (p[d] - p[c]) * f, p[c + 1] + (p[d + 1] - p[c + 1]) * f];
          if (found++) [x1, y1] = [px, py];
          else [x0, y0] = [px, py];
        }
        if (found < 2) continue;
        const pieces = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 0.45) || 1;
        for (let q = 0; q <= pieces; q++) {
          const [i, j] = [Math.floor(x0 + ((x1 - x0) * q) / pieces), Math.floor(y0 + ((y1 - y0) * q) / pieces)];
          if (i >= 0 && j >= 0 && i < size && j < size) fill(j * size + i, h);
        }
      }
    }
  }

  // ---- from the edge of the grid to everything that can be reached
  const free = (k: number, h: number) => {
    const s0 = Math.max(Math.floor((h + SHIN - earth[k] + UNDER) / SLICE), 0);
    const s1 = Math.min(Math.floor((h + HEAD - earth[k] + UNDER) / SLICE), SLICES - 1);
    for (let s = s0; s <= s1; s++) if (full[k] & (1 << s)) return false;
    return true;
  };
  // under the ice and the stands of a rink there is only the dark
  const hollow = (k: number) => ice >= 0 && [0, 1, 2].some((l) => levels[k * LEVELS + l] > earth[k] + 0.3);
  const height = (k: number, l: number) => (l ? levels[k * LEVELS + l - 1] : hollow(k) ? NaN : earth[k]);
  const been = new Uint8Array(n);
  const queue = new Int32Array(n * (LEVELS + 1));
  let end = 0;
  const go = (k: number, l: number) => {
    been[k] |= 1 << l;
    queue[end++] = k * (LEVELS + 1) + l;
  };
  for (let i = 0; i < size; i++) for (const k of [i, n - 1 - i, i * size, i * size + size - 1]) if (!been[k] && free(k, earth[k])) go(k, 0);
  // somebody has the key to the rink
  for (let k = 0; k < n; k++) for (let l = 1; l <= LEVELS; l++) if (Math.abs(height(k, l) - icy[k]) < 0.01) go(k, l);
  for (let at = 0; at < end; at++) {
    const k = Math.floor(queue[at] / (LEVELS + 1));
    const h = height(k, queue[at] % (LEVELS + 1));
    const i = k % size;
    for (const to of [i ? k - 1 : -1, i < size - 1 ? k + 1 : -1, k - size, k + size]) {
      if (to < 0 || to >= n) continue;
      for (let l = 0; l <= LEVELS; l++) {
        const other = height(to, l);
        // NaN answers no
        if (!(been[to] & (1 << l)) && Math.abs(other - h) <= KNEE && free(to, other)) go(to, l);
      }
    }
  }

  const floor = new Int16Array(n);
  const far = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let top = -Infinity;
    for (let l = 0; l <= LEVELS; l++) if (been[k] & (1 << l)) top = Math.max(top, height(k, l));
    far[k] = top === -Infinity ? 0 : 99;
    floor[k] = Math.round((top === -Infinity ? earth[k] : top) * 100);
  }
  // nobody jumps from a terrace: its edge is a wall as well, from both sides
  const ledge = (KNEE + 0.05) * 100;
  for (let k = 0; k < n; k++) for (const to of [k + 1, k + size]) if (to < n && (to !== k + 1 || to % size) && far[k] && far[to] && Math.abs(floor[k] - floor[to]) > ledge) far[k] = far[to] = 0.5;

  // ---- how far it is to a wall: there and back over the grid
  const near = (k: number, i: number, o: number) => {
    const row = k + o * size;
    if (row >= 0 && row < n) {
      const [side, slant] = [far[row] + 1, 1.414];
      let least = Math.min(far[k], side);
      if (i) least = Math.min(least, far[row - 1] + slant);
      if (i < size - 1) least = Math.min(least, far[row + 1] + slant);
      far[k] = least;
    }
  };
  for (let k = 0; k < n; k++) {
    near(k, k % size, -1);
    if (k % size) far[k] = Math.min(far[k], far[k - 1] + 1);
  }
  for (let k = n - 1; k >= 0; k--) {
    near(k, k % size, 1);
    if (k % size < size - 1) far[k] = Math.min(far[k], far[k + 1] + 1);
  }
  const room = new Uint8Array(n);
  for (let k = 0; k < n; k++) room[k] = Math.min(Math.max(far[k] - 0.5, 0) * step * 64, 255);
  return { x: x - half, y: y - half, step, size, floor, z, room, ice: Uint8Array.from(icy, (h, k) => Number(Math.abs(h * 100 - floor[k]) < 2)) };
}

const inside = (f: Feet, x: number, y: number) => x > f.x + f.step && y > f.y + f.step && x < f.x + (f.size - 1) * f.step && y < f.y + (f.size - 1) * f.step;

/** Metres over the sea, NaN where the landmark has nothing to say. */
export function floorOf(f: Feet, x: number, y: number): number {
  if (!inside(f, x, y)) return NaN;
  const k = Math.floor((y - f.y) / f.step) * f.size + Math.floor((x - f.x) / f.step);
  return f.z + f.floor[k] / 100;
}

/** Metres to the nearest wall of the landmark. */
export function roomOf(f: Feet, x: number, y: number): number {
  if (!inside(f, x, y)) return 4;
  const [fx, fy] = [(x - f.x) / f.step - 0.5, (y - f.y) / f.step - 0.5];
  const [i, j] = [Math.floor(fx), Math.floor(fy)];
  const [u, v] = [fx - i, fy - j];
  const k = j * f.size + i;
  const r = f.room;
  return ((r[k] * (1 - u) + r[k + 1] * u) * (1 - v) + (r[k + f.size] * (1 - u) + r[k + f.size + 1] * u) * v) / 64;
}

export const icyAt = (f: Feet, x: number, y: number): boolean => inside(f, x, y) && f.ice[Math.floor((y - f.y) / f.step) * f.size + Math.floor((x - f.x) / f.step)] === 1;
