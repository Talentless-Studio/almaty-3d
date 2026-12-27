/** The elevation grid and the mesh made from it. Runs in the worker and, for `at`, on the page. */
import { decode } from '../../../shared/container.ts';

export interface GroundData {
  west: number;
  south: number;
  step: number;
  /** nodes along one side, 2^k + 1 */
  size: number;
  z: Float32Array<ArrayBuffer>;
  /** how much higher the simplified mesh is at every node, centimetres (`meshOver`) */
  over?: Int16Array<ArrayBuffer>;
}

export function readGround(bytes: Uint8Array): GroundData {
  const { header, raw } = decode(bytes);
  const { origin, step, cols, rows } = header as unknown as { origin: [number, number]; step: number; cols: number; rows: number };
  if (cols !== rows) throw new Error('the ground must be square');
  const scale = header.arrays.z.scale ?? 1;
  const q = raw('z');
  const z = new Float32Array(cols * rows);
  // undo the plane predictor: a running sum along x and along y
  for (let j = 0; j < rows; j++) {
    let sum = 0;
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      sum += q[k];
      q[k] = sum + (j ? q[k - cols] : 0);
      z[k] = q[k] * scale;
    }
  }
  return { west: origin[0], south: origin[1], step, size: cols, z };
}

function between(g: GroundData, z: Float32Array | Int16Array, x: number, y: number): number {
  const fx = Math.min(Math.max((x - g.west) / g.step, 0), g.size - 1.001);
  const fy = Math.min(Math.max((y - g.south) / g.step, 0), g.size - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const u = fx - i;
  const v = fy - j;
  const k = j * g.size + i;
  return (z[k] * (1 - u) + z[k + 1] * u) * (1 - v) + (z[k + g.size] * (1 - u) + z[k + g.size + 1] * u) * v;
}

export const groundAt = (g: GroundData, x: number, y: number): number => between(g, g.z, x, y);

/** Height of the ground as the map draws it: in the mountains several metres off, see `groundMesh`. */
export const drawnAt = (g: GroundData, x: number, y: number): number => groundAt(g, x, y) + (g.over ? between(g, g.over, x, y) / 100 : 0);

export interface GroundMesh {
  /** grid x, grid y, height in half metres, openness to the sky 0..65535 */
  vertices: Uint16Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

/**
 * A right-triangulated irregular network (Evans, Kirkpatrick, Townsend 2001; the idea is known
 * from Mapbox's Martini): big triangles where the ground is flat, small ones on the ridges.
 * `tolerance` is the allowed height error in metres at a point.
 */
export function groundMesh(g: GroundData, tolerance: (x: number, y: number) => number): GroundMesh {
  const { size, z } = g;
  const last = size - 1;
  const error = new Float32Array(size * size);
  const own = (i: number, j: number, di: number, dj: number) => {
    const k = j * size + i;
    const off = dj * size + di;
    return Math.abs((z[k - off] + z[k + off]) / 2 - z[k]) / tolerance(g.west + i * g.step, g.south + j * g.step);
  };
  // from the smallest triangles up; a point inherits the errors of the points it would hide
  for (let h = 1; h <= last / 2; h *= 2) {
    // long side along an axis
    for (let j = 0; j <= last; j += h) {
      for (let i = (j / h) % 2 ? 0 : h; i <= last; i += 2 * h) {
        const alongX = (i / h) % 2 === 1;
        let e = alongX ? own(i, j, h, 0) : own(i, j, 0, h);
        if (h > 1) {
          const q = h / 2;
          for (const [a, b] of [[q, q], [q, -q], [-q, q], [-q, -q]]) {
            if (i + a >= 0 && i + a <= last && j + b >= 0 && j + b <= last) e = Math.max(e, error[(j + b) * size + i + a]);
          }
        }
        error[j * size + i] = e;
      }
    }
    // long side along a diagonal
    for (let j = h; j < last; j += 2 * h) {
      for (let i = h; i < last; i += 2 * h) {
        const main = ((i - h) / (2 * h) + (j - h) / (2 * h)) % 2 === 0;
        error[j * size + i] = Math.max(own(i, j, h, main ? h : -h), error[j * size + i - h], error[j * size + i + h], error[(j - h) * size + i], error[(j + h) * size + i]);
      }
    }
  }

  const slots = new Int32Array(size * size).fill(-1);
  const points: number[] = [];
  const index: number[] = [];
  const vertex = (i: number, j: number) => {
    const k = j * size + i;
    if (slots[k] < 0) {
      slots[k] = points.length;
      points.push(k);
    }
    return slots[k];
  };
  const split = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void => {
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && error[my * size + mx] > 1) {
      split(cx, cy, ax, ay, mx, my);
      split(bx, by, cx, cy, mx, my);
    } else {
      index.push(vertex(ax, ay), vertex(cx, cy), vertex(bx, by)); // counter-clockwise from above
    }
  };
  split(0, 0, last, last, last, 0);
  split(last, last, 0, 0, 0, last);

  const open = openness(g);
  const vertices = new Uint16Array(points.length * 4);
  points.forEach((k, n) => {
    vertices[4 * n] = k % size;
    vertices[4 * n + 1] = Math.floor(k / size);
    vertices[4 * n + 2] = Math.round(z[k] * 2);
    vertices[4 * n + 3] = Math.round(open[k] * 65535);
  });
  return { vertices, index: Uint32Array.from(index) };
}

/** What the mesh makes of every node, centimetres over the real ground: whatever is built exactly has to meet it at its edges. */
export function meshOver({ z, size }: GroundData, { vertices, index }: GroundMesh): Int16Array<ArrayBuffer> {
  const over = new Int16Array(size * size);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [4 * index[t], 4 * index[t + 1], 4 * index[t + 2]];
    const [ax, ay, bx, by, cx, cy] = [vertices[a], vertices[a + 1], vertices[b], vertices[b + 1], vertices[c], vertices[c + 1]];
    const whole = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    const [i1, j1] = [Math.max(ax, bx, cx), Math.max(ay, by, cy)];
    for (let j = Math.min(ay, by, cy); j <= j1; j++) {
      for (let i = Math.min(ax, bx, cx); i <= i1; i++) {
        const u = (bx - i) * (cy - j) - (cx - i) * (by - j);
        const v = (cx - i) * (ay - j) - (ax - i) * (cy - j);
        const w = whole - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const drawn = (vertices[a + 2] * u + vertices[b + 2] * v + vertices[c + 2] * w) / whole / 2;
        over[j * size + i] = Math.round((drawn - z[j * size + i]) * 100);
      }
    }
  }
  return over;
}

