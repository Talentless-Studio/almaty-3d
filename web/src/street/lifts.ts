/** Cable cars and chair lifts: masts, ropes, cabins that go round and round, and a place in one of them. */
import { DoubleSide, Mesh, type PerspectiveCamera, Sphere, Vector3, Vector4 } from 'three';
import type { City } from '../city/city.ts';
import type { Names } from '../search.ts';
import type { Hands } from './hands.ts';
import { beam, block, DARK, DIM, disc, IRON, type Made, model, OWN, tube, wire, ZINC } from './models-parts.ts';
import { Mold, type Point } from './mold.ts';
import type { Shadows } from './shadows.ts';
import { solid } from './solid.ts';
import { STILL_FRAGMENT, STILL_VERTEX } from './still.ts';
import { type Kind, Things } from './things.ts';
import { lens, look, type Mover, type Stand } from './walk.ts';

const RAD = Math.PI / 180;
/** Half the way between the rope up and the rope down, metres. */
const GAUGE = 2.7;
/** How far the floor of a cabin is under the rope. */
export const FLOOR = 3.86;
/** The cable car to the hill over the city, by its name. */
export const KOK_TOBE = /к[оө]к.?т[оө]бе/i;
/** Farther away nobody sees a cabin. */
const REACH = 1500;

export interface Rope {
  kind: string;
  names: Names;
  /** x, y, height over the sea of the rope: the two stations and the masts between them */
  posts: [number, number, number][];
  /** height of the masts */
  tall: number[];
  /** metres from the lower station to every post */
  run: number[];
  length: number;
  chairs: boolean;
  gap: number;
  pace: number;
  /** where the first cabin is by now, metres along the whole loop */
  turned: number;
}

export interface Lift {
  kind: string;
  names: [ru: string, kk: string, en: string];
  points: number[];
  pylons: number[];
}

