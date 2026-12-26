/** Roads and rivers as strips that follow the ground, cut into blocks for culling. */
import earcut from 'earcut';
import { decode } from '../../../shared/container.ts';
import { type GroundData, groundAt } from './ground.ts';

export interface StripBlock {
  /** x, y in metres */
  place: Float32Array<ArrayBuffer>;
  /** height in dm, distance along in metres */
  run: Uint16Array<ArrayBuffer>;
  /** side x, side y (1/79), half width in dm, look */
  side: Int8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  box: [number, number, number, number, number, number];
  /** hangs in the air: cable cars */
  air: boolean;
}

/** metres, by class name in lines.bin */
const WIDTH: Record<string, number> = { motorway: 14, trunk: 13, primary: 13, secondary: 11, tertiary: 9, street: 6.5, service: 4, pedestrian: 6, rail: 3, aerialway: 1.4, river: 9, stream: 2.5, canal: 5 };
const BLOCK = 8000;
/** longest piece without a bend to follow the ground, metres */
const PIECE = 60;

/** `look` = class (4 bits) | one way (bit 4) | bridge (bit 5) | left edge (bit 6) */
export function buildStrips(bytes: Uint8Array, ground: GroundData): StripBlock[] {
  const { header, raw } = decode(bytes);
  const classes = header.classes as string[];
  const unit = header.arrays.x.scale ?? 1;
  const kind = raw('class');
  const lanes = raw('lanes');
  const flags = raw('flags');
  const count = raw('points');
  const xs = raw('x');
  const ys = raw('y');

  const blocks = new Map<string, { data: number[]; index: number[]; air: boolean }>();
  for (let l = 0, at = 0; l < kind.length; at += count[l], l++) {
    if (flags[l] & 2) continue; // tunnels
    const name = classes[kind[l]];
    const px: number[] = [];
    const py: number[] = [];
    for (let i = 0; i < count[l]; i++) {
      const [x, y] = [xs[at + i] * unit, ys[at + i] * unit];
      if (i) {
        const [ax, ay] = [xs[at + i - 1] * unit, ys[at + i - 1] * unit];
        const n = Math.ceil(Math.hypot(x - ax, y - ay) / PIECE);
        for (let k = 1; k < n; k++) {
          px.push(ax + ((x - ax) * k) / n);
          py.push(ay + ((y - ay) * k) / n);
        }
      }
      px.push(x);
      py.push(y);
    }
    const n = px.length;
    const mid = n >> 1;
    const air = name === 'aerialway';
    const key = `${air}:${Math.floor(px[mid] / BLOCK)}:${Math.floor(py[mid] / BLOCK)}`;
    let block = blocks.get(key);
    if (!block) blocks.set(key, (block = { data: [], index: [], air }));
    const width = lanes[l] && kind[l] < 6 ? Math.min(Math.max(lanes[l] * 3.4 + 1, 5), 24) : WIDTH[name];
    const look = kind[l] | (flags[l] & 4 ? 16 : 0) | (flags[l] & 1 ? 32 : 0);
    const lift = air ? 12 : 0;
    let run = 0;
    for (let i = 0; i < n; i++) {
      let [tx, ty] = [0, 0];
      if (i) {
        const d = Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]) || 1;
        tx += (px[i] - px[i - 1]) / d;
        ty += (py[i] - py[i - 1]) / d;
        run += d;
      }
      if (i < n - 1) {
        const d = Math.hypot(px[i + 1] - px[i], py[i + 1] - py[i]) || 1;
        tx += (px[i + 1] - px[i]) / d;
        ty += (py[i + 1] - py[i]) / d;
      }
      const size = Math.hypot(tx, ty) || 1;
      const miter = Math.min(2 / size, 1.6) / (i && i < n - 1 ? 1 : 2);
      const [nx, ny] = [(-ty / size) * miter, (tx / size) * miter];
      const z = groundAt(ground, px[i], py[i]) + lift;
      const first = block.data.length / 8;
      block.data.push(px[i], py[i], z, run, nx, ny, width / 2, look | 64, px[i], py[i], z, run, -nx, -ny, width / 2, look);
      if (i) block.index.push(first - 1, first + 1, first, first - 1, first, first - 2);
    }
  }

  return [...blocks.values()].map(({ data, index, air }) => {
    const n = data.length / 8;
    const place = new Float32Array(n * 2);
    const run = new Uint16Array(n * 2);
    const side = new Int8Array(n * 4);
    const box: StripBlock['box'] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      const [x, y, z, along, nx, ny, half, look] = data.slice(8 * i, 8 * i + 8);
      place.set([x, y], 2 * i);
      run.set([Math.round(z * 10), Math.round(along) % 65536], 2 * i);
      side.set([Math.round(nx * 79), Math.round(ny * 79), Math.round(half * 10), look], 4 * i);
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.min(box[2], z);
      box[3] = Math.max(box[3], x);
      box[4] = Math.max(box[4], y);
      box[5] = Math.max(box[5], z);
    }
    return { place, run, side, index: Uint32Array.from(index), box, air };
  });
}

/** Water, parks and woods as plain triangles: x, y in metres and what it is, for painting into a texture. */
export function buildLand(bytes: Uint8Array): { points: Float32Array<ArrayBuffer>; index: Uint32Array<ArrayBuffer> } {
  const { raw } = decode(bytes);
  const kind = raw('class');
  const rings = raw('rings');
  const corners = raw('corners');
  const x = raw('x');
  const y = raw('y');
  const points = new Float32Array(x.length * 3);
  const index: number[] = [];
  for (let a = 0, ring = 0, c = 0; a < kind.length; a++) {
    const first = c;
    const flat: number[] = [];
    const holes: number[] = [];
    for (let r = 0; r < rings[a]; r++, ring++) {
      if (r) holes.push(flat.length / 2);
      for (const end = c + corners[ring]; c < end; c++) {
        points[3 * c] = x[c];
        points[3 * c + 1] = y[c];
        points[3 * c + 2] = kind[a];
        flat.push(x[c], y[c]);
      }
    }
    for (const i of earcut(flat, holes.length ? holes : undefined)) index.push(first + i);
  }
  return { points, index: Uint32Array.from(index) };
}