/** Valleys are darker than ridges: height against the average around it, at two scales. */
function openness({ z, size, step }: GroundData): Float32Array {
  const near = blur(z, size, 5);
  const far = blur(near, size, 24);
  const out = new Float32Array(z.length);
  for (let k = 0; k < z.length; k++) {
    const a = (z[k] - near[k]) / (5 * step);
    const b = (z[k] - far[k]) / (24 * step);
    out[k] = Math.min(Math.max(0.72 + a * 1.5 + b * 1.3, 0.12), 1);
  }
  return out;
}

function blur(src: Float32Array, size: number, radius: number): Float32Array {
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  for (let axis = 0; axis < 2; axis++) {
    const stride = axis ? size : 1;
    const jump = axis ? 1 : size;
    for (let line = 0; line < size; line++) {
      const base = line * jump;
      let sum = a[base] * (radius + 1);
      for (let i = 1; i <= radius; i++) sum += a[base + i * stride];
      for (let i = 0; i < size; i++) {
        b[base + i * stride] = sum / (2 * radius + 1);
        sum += a[base + Math.min(i + radius + 1, size - 1) * stride] - a[base + Math.max(i - radius, 0) * stride];
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

/**
 * One texel a node: slope to the east, slope to the north, how much of the moon reaches it.
 * The mountains throw their shadow over the valleys. The sun has a texture of its own, because it moves.
 */
export function groundLight(g: GroundData, moon: Vec3): Uint8Array<ArrayBuffer> {
  const { size, z, step } = g;
  const out = new Uint8Array(size * size * 4);
  const shade = shadow(g, moon);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = j * size + i;
      const l = i ? k - 1 : k;
      const r = i < size - 1 ? k + 1 : k;
      const d = j ? k - size : k;
      const u = j < size - 1 ? k + size : k;
      const gx = (z[r] - z[l]) / ((r - l) * step);
      const gy = (z[u] - z[d]) / (((u - d) / size) * step);
      out[4 * k] = pack(gx);
      out[4 * k + 1] = pack(gy);
      out[4 * k + 2] = Math.round(shade[k] * 255);
      out[4 * k + 3] = 255;
    }
  }
  return out;
}

/** How much of the sun reaches every node, 0..255. */
export function sunShade(g: GroundData, [x, y, z]: Vec3): Uint8Array<ArrayBuffer> {
  // below the horizon it lights nothing; on it, the shadows would be endless
  const shade = shadow(g, [x, y, Math.max(z, 0.012)]);
  return Uint8Array.from(shade, (v) => Math.round(v * 255));
}

/** Slopes are stored with a square root, small ones matter more. Limit: 4, a 76 degree wall. */
const pack = (v: number) => Math.round((Math.sign(v) * Math.sqrt(Math.min(Math.abs(v), 4) / 4) * 0.5 + 0.5) * 255);

export type Vec3 = [number, number, number];

/** Light at every node, swept from the side of the light: the height of the shadow is carried from node to node. */
function shadow({ size, z, step }: GroundData, [lx, ly, lz]: Vec3): Float32Array {
  const flat = Math.hypot(lx, ly);
  const major = Math.max(Math.abs(lx), Math.abs(ly));
  const alongX = Math.abs(lx) >= Math.abs(ly);
  const drop = ((step * flat) / major) * (lz / flat);
  const side = (alongX ? ly : lx) / major;
  const from = (alongX ? lx : ly) > 0 ? size - 1 : 0;
  const dir = from ? -1 : 1;
  const top = new Float32Array(size * size);
  const out = new Float32Array(size * size);
  for (let n = 0; n < size; n++) {
    const a = from + dir * n;
    for (let b = 0; b < size; b++) {
      const k = alongX ? b * size + a : a * size + b;
      let s = -1e9;
      if (n) {
        // the point one step towards the light, between two nodes of the previous row
        const p = Math.min(Math.max(b + side, 0), size - 1.001);
        const i = Math.floor(p);
        const t = p - i;
        const q0 = alongX ? i * size + a - dir : (a - dir) * size + i;
        const q1 = alongX ? q0 + size : q0 + 1;
        s = Math.max(z[q0], top[q0]) * (1 - t) + Math.max(z[q1], top[q1]) * t - drop;
      }
      top[k] = s;
      out[k] = Math.min(Math.max((z[k] - s) / 30 + 0.5, 0), 1);
    }
  }
  return out;
}