/** Masts high enough for everything that lies under the rope. */
export function string(lift: Lift, ground: (x: number, y: number) => number): Rope {
  const { kind, names: [ru, kk, en], points, pylons } = lift;
  const chairs = kind === 'chair_lift' || kind === 'drag_lift';
  const at = (i: number): [number, number] => [points[2 * i], points[2 * i + 1]];
  const n = points.length / 2;
  let marks: [number, number][] = [at(0), ...pylons.filter((i) => i > 0 && i < n - 1).map(at), at(n - 1)];
  // nobody has drawn its masts
  marks = marks.flatMap((p, i) => {
    if (!i) return [p];
    const [a, b] = [marks[i - 1], p];
    const parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (pylons.length ? 700 : 170));
    return Array.from({ length: parts }, (_, k): [number, number] => [a[0] + ((b[0] - a[0]) * (k + 1)) / parts, a[1] + ((b[1] - a[1]) * (k + 1)) / parts]);
  });
  if (ground(...marks[0]) > ground(...marks.at(-1)!)) marks.reverse();
  const last = marks.length - 1;
  const tall: number[] = marks.map((_, i) => (i === 0 || i === last ? 5.6 : chairs ? 8 : 12));
  // over the houses of a quarter, over the tops of the trees
  const free = chairs ? 5 : 13.5;
  for (let again = 0; again < 40; again++) {
    let fine = true;
    for (let i = 1; i < marks.length; i++) {
      const [a, b] = [marks[i - 1], marks[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [za, zb] = [ground(...a) + tall[i - 1], ground(...b) + tall[i]];
      let miss = 0;
      for (let k = 1; k < 12; k++) {
        const t = k / 12;
        const z = za + (zb - za) * t - sagOf(long) * 4 * t * (1 - t);
        // next to a station the rope comes down
        const near = Math.min(i === 1 ? long * t : 1e9, i === last ? long * (1 - t) : 1e9);
        miss = Math.max(miss, Math.min(free, 1.5 + near * 0.16) - (z - ground(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)));
      }
      if (miss <= 0) continue;
      fine = false;
      if (i - 1 > 0) tall[i - 1] = Math.min(tall[i - 1] + miss * 0.6 + 0.3, 48);
      if (i < last) tall[i] = Math.min(tall[i] + miss * 0.6 + 0.3, 48);
    }
    if (fine) break;
  }
  const posts = marks.map(([x, y], i): [number, number, number] => [x, y, ground(x, y) + tall[i]]);
  const run = [0];
  for (let i = 1; i <= last; i++) run.push(run[i - 1] + Math.hypot(posts[i][0] - posts[i - 1][0], posts[i][1] - posts[i - 1][1], posts[i][2] - posts[i - 1][2]));
  const length = run[last];
  const loop = 2 * length;
  const want = chairs ? 15 : 96;
  return { kind, names: { ru, kk: kk || ru, en: en || ru }, posts, tall, run, length, chairs, gap: loop / Math.max(Math.round(loop / want), 2), pace: chairs ? 2.3 : 5, turned: 0 };
}
const sagOf = (long: number) => (long * long) / 9000;

/** The place on the rope after `s` metres from the lower station. `side` 1 = the rope that goes up, on its right. */
export function along(r: Rope, s: number, side: 1 | -1): { x: number; y: number; z: number; heading: number; slope: number } {
  const t = Math.min(Math.max(s, 0), r.length);
  let i = 1;
  while (i < r.run.length - 1 && r.run[i] < t) i++;
  const [a, b] = [r.posts[i - 1], r.posts[i]];
  const share = (t - r.run[i - 1]) / (r.run[i] - r.run[i - 1] || 1);
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy) || 1;
  const sag = sagOf(long);
  return {
    x: a[0] + dx * share + (dy / long) * GAUGE * side,
    y: a[1] + dy * share - (dx / long) * GAUGE * side,
    z: a[2] + (b[2] - a[2]) * share - sag * 4 * share * (1 - share),
    heading: Math.atan2(dx, dy) / RAD + (side < 0 ? 180 : 0),
    slope: ((b[2] - a[2]) / long - (sag * 4 * (1 - 2 * share)) / long) * side,
  };
}
/** The same for a place on the whole loop: up first, down after. */
export const cabinAt = (r: Rope, s: number) => {
  const t = ((s % (2 * r.length)) + 2 * r.length) % (2 * r.length);
  return t < r.length ? along(r, t, 1) : along(r, 2 * r.length - t, -1);
};

// ------------------------------------------------------------ what hangs there

const RUBBER: Made = ['rubber', [0.03, 0.03, 0.032]];
const PALE: Made = ['steel', [0.62, 0.63, 0.63]];
const PAD: Made = ['cloth', [0.05, 0.05, 0.058]];
/** cabins of the hill over the city: every one has a colour of its own */
const COATS: [number, number, number][] = [[0.42, 0.028, 0.026], [0.022, 0.115, 0.34], [0.55, 0.40, 0.045], [0.055, 0.24, 0.12], [0.62, 0.63, 0.62], [0.42, 0.028, 0.026]];

const hanger = (m: Mold, low: number) => {
  block(m, 0, 0, -0.16, 0.12, 0.72, 0.26, DARK);
  tube(m, [[0, 0, -0.05], [0.34, 0, -0.42], [0.36, 0, low + 0.35], [0, 0, low]], 0.05, 6, ZINC);
};
/** The outside of a cabin, its grip on the rope at the origin. */
const cabin = (m: Mold) => {
  const [low, sill, high] = [-3.92, -3.02, -1.7];
  const [w, d] = [1.02, 1.24];
  hanger(m, high + 0.1);
  // rounded in plan: eight corners
  const c = 0.3;
  const ring = (k: number): [number, number][] => [[w * k, -d * k + c], [w * k, d * k - c], [w * k - c, d * k], [-w * k + c, d * k], [-w * k, d * k - c], [-w * k, -d * k + c], [-w * k + c, -d * k], [w * k - c, -d * k]];
  const rows: [number, number, Made][] = [[low, 0.86, DARK], [low + 0.1, 0.96, OWN], [sill, 1, OWN], [sill + 0.05, 1, DIM], [high - 0.06, 0.93, DIM], [high, 0.95, PALE], [high + 0.12, 0.84, PALE]];
  for (let r = 1; r < rows.length; r++) {
    const [[z0, k0, made], [z1, k1]] = [rows[r - 1], rows[r]];
    const [a, b] = [ring(k0), ring(k1)];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const p = (q: [number, number], z: number): Point => [q[0], q[1], z];
      const [A, B, C, D] = [p(a[i], z0), p(a[j], z0), p(b[j], z1), p(b[i], z1)];
      const [ux, uy, uz, vx, vy, vz] = [B[0] - A[0], B[1] - A[1], B[2] - A[2], D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      const n: Point = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(...n) || 1;
      m.quad(A, B, C, D, [n[0] / size, n[1] / size, n[2] / size], [0, 0, Math.hypot(ux, uy), Math.hypot(vx, vy, vz)], made[0], made[1], made[2]);
    }
  }
  const cap = (z: number, k: number, up: 1 | -1, made: Made) => {
    const pts = ring(k);
    const middle = m.vertex(0, 0, z, 0, 0, up, 0, 0, made[0], made[1], made[2]);
    const rim = pts.map(([x, y]) => m.vertex(x, y, z, 0, 0, up, x, y, made[0], made[1], made[2]));
    rim.forEach((v, i) => (up > 0 ? m.triangle(middle, v, rim[(i + 1) % 8]) : m.triangle(middle, rim[(i + 1) % 8], v)));
  };
  cap(high + 0.12, 0.84, 1, PALE);
  cap(low, 0.86, -1, DARK);
  // posts between the windows, and the gap of the door
  for (const [x, y] of [[w, -0.42], [w, 0.42], [-w, -0.42], [-w, 0.42]] as const) beam(m, [x * 1.004, y, sill], [x * 0.94, y * 0.94, high - 0.05], 0.05, 0.05, DARK, false);
  beam(m, [w * 1.0, 0, low + 0.12], [w * 0.945, 0, high - 0.05], 0.03, 0.02, RUBBER, false);
};
const cabinFar = (m: Mold) => {
  block(m, 0, 0, -3.92, 1.95, 2.35, 0.9, OWN, 'fblrd');
  block(m, 0, 0, -3.02, 1.9, 2.3, 1.2, DIM, 'fblr');
  block(m, 0, 0, -1.82, 1.8, 2.2, 0.12, PALE, 'fblrt');
  block(m, 0.2, 0, -1.7, 0.09, 0.09, 1.7, ZINC, 'fblr');
};
/** What one sees of a cabin from its bench: no panes, the wind may come in. */
const inside = (m: Mold) => {
  const [low, sill, high] = [-FLOOR, -2.98, -1.66];
  const [w, d] = [1.0, 1.22];
  hanger(m, high + 0.1);
  block(m, 0, 0, low - 0.06, 2 * w - 0.1, 2 * d - 0.1, 0.06, RUBBER, 'td');
  const post = (x: number, y: number, r = 0.022) => tube(m, [[x, y, low], [x * 1.01, y * 1.01, sill], [x * 0.95, y * 0.95, high]], r, 6, PALE);
  for (const x of [-w, w]) for (const y of [-d + 0.26, d - 0.26]) post(x, y);
  for (const y of [-d, d]) for (const x of [-w + 0.26, w - 0.26]) post(x, y);
  for (const x of [-w, w]) {
    block(m, x, 0, low, 0.035, 2 * d - 0.52, sill - low, OWN, 'lrt');
    beam(m, [x, -d + 0.26, sill], [x, d - 0.26, sill], 0.07, 0.05, DARK);
    beam(m, [x * 0.95, -d + 0.26, high], [x * 0.95, d - 0.26, high], 0.09, 0.07, PALE);
  }
  for (const y of [-d, d]) {
    block(m, 0, y, low, 2 * w - 0.52, 0.035, sill - low, OWN, 'fbt');
    beam(m, [-w + 0.26, y, sill], [w - 0.26, y, sill], 0.07, 0.05, DARK);
    beam(m, [-w + 0.26, y * 0.95, high], [w - 0.26, y * 0.95, high], 0.09, 0.07, PALE);
    // a bench along each of the two ends
    block(m, 0, y * 0.78, low + 0.38, 1.5, 0.42, 0.07, PAD);
    block(m, 0, y * 0.78, low, 1.3, 0.3, 0.38, DARK, 'fblr');
  }
  for (const [ax, ay, bx, by] of [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]] as const) {
    const a: [number, number] = ax ? [ax * w, by * (d - 0.26)] : [bx * (w - 0.26), ay * d];
    const b: [number, number] = bx ? [bx * w, ay * (d - 0.26)] : [ax * (w - 0.26), by * d];
    beam(m, [a[0], a[1], sill], [b[0], b[1], sill], 0.07, 0.05, DARK);
    beam(m, [a[0] * 0.95, a[1] * 0.95, high], [b[0] * 0.95, b[1] * 0.95, high], 0.09, 0.07, PALE);
  }
  block(m, 0, 0, high + 0.02, 2 * w - 0.12, 2 * d - 0.12, 0.05, PALE, 'td');
  // where the hanger holds the roof
  beam(m, [-0.5, 0, high - 0.03], [0.5, 0, high - 0.03], 0.16, 0.05, ZINC);
};
const chair = (m: Mold) => {
  const seat = -2.75;
  block(m, 0, 0, -0.14, 0.1, 0.5, 0.22, DARK);
  tube(m, [[0, 0, -0.05], [0, -0.3, -0.5], [0, -0.34, -1.5], [0, -0.32, -1.72]], 0.035, 6, ZINC);
  tube(m, [[-0.98, -0.3, seat + 0.1], [-0.98, -0.32, -1.78], [-0.86, -0.32, -1.72], [0.86, -0.32, -1.72], [0.98, -0.32, -1.78], [0.98, -0.3, seat + 0.1]], 0.026, 6, ZINC);
  block(m, 0, 0.02, seat, 1.9, 0.5, 0.07, PAD);
  block(m, 0, -0.27, seat + 0.09, 1.9, 0.06, 0.52, PAD);
  tube(m, [[-0.94, -0.2, seat + 0.62], [-0.94, 0.3, seat + 0.3], [0.94, 0.3, seat + 0.3], [0.94, -0.2, seat + 0.62]], 0.018, 5, ZINC);
  tube(m, [[0, 0.3, seat + 0.3], [0, 0.46, seat - 0.42]], 0.016, 5, ZINC);
  tube(m, [[-0.6, 0.46, seat - 0.42], [0.6, 0.46, seat - 0.42]], 0.016, 5, ZINC);
};
const chairFar = (m: Mold) => {
  block(m, 0, 0, -2.75, 1.9, 0.5, 0.08, PAD);
  block(m, 0, -0.27, -2.66, 1.9, 0.06, 0.5, PAD, 'fb');
  block(m, 0, -0.32, -2.2, 0.06, 0.06, 2.2, ZINC, 'fblr');
};
/** Three metres tall, to be pulled to the height it needs. */
const mast = (m: Mold) => {
  tube(m, [[0, 0, -0.4], [0, 0, 1.5], [0, 0, 3]], [0.52, 0.42, 0.34], 14, OWN);
  block(m, 0, 0, -0.6, 1.7, 1.7, 0.66, ['concrete', [0.36, 0.35, 0.33]], 'fblrt');
};
/** The bar on top of a mast, the ropes at height 0. */
const arm = (m: Mold) => {
  beam(m, [-GAUGE - 0.5, 0, -0.62], [GAUGE + 0.5, 0, -0.62], 0.34, 0.36, OWN);
  for (const x of [-GAUGE, GAUGE]) {
    beam(m, [x, -1.7, -0.27], [x, 1.7, -0.27], 0.09, 0.2, DARK);
    for (let y = -1.5; y < 1.6; y += 0.5) disc(m, [x + 0.075, y, -0.15], [1, 0, 0], 0.15, 9, RUBBER);
    for (let y = -1.5; y < 1.6; y += 0.5) disc(m, [x - 0.075, y, -0.15], [-1, 0, 0], 0.15, 9, RUBBER);
    // a gangway beside the wheels
    const out = x + Math.sign(x) * 0.52;
    block(m, out, 0, -0.62, 0.42, 3.3, 0.04, IRON);
    tube(m, [[out + Math.sign(x) * 0.2, -1.6, -0.6], [out + Math.sign(x) * 0.2, -1.6, 0.42], [out + Math.sign(x) * 0.2, 1.6, 0.42], [out + Math.sign(x) * 0.2, 1.6, -0.6]], 0.018, 5, ZINC);
  }
};

const KINDS: Record<string, Kind> = {
  cabin: { models: [model(cabin, cabinFar, 130, REACH, false)], hangs: true, colour: (tone) => COATS[Math.floor(tone * COATS.length) % COATS.length] },
  seat: { models: [model(inside, null, 0, 60, false)], hangs: true, colour: (tone) => COATS[Math.floor(tone * COATS.length) % COATS.length] },
  chair: { models: [model(chair, chairFar, 70, 500, false)], hangs: true },
  mast: { models: [model(mast, null, 0, 2600, false)], stretch: (_t, a) => [3, a], colour: () => [0.3, 0.32, 0.33] },
  arm: { models: [model(arm, null, 0, 1500, false)], hangs: true, colour: () => [0.3, 0.32, 0.33] },
};

export class Lifts {
  readonly ropes: Rope[];
  /** how much faster than usual everything runs: somebody has little time */
  rate = 1;
  /** the cabin that somebody sits in: its rope and its number */
  taken: { rope: Rope; cabin: number } | null = null;
  private city: City;
  private things: Things;
  private meshes: Mesh[] = [];
  private posts: Record<string, number[]> = { mast: [], arm: [] };

  constructor(city: City, shadows: Shadows, uniforms: Record<string, { value: unknown }>, lifts: Lift[]) {
    this.city = city;
    const ground = (x: number, y: number) => city.height(x, y);
    this.ropes = lifts.map((l) => string(l, ground));
    this.things = new Things(city, shadows, uniforms, KINDS, true);
    const place = new Vector4();
    const material = Object.assign(city.material(STILL_VERTEX, STILL_FRAGMENT, { ...uniforms, uBlock: { value: place }, uSlot: { value: new Vector4() } }), { side: DoubleSide, alphaToCoverage: true });
    for (const r of this.ropes) {
      const middle = r.posts[Math.floor(r.posts.length / 2)];
      const m = new Mold(0, 0, 0);
      let far = 0;
      for (const side of [1, -1] as const) {
        for (let i = 1; i < r.posts.length; i++) {
          // a little inside of a post, so that it is asked for the right span
          const [a, b] = [along(r, r.run[i - 1] + 0.01, side), along(r, r.run[i] - 0.01, side)];
          const local = (p: typeof a): Point => [p.x - middle[0], p.y - middle[1], p.z - middle[2]];
          const [p, q] = [local(a), local(b)];
          far = Math.max(far, Math.hypot(...p), Math.hypot(...q));
          wire(m, p, q, sagOf(Math.hypot(q[0] - p[0], q[1] - p[1])), 0.045, [0.05, 0.05, 0.055], 24);
        }
      }
      const g = solid(m.done());
      g.boundingSphere = new Sphere(new Vector3(), far + 60);
      const mesh = new Mesh(g, material);
      mesh.position.set(...middle);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.renderOrder = 0.6;
      mesh.visible = false;
      mesh.onBeforeRender = () => {
        place.set(...middle, 0);
        material.uniformsNeedUpdate = true;
      };
      city.scene.add(mesh);
      this.meshes.push(mesh);
      r.posts.forEach(([x, y, z], i) => {
        if (i === 0 || i === r.posts.length - 1) return;
        const { heading } = along(r, r.run[i], 1);
        this.posts.mast.push(x, y, z - r.tall[i], heading * RAD, 1, 0, r.tall[i] - 0.6, 0);
        this.posts.arm.push(x, y, z, heading * RAD, 1, 0, 0, 0);
      });
    }
  }

  /** The number of the cabin that is about to leave a station, 1 = the lower one. */
  next(rope: Rope, up: boolean): number {
    const loop = 2 * rope.length;
    const from = up ? 0 : rope.length;
    let [best, least] = [0, Infinity];
    for (let i = 0; i * rope.gap < loop - 1; i++) {
      const d = (((rope.turned + i * rope.gap - from) % loop) + loop) % loop;
      if (d < least) [least, best] = [d, i];
    }
    return best;
  }

  /** Metres along the loop of a cabin. */
  where(rope: Rope, cabin: number): number {
    const loop = 2 * rope.length;
    return (((rope.turned + cabin * rope.gap) % loop) + loop) % loop;
  }

  /** Before anybody looks: everything that hangs there goes on. */
  run(dt: number): void {
    for (const r of this.ropes) r.turned = (r.turned + dt * r.pace * this.rate) % (2 * r.length);
  }

  update(camera: PerspectiveCamera): void {
    const p = camera.position;
    const lists: Record<string, number[]> = { ...this.posts, cabin: [], chair: [], seat: [] };
    this.ropes.forEach((r, n) => {
      const near = r.posts.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < REACH);
      this.meshes[n].visible = near;
      if (!near) return;
      const count = Math.round((2 * r.length) / r.gap);
      for (let i = 0; i < count; i++) {
        const { x, y, z, heading } = cabinAt(r, r.turned + i * r.gap);
        const mine = this.taken?.rope === r && this.taken.cabin === i;
        const turn = heading * RAD;
        lists[mine ? 'seat' : r.chairs ? 'chair' : 'cabin'].push(x, y, z, turn, 1, (i * 0.618034) % 1, 0, 0);
      }
    });
    this.things.show(Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, Float32Array.from(v)])));
    this.things.update(camera);
    this.city.wires.visible = false;
  }

  hide(): void {
    this.city.wires.visible = true;
    this.things.show({});
    for (const m of this.meshes) m.visible = false;
  }
}

/** Somebody in a cabin: the rope moves them, they only look. */
export class Ride implements Mover {
  at: Stand = { x: 0, y: 0, heading: 180, pitch: 0 };
  z = 0;
  readonly moving = true;
  /** the other station has come */
  onArrive = () => {};
  /** the cabin runs over the wheels of a mast */
  onMast = () => {};
  private hands: Hands;
  /** they come later than the streets */
  private known: () => Lifts | null;
  private roof: (x: number, y: number) => number;
  private calm: boolean;
  private up = true;
  private sway = 0;
  private time = 0;
  private span = 0;

  /** `roof` = metres from the ground to the roof of whatever stands there, 0 for nothing */
  constructor(hands: Hands, lifts: () => Lifts | null, roof: (x: number, y: number) => number, calm: boolean) {
    [this.hands, this.known, this.roof, this.calm] = [hands, lifts, roof, calm];
  }

  /** Whoever rides has them. */
  private lifts(): Lifts {
    return this.known()!;
  }

  /** Takes the next cabin at the lower or at the upper station. */
  start(rope: Rope, up: boolean): void {
    const lifts = this.lifts();
    this.up = up;
    lifts.taken = { rope, cabin: lifts.next(rope, up) };
    // it waits where it comes out of the house of the station
    let out = 2;
    for (let s = 2; s < 60; s += 1) {
      const p = along(rope, up ? s : rope.length - s, up ? 1 : -1);
      if (this.roof(p.x, p.y) > 1) out = s + 3;
    }
    rope.turned -= lifts.where(rope, lifts.taken.cabin) - (up ? out : rope.length + out);
    const { heading } = this.point();
    this.at.heading = (heading + 360) % 360;
    this.at.pitch = -4;
    this.span = 0;
    this.step(0);
  }

  private point() {
    const { rope, cabin } = this.lifts().taken!;
    return cabinAt(rope, this.lifts().where(rope, cabin));
  }

  /** Metres to the end of the ride. */
  get left(): number {
    const lifts = this.lifts();
    const { rope, cabin } = lifts.taken!;
    const s = lifts.where(rope, cabin);
    return this.up ? rope.length - s : 2 * rope.length - s;
  }

  /** The station one gets out at: the nearer one. */
  station(): { x: number; y: number; heading: number } {
    const lifts = this.lifts();
    const { rope } = lifts.taken!;
    const top = this.left < rope.length / 2 === this.up;
    const [x, y] = rope.posts[top ? rope.posts.length - 1 : 0];
    return { x, y, heading: top ? along(rope, rope.length, 1).heading : 180 };
  }

  leave(): void {
    const lifts = this.known();
    if (!lifts) return;
    lifts.taken = null;
    lifts.rate = 1;
  }

  step(dt: number): void {
    const { at, hands } = this;
    const lifts = this.lifts();
    const rope = lifts.taken?.rope;
    if (!rope) return;
    const drag = hands.look();
    const right = hands.stick.x + Number(hands.has('KeyD', 'ArrowRight', 'KeyE')) - Number(hands.has('KeyA', 'ArrowLeft', 'KeyQ'));
    at.heading = (((at.heading - drag.x + right * 70 * dt) % 360) + 360) % 360;
    at.pitch = Math.min(Math.max(at.pitch + drag.y + (Number(hands.has('KeyR')) - Number(hands.has('KeyF'))) * 40 * dt, -70), 70);
    // nobody wants to sit there for a quarter of an hour
    const hurry = hands.has('KeyW', 'ArrowUp', 'ShiftLeft') || hands.stick.y > 0.5;
    const usual = Math.min(Math.max(rope.length / 170, 9.5), 17);
    const pace = this.left < 25 ? 4 : hurry ? usual * 2.2 : usual;
    lifts.rate += (pace / rope.pace - lifts.rate) * (1 - Math.exp(-dt * 1.4));
    this.time += dt;
    const { x, y, z } = this.point();
    this.sway = this.calm ? 0 : Math.sin(this.time * 1.25) * 0.7 + Math.sin(this.time * 0.53) * 0.5;
    Object.assign(at, { x, y });
    this.z = z;
    const { left } = this;
    const span = rope.run.findIndex((r) => r > (this.up ? rope.length - left : left));
    if (span !== this.span && this.span > 0 && span > 0) this.onMast();
    this.span = span;
    if (left > 60) return;
    const next = along(rope, this.up ? rope.length - left + 3.5 : left - 3.5, this.up ? 1 : -1);
    if (left < 4 || this.roof(next.x, next.y) > 1) this.onArrive();
  }

  place(c: PerspectiveCamera): void {
    const { at, z, sway } = this;
    const h = at.heading * RAD;
    look(c, at.x + Math.sin(h) * 0.12, at.y + Math.cos(h) * 0.12, z - FLOOR + 1.43, at.heading, at.pitch, sway);
    lens(c, this.hands.zoom, 6);
  }
}
