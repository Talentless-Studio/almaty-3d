/**
 * People as they stand: tubes of rings around their bones, arms hanging down. How they move the
 * shader in folk-glsl.ts knows. Metres, grown up, x to the right, front towards +y, soles on z = 0.
 */

/** What a colour belongs to: some come with the person, some are the same for everybody; from `gold` on only the guests of folk-guests.ts have it. */
export const SLOT = {
  skin: 0, face: 1, top: 2, low: 3, shoe: 4, hair: 5, extra: 6, puff: 7, dark: 8, light: 9, print: 10, denim: 11, fur: 12, brolly: 13,
  gold: 14, plaques: 15, hide: 16, sheath: 17, wool: 18, bare: 19, eye: 20, pass: 21, ribbon: 22, suit: 23, trim: 24, visor: 25, steel: 26, hose: 27, rubber: 28, felt: 29, chapan: 30, sash: 31, lacquer: 32, neck: 33,
  boot: 34, coat: 35, linen: 36, kamzol: 37, silver: 38, gown: 39, wood: 40, dough: 41, string: 42, shag: 43,
} as const;
export type Slot = keyof typeof SLOT;

/** Of a pair the left one comes first. `hang` = held in the right hand (over the left arm of whoever leads a rope with the right one) and hanging straight down, `skirt` follows both legs. */
export const BONE = { hips: 0, chest: 1, head: 2, arm: 3, hand: 5, thigh: 7, shin: 9, foot: 11, skirt: 13, hang: 14, trunk: 15, skull: 16, fore: 17, foreShin: 19, hind: 21, hindShin: 23, tail: 25, leash: 26 } as const;

/** Joints: the shader has the same numbers. */
export const HIP = 0.915;
export const KNEE = 0.485;
export const ANKLE = 0.08;
export const SHOULDER = [0.185, 0, 1.415] as const;
export const ELBOW = [0.226, 0, 1.13] as const;
export const NECK = 1.47;
/** Where the wrist is, where fingers begin and where they bend once more; what a closed hand is closed around. */
export const HAND = { wrist: 0.895, knuckle: 0.815, joint: 0.77, x: 0.2365, y: 0.031, grip: [0.203, 0.031, 0.825] } as const;

export interface FigureData {
  place: Float32Array<ArrayBuffer>;
  /** normal (1/127), slot */
  face: Int8Array<ArrayBuffer>;
  /** two bones, how much of the second one, light in the hollows */
  bone: Uint8Array<ArrayBuffer>;
  /** metres around and up, for patterns; on a face metres from the middle between the eyes */
  run: Float32Array<ArrayBuffer>;
  index: Uint16Array<ArrayBuffer>;
}

export type P = readonly [number, number, number];
export interface Vertex {
  p: P;
  /** which way it looks, if that is not how the faces around it lie */
  n?: P;
  slot: number;
  a: number;
  b: number;
  w: number;
  shade: number;
  u: number;
  v: number;
}
export interface Skin {
  a: number;
  b?: number;
  w?: number;
}
/** One ring of a tube: height, half its width, half its depth, its middle, whose bone it is, how light it is there. */
export interface Ring {
  z: number;
  w: number;
  d: number;
  x?: number;
  y?: number;
  skin: Skin;
  shade?: number;
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export class Figure {
  private v: Vertex[] = [];
  private index: number[] = [];
  /** faces of one part are smooth where they meet */
  private part: number[] = [];
  private parts = 0;

  get triangles(): number {
    return this.index.length / 3;
  }

  /** A net of vertices: seen from outside rows go up and columns to the left. */
  net(rows: Vertex[][], close = false): void {
    const part = this.parts++;
    const first = this.v.length;
    const wide = rows[0].length;
    for (const r of rows) this.v.push(...r);
    const at = (j: number, i: number) => first + j * wide + (i % wide);
    for (let j = 1; j < rows.length; j++) {
      for (let i = 1; i < wide + Number(close); i++) {
        for (const [a, b, c] of [[at(j - 1, i), at(j - 1, i - 1), at(j, i - 1)], [at(j - 1, i), at(j, i - 1), at(j, i)]]) {
          const same = (p: number, q: number) => this.v[p].p.every((x, k) => Math.abs(x - this.v[q].p[k]) < 1e-5);
          if (same(a, b) || same(b, c) || same(c, a)) continue;
          this.index.push(a, b, c);
          this.part.push(part);
        }
      }
    }
  }

  /** Loose triangles, counter-clockwise for somebody outside, smooth where they meet. */
  fan(...all: [Vertex, Vertex, Vertex][]): void {
    const part = this.parts++;
    for (const t of all) {
      this.index.push(this.v.length, this.v.length + 1, this.v.length + 2);
      this.v.push(...t);
      this.part.push(part);
    }
  }

  /** Rings around something upright, from the lowest to the highest; `n` corners, squarer than a circle by `square`. */
  tube(slot: Slot, n: number, rings: Ring[], { square = 2.3, top = false, foot = false, from = 0 } = {}): void {
    const row = (r: Ring, k = 1): Vertex[] =>
      Array.from({ length: n }, (_, i) => {
        // the seam is at the back
        const a = -Math.PI / 2 - ((i + from) / n) * 2 * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const f = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square) * k;
        return { p: [(r.x ?? 0) + c * f * r.w, (r.y ?? 0) + s * f * r.d, r.z], slot: SLOT[slot], a: r.skin.a, b: r.skin.b ?? r.skin.a, w: r.skin.w ?? 0, shade: r.shade ?? 1, u: (i / n) * Math.PI * (r.w + r.d), v: r.z };
      });
    const rows = rings.map((r) => row(r));
    if (foot) rows.unshift(row(rings[0], 0));
    if (top) rows.push(row(rings[rings.length - 1], 0));
    this.net(rows, true);
  }

  /** The same lying down, along y: rings are given by y, `w` across, `d` up and down. */
  log(slot: Slot, n: number, rings: (Omit<Ring, 'y' | 'z'> & { y: number; z: number })[], square = 2.2): void {
    const row = (r: (typeof rings)[number], k: number): Vertex[] =>
      Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (i / n) * 2 * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const f = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square) * k;
        return { p: [(r.x ?? 0) + c * f * r.w, r.y, r.z + s * f * r.d], slot: SLOT[slot], a: r.skin.a, b: r.skin.b ?? r.skin.a, w: r.skin.w ?? 0, shade: (r.shade ?? 1) * mix(0.55, 1, clamp(0.5 + s * 0.8)), u: r.y, v: r.z + s * f * r.d };
      });
    this.net([row(rings[0], 0), ...rings.map((r) => row(r, 1)), row(rings[rings.length - 1], 0)], true);
  }

  /** A closed box with softened edges. */
  box(slot: Slot, [x0, y0, z0]: P, [x1, y1, z1]: P, skin: Skin, slim = 0.12): void {
    const [x, y, w, d] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
    const e = Math.min(z1 - z0, w, d) * 0.4;
    const ring = (z: number, k: number): Ring => ({ z, w: w * k, d: d * k, x, y, skin });
    this.tube(slot, 8, [ring(z0, 1 - slim), ring(z0 + e, 1), ring(z1 - e, 1), ring(z1, 1 - slim)], { square: 7, top: true, from: 0.5 });
  }

  done(): FigureData {
    const { v, index, part } = this;
    const sum = new Map<string, [number, number, number]>();
    const key = (i: number, p: number) => `${p}:${v[i].p.map((x) => Math.round(x * 4000)).join()}`;
    const own = new Array<string>(v.length);
    for (let t = 0; t < part.length; t++) {
      const k = [index[3 * t], index[3 * t + 1], index[3 * t + 2]];
      const [a, b, c] = k.map((i) => v[i].p);
      const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (const i of k) {
        own[i] ??= key(i, part[t]);
        const s = sum.get(own[i]) ?? [0, 0, 0];
        sum.set(own[i], [s[0] + n[0], s[1] + n[1], s[2] + n[2]]);
      }
    }
    // vertices nobody uses are gone
    const place: number[] = [];
    const face: number[] = [];
    const bone: number[] = [];
    const run: number[] = [];
    const to = new Map<number, number>();
    const out = index.map((i) => {
      let k = to.get(i);
      if (k !== undefined) return k;
      to.set(i, (k = to.size));
      const [q, n] = [v[i], v[i].n ?? sum.get(own[i])!];
      const l = Math.hypot(...n) || 1;
      place.push(...q.p);
      face.push(...n.map((x) => Math.round((x / l) * 127)), q.slot);
      bone.push(q.a, q.b, Math.round(q.w * 255), Math.round(q.shade * 255));
      run.push(q.u, q.v);
      return k;
    });
    return { place: Float32Array.from(place), face: Int8Array.from(face), bone: Uint8Array.from(bone), run: Float32Array.from(run), index: Uint16Array.from(out) };
  }

  /** What `make` draws for the right side, and once more for the left. */
  both(make: (side: 1 | -1, bone: (of: number) => number) => void): void {
    make(1, (of) => of + 1);
    make(-1, (of) => of);
  }

  vertex(p: P, slot: Slot, skin: Skin, shade = 1, u = p[0], v = p[2]): Vertex {
    return { p, slot: SLOT[slot], a: skin.a, b: skin.b ?? skin.a, w: skin.w ?? 0, shade, u, v };
  }
}

// ------------------------------------------------------------ parts of the body

export const spine = (z: number): Skin => ({ a: BONE.hips, b: BONE.chest, w: soft(0.97, 1.16, z) });

/** z, half width, half depth, middle, light */
type Slice = readonly [number, number, number, number, number?];
const CHEST: Slice[] = [[0.825, 0.192, 0.15, -0.006, 0.6], [0.92, 0.187, 0.142, -0.008], [1.04, 0.166, 0.119, 0], [1.15, 0.163, 0.115, 0.004], [1.255, 0.179, 0.122, 0.006], [1.335, 0.192, 0.119, 0.002], [1.392, 0.199, 0.103, -0.004], [1.431, 0.178, 0.084, -0.008], [1.46, 0.124, 0.071, -0.01], [1.485, 0.068, 0.061, -0.01]];
/** The hem of a shirt goes a little with the legs. */
const shirt = (z: number): Skin => (z < 0.9 ? { a: BONE.hips, b: BONE.skirt, w: 0.45 * soft(0.93, 0.83, z) } : spine(z));
const torso = (f: Figure, slot: Slot, slices: Slice[], n: number, skin = spine): void =>
  f.tube(slot, n, slices.map(([z, w, d, y, shade]) => ({ z, w, d, y, shade, skin: skin(z) })), { square: 2.5 });

interface Sleeve {
  slot: Slot;
  /** where it ends */
  to: number;
  /** thicker than the arm by so many metres */
  loose: number;
}
/** z, half width, half depth, x, y of an arm */
const ARM: [number, number, number, number, number][] = [[0.885, 0.025, 0.028, 0.236, 0.022], [1.01, 0.036, 0.038, 0.233, 0.012], [1.13, 0.038, 0.042, 0.227, 0.001], [1.24, 0.044, 0.05, 0.219, 0], [1.325, 0.046, 0.056, 0.206, -0.001], [1.376, 0.041, 0.055, 0.194, -0.003], [1.41, 0.028, 0.042, 0.18, -0.005], [1.424, 0.012, 0.022, 0.16, -0.007]];
const between = (z: number): [number, number, number, number, number] => {
  let i = 1;
  while (i < ARM.length - 1 && ARM[i][0] < z) i++;
  const [a, b] = [ARM[i - 1], ARM[i]];
  const t = clamp((z - a[0]) / (b[0] - a[0]));
  const [, w, d, x, y] = a.map((v, k) => mix(v, b[k], t));
  return [z, w, d, x, y];
};
function arms(f: Figure, sleeve: Sleeve | null, n: number, slim = 1): void {
  f.both((side, bone) => {
    const ring = ([z, w, d, x, y]: (typeof ARM)[number], loose: number, more = loose * soft(1.445, 1.36, z)): Ring => ({
      z, w: w * slim + more, d: d * slim + more, x: side * (x + more * 0.4), y,
      // under the arm it is dark
      skin: z > 1.2 ? { a: BONE.chest, b: bone(BONE.arm), w: 1 - 0.9 * soft(1.34, 1.435, z) } : { a: bone(BONE.hand), b: bone(BONE.arm), w: soft(1.09, 1.17, z) }, shade: z > 1.4 ? 1 : 0.86,
    });
    const low = sleeve?.to ?? 9;
    if (low > 0.9) f.tube('skin', n, [...ARM.filter((r) => r[0] < Math.min(low, 1.47)), ...(sleeve ? [between(low + 0.03)] : [])].map((r) => ring(r, 0)));
    if (sleeve) f.tube(sleeve.slot, n, [between(low), ...ARM.filter((r) => r[0] > low + 0.02)].map((r, i) => ring(r, sleeve.loose * (i ? 1 : 1.1))));
    // a hand: four fingers in one, and a thumb
    const hand: Skin = { a: bone(BONE.hand) };
    const part = ([z, w, d, x, y]: readonly [number, number, number, number, number]): Ring => ({ z, w, d, x: side * x, y, skin: hand });
    f.tube('skin', 6, ([[0.722, 0.0075, 0.024, HAND.x, HAND.y], [HAND.joint, 0.0105, 0.0365, HAND.x, HAND.y], [HAND.knuckle, 0.0145, 0.0405, 0.2375, HAND.y], [0.86, 0.0185, 0.036, 0.2375, 0.027], [0.9, 0.0235, 0.027, 0.236, 0.021]] as const).map(part), { foot: true });
    f.tube('skin', 4, ([[0.784, 0.0065, 0.0075, 0.2215, 0.0715], [0.822, 0.0095, 0.0105, 0.2235, 0.064], [0.862, 0.0105, 0.0125, 0.23, 0.044]] as const).map(part), { foot: true });
  });
}

/** z, half width, half depth, x, y of a leg in trousers */
const LEG: [number, number, number, number, number][] = [[0.07, 0.05, 0.058, 0.084, 0.004], [0.2, 0.05, 0.056, 0.085, -0.004], [0.33, 0.056, 0.064, 0.086, -0.01], [0.445, 0.057, 0.063, 0.087, 0], [0.525, 0.062, 0.068, 0.088, 0.005], [0.75, 0.083, 0.093, 0.09, -0.004], [0.85, 0.088, 0.105, 0.088, -0.009], [0.93, 0.088, 0.107, 0.081, -0.01], [1.01, 0.08, 0.098, 0.072, -0.004]];
export const legSkin = (z: number, bone: (of: number) => number): Skin => (z > 0.7 ? { a: bone(BONE.thigh), b: BONE.hips, w: soft(0.74, 0.92, z) } : { a: bone(BONE.shin), b: bone(BONE.thigh), w: soft(0.42, 0.55, z) });
function legs(f: Figure, slot: Slot, n: number, { from = 0, to = 1.1, loose = 0, slim = 1, flare = 0 } = {}): void {
  f.both((side, bone) => {
    const rings = LEG.filter((r) => r[0] >= from && r[0] <= to);
    f.tube(slot, n, rings.map(([z, w, d, x, y], i) => {
      const k = mix(slim, 1, soft(0.55, 0.9, z));
      const more = loose * soft(0.98, 0.84, z) + flare * soft(0.5, 0.05, z) + (i ? 0 : loose * 0.5);
      return { z, w: w * k + more, d: d * k + more, x: side * x, y, skin: legSkin(z, bone), shade: z > 0.8 ? 0.62 : 0.8 };
    }));
  });
}

function shoes(f: Figure, tall = 0.1): void {
  f.both((side, bone) => {
    const skin: Skin = { a: bone(BONE.foot) };
    const cut = (y: number, w: number, top: number): Vertex[] =>
      ([[0.9, 0], [1, 0.024], [0.62, top * 0.88], [-0.62, top * 0.88], [-1, 0.024], [-0.9, 0]] as const).map(([a, z]) => f.vertex([side * 0.082 + a * w, y, z], 'shoe', skin, z < 0.01 ? 0.5 : 0.95, y, z));
    const point = (y: number, z: number) => Array.from({ length: 6 }, () => f.vertex([side * 0.082, y, z], 'shoe', skin, 0.9, y, z));
    f.net([point(-0.085, 0.03), cut(-0.07, 0.033, tall), cut(0.0, 0.042, tall * 1.08), cut(0.115, 0.048, 0.068), cut(0.168, 0.042, 0.052), point(0.19, 0.022)], true);
  });
}

/** Outline of a head at a height: half width, how far it reaches to the front and to the back. */
const SKULL: [number, number, number, number][] = [[1.44, 0.056, 0.03, 0.068], [1.487, 0.05, 0.034, 0.064], [1.5, 0.04, 0.066, 0.06], [1.514, 0.05, 0.083, 0.062], [1.54, 0.063, 0.087, 0.076], [1.566, 0.071, 0.088, 0.092], [1.594, 0.0745, 0.0865, 0.101], [1.62, 0.0765, 0.091, 0.104], [1.652, 0.0745, 0.0885, 0.1], [1.688, 0.062, 0.073, 0.083], [1.711, 0.041, 0.047, 0.055], [1.721, 0, 0, 0]];
const skull = (z: number): [number, number, number] => {
  let i = 1;
  while (i < SKULL.length - 1 && SKULL[i][0] < z) i++;
  const [a, b] = [SKULL[i - 1], SKULL[i]];
  const t = clamp((z - a[0]) / (b[0] - a[0]));
  // towards the crown it is round
  const s = i === SKULL.length - 1 ? Math.sqrt(1 - t * t) : null;
  return s === null ? [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)] : [a[1] * s, a[2] * s, a[3] * s];
};
/** Angles from the nose to the back of the head. */
const ROUND = [0, 0.26, 0.6, 1.02, 1.5, 2.2, Math.PI];
const RIGHT = [...ROUND, ...ROUND.slice(1, -1).reverse().map((a) => -a)];
export const HEAD: Skin = { a: BONE.head };
const onHead = (z: number, a: number, more = 0, stretch = 1): P => {
  const [w, front, back] = skull(z);
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const f = (Math.abs(s) ** 2.25 + Math.abs(c) ** 2.25) ** (-1 / 2.25);
  return [s * f * (w * stretch + more), c * f * (c > 0 ? front + more : back + more) - 0.004, z + more * 0.4 * soft(1.6, 1.72, z)];
};

function head(f: Figure): void {
  // nobody looks under the hair
  const rows = SKULL.filter(([z]) => z < 1.69 && z !== 1.487).map(([z]) => RIGHT.map((a) => {
    const p = onHead(z, a);
    // eyes lie deeper than the brow
    const deep = 0.006 * soft(0.022, 0.006, Math.abs(z - 1.594)) * soft(0.95, 0.3, Math.abs(Math.abs(a) - 0.4) * 2);
    return f.vertex([p[0], p[1] - deep, p[2]], 'face', HEAD, z < 1.505 ? 0.55 : 1, p[0], z - 1.594);
  }));
  f.net(rows, true);
  const n = (x: number, y: number, z: number, shade = 1) => f.vertex([x, y, z], 'face', HEAD, shade, x, z - 1.594);
  const [tip, root, low, right, left] = [n(0, 0.105, 1.563), n(0, 0.0825, 1.6), n(0, 0.0825, 1.549, 0.6), n(0.0165, 0.0785, 1.557), n(-0.0165, 0.0785, 1.557)];
  f.fan([right, tip, root], [tip, left, root], [low, tip, right], [low, left, tip]);
  for (const side of [1, -1] as const) {
    const ear = (y: number, z: number, x: number) => f.vertex([side * x, y, z], 'skin', HEAD, 0.85);
    const [a, b, c, d, e] = [ear(0.006, 1.606, 0.074), ear(-0.024, 1.614, 0.09), ear(-0.026, 1.584, 0.088), ear(-0.004, 1.556, 0.073), ear(-0.03, 1.59, 0.07)];
    f.net(side > 0 ? [[d, d, a], [c, b, b]].map((r) => r.reverse()) : [[d, d, a], [c, b, b]]);
    f.net(side > 0 ? [[d, c, b], [e, e, e]] : [[b, c, d], [e, e, e]]);
  }
}

/** A cap over the head from the crown down to `limit`, `thick` metres outside of it; `row` = 0 at the crown, 1 at its edge. */
function shell(f: Figure, slot: Slot, limit: (a: number) => number, thick: (a: number, row: number) => number, { rows = 5, up = 0.012, shape = null as null | ((a: number, z: number, p: P) => P), tuck = -0.006 } = {}): void {
  const net = Array.from({ length: rows + 2 }, (_, j) => {
    const t = 1 - (j - 1) / (rows - 1);
    return RIGHT.map((a) => {
      const low = limit(Math.abs(a));
      if (j === 0) {
        const p = onHead(low, a, tuck);
        const q = shape ? shape(a, low, p) : p;
        return f.vertex(shape ? [q[0] * 0.9, q[1] * 0.9, q[2]] : q, slot, HEAD, 0.6);
      }
      // the last row is the crown itself
      if (j > rows) return f.vertex([0, -0.008, 1.7205 + up + 0.004], slot, HEAD);
      const z = mix(1.7205, low, t ** 0.8);
      const p = onHead(z, a, thick(Math.abs(a), t));
      const q: P = [p[0], p[1], p[2] + up * (1 - t)];
      return f.vertex(shape ? shape(a, z, q) : q, slot, HEAD, 0.8 + 0.2 * soft(1.55, 1.66, z), a * 0.08, z);
    });
  });
  f.net(net, true);
}

const bump = (a: number, at: number, wide: number) => Math.exp(-(((a - at) / wide) ** 2));

// ------------------------------------------------------------ whole people

export const make = (draw: (f: Figure) => void): FigureData => {
  const f = new Figure();
  draw(f);
  return f.done();
};
const grow = (slices: Slice[], by: number): Slice[] => slices.map(([z, w, d, y, s]) => [z, w + by, d + by, y, s]);
/** From the waist down it follows the legs. */
export const below = (z: number): Skin => (z > 0.97 ? spine(z) : { a: BONE.skirt, b: BONE.hips, w: soft(0.72, 0.96, z) });

export const BODIES = {
  /** T-shirt and trousers */
  tee: () => make((f) => {
    torso(f, 'top', CHEST, 12, shirt);
    arms(f, { slot: 'top', to: 1.225, loose: 0.008 }, 6);
    legs(f, 'denim', 7);
    shoes(f);
  }),
  shorts: () => make((f) => {
    torso(f, 'top', CHEST, 12, shirt);
    arms(f, { slot: 'top', to: 1.225, loose: 0.008 }, 6);
    legs(f, 'skin', 6, { to: 0.64, slim: 0.86 });
    legs(f, 'low', 7, { from: 0.5, loose: 0.014 });
    shoes(f);
  }),
  /** shirt, sweater or thin jacket with long sleeves */
  shirt: () => make((f) => {
    torso(f, 'top', grow(CHEST, 0.004), 12, shirt);
    arms(f, { slot: 'top', to: 0.9, loose: 0.008 }, 6);
    legs(f, 'low', 7);
    shoes(f);
  }),
  dress: () => make((f) => {
    torso(f, 'print', [[0.5, 0.262, 0.215, 0, 0.7], [0.62, 0.245, 0.198, 0, 0.8], [0.76, 0.222, 0.172, -0.004], [0.89, 0.19, 0.142, -0.006], [0.98, 0.166, 0.121, -0.003], [1.06, 0.153, 0.109, 0.001], ...CHEST.slice(3, 9)], 12, below);
    arms(f, { slot: 'print', to: 1.3, loose: 0.008 }, 6, 0.9);
    legs(f, 'skin', 6, { to: 0.8, slim: 0.84 });
    shoes(f, 0.075);
  }),
  /** blouse and a long skirt */
  skirt: () => make((f) => {
    torso(f, 'low', [[0.21, 0.225, 0.19, 0, 0.7], [0.42, 0.215, 0.18, 0, 0.8], [0.51, 0.211, 0.174, 0, 0.9], [0.62, 0.206, 0.168, 0], [0.8, 0.193, 0.15, -0.004], [0.93, 0.178, 0.13, -0.006], [1.03, 0.158, 0.112, 0]], 12, below);
    torso(f, 'top', [[0.92, 0.186, 0.138, -0.004, 0.7], ...grow(CHEST.slice(2), 0.004)], 12);
    arms(f, { slot: 'top', to: 0.9, loose: 0.009 }, 6, 0.92);
    legs(f, 'skin', 6, { to: 0.45, slim: 0.86 });
    shoes(f, 0.075);
  }),
  /** a long padded coat, the winter of this town */
  coat: () => make((f) => {
    torso(f, 'puff', [[0.47, 0.222, 0.178, -0.004, 0.55], [0.6, 0.224, 0.178, -0.004, 0.8], [0.75, 0.218, 0.17, -0.005], [0.9, 0.21, 0.16, -0.006], [1.04, 0.196, 0.148, -0.002], [1.16, 0.194, 0.146, 0.002], [1.28, 0.206, 0.15, 0.004], [1.37, 0.212, 0.138, -0.002], [1.425, 0.187, 0.116, -0.008], [1.465, 0.13, 0.098, -0.013], [1.495, 0.09, 0.088, -0.014], [1.535, 0.084, 0.09, -0.012]], 12, below);
    arms(f, { slot: 'puff', to: 0.856, loose: 0.026 }, 6);
    collar(f);
    legs(f, 'low', 6, { to: 0.76 });
    shoes(f, 0.13);
  }),
  /** the same, but short */
  jacket: () => make((f) => {
    torso(f, 'puff', [[0.79, 0.197, 0.153, -0.004, 0.55], [0.85, 0.21, 0.164, -0.005], [0.95, 0.209, 0.16, -0.005], [1.06, 0.199, 0.15, -0.001], [1.17, 0.198, 0.15, 0.003], [1.28, 0.209, 0.152, 0.004], [1.37, 0.213, 0.139, -0.002], [1.425, 0.187, 0.116, -0.008], [1.465, 0.13, 0.098, -0.013], [1.495, 0.09, 0.088, -0.014], [1.535, 0.084, 0.09, -0.012]], 12);
    arms(f, { slot: 'puff', to: 0.856, loose: 0.026 }, 6);
    collar(f);
    legs(f, 'low', 7, { loose: 0.003 });
    shoes(f, 0.13);
  }),
} satisfies Record<string, () => FigureData>;

/** The hood that lies on the back. */
function collar(f: Figure): void {
  const skin = spine(1.45);
  const ring = [-1.35, -0.75, 0, 0.75, 1.35];
  const at = (a: number, r: number, z: number) => f.vertex([Math.sin(a) * r * 1.02, -Math.cos(a) * r - 0.012, z], 'puff', skin, 0.9, a * 0.1, z);
  f.net([ring.map((a) => at(a, 0.098, 1.40)), ring.map((a) => at(a, 0.15 - 0.03 * Math.abs(a), 1.43)), ring.map((a) => at(a, 0.142 - 0.03 * Math.abs(a), 1.5)), ring.map((a) => at(a, 0.09, 1.525))].map((r) => r.reverse()));
}

const LOW = (a: number) => (a < 0.8 ? mix(1.668, 1.655, a / 0.8) : a < 1.25 ? mix(1.655, 1.585, (a - 0.8) / 0.45) : a < 1.75 ? mix(1.585, 1.6, (a - 1.25) / 0.5) : mix(1.6, 1.527, soft(1.75, 2.6, a)));
export const HEADS = {
  short: () => make((f) => {
    head(f);
    shell(f, 'hair', LOW, (a, t) => 0.006 + 0.013 * (1 - t) * (0.6 + 0.4 * bump(a, 0.3, 0.5)) + 0.004 * soft(1.6, 2.6, a), { up: 0.014 });
  }),
  long: () => make((f) => {
    head(f);
    shell(f, 'hair', (a) => (a < 0.62 ? mix(1.676, 1.66, a / 0.62) : mix(1.6, 1.375, soft(0.62, 1.25, a))), (a, t) => 0.012 + 0.012 * (1 - t) + 0.004 * soft(1, 2, a), {
      rows: 7, up: 0.012,
      // from the ears down it hangs instead of following the neck
      shape: (a, z, p) => {
        const t = soft(1.6, 1.5, z) * soft(0.62, 1.1, Math.abs(a));
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const k = mix(1, 0.92, soft(1.45, 1.375, z));
        return [mix(p[0], s * 0.092 * k, t), mix(p[1], (c > 0 ? c * 0.05 : c * 0.108) * k - 0.012, t), z];
      },
    });
  }),
  /** tied up behind the head */
  bun: () => make((f) => {
    head(f);
    shell(f, 'hair', LOW, (a, t) => 0.006 + 0.008 * (1 - t) + 0.002 * a, { up: 0.008 });
    const ball = (z: number, r: number): Ring => ({ z, w: r, d: r * 0.9, y: -0.125, skin: HEAD });
    f.tube('hair', 7, [ball(1.61, 0.028), ball(1.632, 0.045), ball(1.66, 0.047), ball(1.684, 0.03)], { top: true, foot: true });
  }),
  tail: () => make((f) => {
    head(f);
    shell(f, 'hair', LOW, (a, t) => 0.006 + 0.008 * (1 - t) + 0.002 * a, { up: 0.008 });
    const lock = (z: number, r: number, y: number): Ring => ({ z, w: r * 1.15, d: r, y, skin: HEAD });
    f.tube('hair', 6, [lock(1.4, 0.008, -0.132), lock(1.47, 0.026, -0.14), lock(1.56, 0.031, -0.142), lock(1.635, 0.024, -0.128), lock(1.662, 0.016, -0.105)], { foot: true, top: true });
  }),
  /** a knitted hat, some hair below it */
  hat: () => make((f) => {
    head(f);
    shell(f, 'hair', (a) => LOW(a) - 0.004, () => 0.005, { rows: 3 });
    shell(f, 'extra', (a) => mix(1.652, 1.592, soft(0.5, 1.5, a)), (_a, t) => 0.013 + 0.008 * soft(0.72, 0.85, t), { rows: 5, up: 0.028, tuck: 0.004 });
  }),
  cap: () => make((f) => {
    head(f);
    shell(f, 'hair', LOW, () => 0.006, { rows: 3 });
    shell(f, 'extra', (a) => mix(1.668, 1.652, soft(0.5, 2, a)), () => 0.012, { rows: 4, up: 0.012, tuck: 0.002 });
    const peak = (a: number, r: number, z: number) => f.vertex([Math.sin(a) * 0.078 * (1 + 0.05 * r), 0.082 * Math.cos(a) * 0.5 + 0.05 + r * Math.cos(a * 0.8), z], 'extra', HEAD, 0.9);
    const angles = [-1.15, -0.6, 0, 0.6, 1.15];
    f.net([angles.map((a) => peak(a, 0.075, 1.652)), angles.map((a) => peak(a, 0.0, 1.674))]);
    f.net([angles.map((a) => peak(a, 0.0, 1.668)), angles.map((a) => peak(a, 0.075, 1.649))]);
  }),
  /** a scarf over hair and neck */
  scarf: () => make((f) => {
    head(f);
    const wrap = (a: number, z: number, p: P): P => {
      const t = soft(1.57, 1.47, z);
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const r = mix(0.082, 0.128, soft(1.5, 1.39, z));
      return [mix(p[0], s * r, t), mix(p[1], c * (c > 0 ? r * 0.8 : r * 0.95) - 0.012, t), z];
    };
    shell(f, 'extra', (a) => (a < 0.7 ? mix(1.672, 1.65, a / 0.7) : mix(1.64, 1.385, soft(0.7, 1.0, a))), (_a, t) => 0.016 + 0.008 * (1 - t), { rows: 7, up: 0.014, shape: wrap });
    // under the chin
    const front = [-1.0, -0.55, 0, 0.55, 1.0];
    const at = (a: number, z: number, r: number, y = 0) => f.vertex([Math.sin(a) * r, Math.cos(a) * r * 0.85 + y, z], 'extra', { a: BONE.head, b: BONE.chest, w: soft(1.46, 1.39, z) }, 0.9, a * 0.1, z);
    f.net([front.map((a) => at(a, 1.385, 0.13, -0.004)), front.map((a) => at(a, 1.44, 0.108)), front.map((a) => at(a, 1.497, 0.09, 0.0)), front.map((a) => at(a, 1.508, 0.072, 0.0))].map((r) => r.reverse()));
  }),
  /** the hood of a padded jacket */
  hood: () => make((f) => {
    head(f);
    shell(f, 'hair', LOW, () => 0.004, { rows: 3 });
    const wrap = (a: number, z: number, p: P): P => {
      const t = soft(1.6, 1.5, z);
      const [s, c] = [Math.sin(a), Math.cos(a)];
      return [mix(p[0], s * 0.108, t), mix(p[1], c * (c > 0 ? 0.085 : 0.115) - 0.012, t), z];
    };
    shell(f, 'puff', (a) => (a < 0.75 ? 1.69 : mix(1.66, 1.42, soft(0.75, 1.0, a))), (a) => 0.026 + 0.012 * bump(a, 1, 0.4), { rows: 6, up: 0.02, shape: wrap, tuck: 0.012 });
  }),
} satisfies Record<string, () => FigureData>;

const HANG: Skin = { a: BONE.hang };
const straps = (f: Figure, side: 1 | -1): void => {
  const strap = (x: number, y: number, z: number) => f.vertex([side * x, y, z], 'dark', { a: BONE.chest });
  const [a, b] = [[strap(0.085, 0.128, 1.16), strap(0.095, 0.127, 1.33), strap(0.1, 0.06, 1.452), strap(0.098, -0.1, 1.42)], [strap(0.12, 0.122, 1.16), strap(0.13, 0.121, 1.33), strap(0.135, 0.055, 1.448), strap(0.132, -0.1, 1.41)]];
  f.net(side > 0 ? [a, b] : [b, a]);
};
const backpack = (f: Figure): void => {
  f.box('extra', [-0.14, -0.275, 1.02], [0.14, -0.115, 1.43], { a: BONE.chest });
  f.box('extra', [-0.1, -0.305, 1.05], [0.1, -0.255, 1.24], { a: BONE.chest });
  f.both((side) => straps(f, side));
};
export const EXTRAS = {
  backpack: () => make(backpack),
  /** from the shop, in the right hand; the handles end in the hand */
  bag: () => make((f) => {
    f.tube('extra', 8, [[0.38, 0.07, 0.115], [0.42, 0.085, 0.15], [0.55, 0.072, 0.16], [0.65, 0.03, 0.15], [0.755, 0.01, 0.06], [0.835, 0.005, 0.022]].map(([z, w, d]) => ({ z, w, d, x: 0.215 - 0.012 * soft(0.6, 0.8, z), y: HAND.y, skin: HANG })), { foot: true });
  }),
  handbag: () => make((f) => {
    f.box('extra', [-0.285, -0.12, 0.86], [-0.195, 0.14, 1.06], { a: BONE.hips }, 0.1);
    const strap = (x: number, y: number, z: number) => f.vertex([x, y, z], 'extra', { a: BONE.hips, b: BONE.chest, w: soft(1.1, 1.3, z) });
    f.net([[strap(-0.225, 0.07, 1.05), strap(-0.225, 0.045, 1.05)], [strap(-0.19, 0.055, 1.44), strap(-0.185, 0.03, 1.47)], [strap(-0.19, -0.03, 1.44), strap(-0.185, -0.02, 1.47)], [strap(-0.225, -0.05, 1.05), strap(-0.225, -0.03, 1.05)]]);
  }),
  phone: () => make((f) => f.tube('dark', 4, [0.725, 0.88].map((z) => ({ z, w: 0.0052, d: 0.042, x: 0.2145, y: 0.052, skin: { a: BONE.hand + 1 } })), { square: 7, top: true, foot: true, from: 0.5 })),
  /** held in the right hand */
  umbrella: () => make((f) => {
    const n = 8;
    const at = (k: number, r: number, z: number) => f.vertex([0.12 + Math.sin((k / n) * 2 * Math.PI) * r, 0.0 + Math.cos((k / n) * 2 * Math.PI) * r, z], 'brolly', HANG, 1, k / n, r);
    const ring = (r: number, z: number, wave = 0) => Array.from({ length: n * 2 }, (_, k) => at(k / 2, r * (k % 2 ? 1 - wave : 1), z + (k % 2 ? wave * 0.12 : 0)));
    f.net([ring(0.52, 1.36, 0.05), ring(0.4, 1.465), ring(0.2, 1.54), ring(0, 1.565)].map((r) => r.reverse()), true);
    f.tube('dark', 4, [{ z: 0.75, w: 0.01, d: 0.01, x: 0.211, y: 0.034, skin: HANG }, { z: 1.6, w: 0.006, d: 0.006, x: 0.12, y: 0, skin: HANG }], { top: true });
  }),
  /** for somebody who does not trust their legs any more */
  stick: () => make((f) => f.tube('dark', 4, [{ z: -0.1, w: 0.009, d: 0.009, x: 0.215, y: 0.09, skin: HANG }, { z: 0.835, w: 0.011, d: 0.011, x: 0.203, y: 0.031, skin: HANG }], { top: true })),
} satisfies Record<string, () => FigureData>;

/** A box with soft edges; u = metres around it from the middle of its rear side, v = metres up from its middle. */
function crate(f: Figure, slot: Slot, [x0, y0, z0]: P, [x1, y1, z1]: P, skin: Skin, edge = 0.03): void {
  const [x, y, z, w, d, h] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
  // from the middle of the rear side to the left, seen from above clockwise
  const round: [number, number, number][] = [[0, -d, 0], [-w + edge, -d, w - edge], [-w, -d + edge, w], [-w, d - edge, w + 2 * d - edge], [-w + edge, d, w + 2 * d], [w - edge, d, -w - 2 * d], [w, d - edge, -w - 2 * d + edge], [w, -d + edge, -w], [w - edge, -d, -w + edge], [0, -d, 0]];
  const ring = (k: number, up: number, v: number): Vertex[] => round.map(([a, b, u]) => f.vertex([x + a * k, y + b * k, z + up], slot, skin, 1, u, v));
  const slim = 1 - edge / Math.min(w, d);
  f.net([ring(0, -h, -h), ring(slim, -h, -h), ring(1, -h + edge, -h + edge), ring(1, h - edge, h - edge), ring(slim, h, h), ring(0, h, h + d)]);
}

/** Those who ride through the town on two wheels, see folk-pose.ts. */
export const RIDERS = {
  scooter: () => make((f) => {
    torso(f, 'top', grow(CHEST, 0.004), 10, shirt);
    arms(f, { slot: 'top', to: 0.9, loose: 0.008 }, 6);
    legs(f, 'denim', 6);
    shoes(f);
    head(f);
    shell(f, 'hair', LOW, (a, t) => 0.006 + 0.013 * (1 - t) * (0.6 + 0.4 * bump(a, 0.3, 0.5)) + 0.004 * soft(1.6, 2.6, a), { up: 0.014 });
    backpack(f);
  }),
  courier: () => make((f) => {
    torso(f, 'top', grow(CHEST, 0.01), 10, shirt);
    arms(f, { slot: 'top', to: 0.9, loose: 0.014 }, 6);
    legs(f, 'low', 6);
    shoes(f);
    head(f);
    shell(f, 'hair', LOW, () => 0.004, { rows: 3 });
    shell(f, 'extra', (a) => mix(1.668, 1.615, soft(0.4, 2.2, a)), (a, t) => 0.019 + 0.01 * (1 - t) + 0.016 * soft(1.7, 3, a) * t, { rows: 5, up: 0.026, tuck: 0.002 });
    crate(f, 'light', [-0.215, -0.505, 1.01], [0.215, -0.135, 1.45], { a: BONE.chest });
    f.both((side) => straps(f, side));
  }),
} satisfies Record<string, () => FigureData>;

/** Seen from thirty metres and more. */
export const FAR = {
  trousers: () => make((f) => {
    torso(f, 'top', [[0.82, 0.19, 0.14, 0, 0.8], [1.08, 0.176, 0.13, 0], [1.34, 0.2, 0.13, 0], [1.46, 0.09, 0.08, -0.01]], 6);
    farLimbs(f, 'low');
  }),
  coat: () => make((f) => {
    torso(f, 'top', [[0.48, 0.225, 0.18, 0, 0.7], [1.05, 0.198, 0.15, 0], [1.34, 0.212, 0.145, 0], [1.5, 0.09, 0.085, -0.01]], 6, below);
    farLimbs(f, 'low', 0.55);
  }),
  skirt: () => make((f) => {
    torso(f, 'low', [[0.42, 0.235, 0.195, 0, 0.7], [1.04, 0.16, 0.112, 0]], 6, below);
    torso(f, 'top', [[0.98, 0.166, 0.12, 0, 0.8], [1.34, 0.184, 0.12, 0], [1.46, 0.08, 0.07, -0.01]], 6);
    farLimbs(f, 'skin', 0.55);
  }),
} satisfies Record<string, () => FigureData>;
function farLimbs(f: Figure, slot: Slot, to = 0.95): void {
  f.both((side, bone) => {
    const leg = (z: number, w: number): Ring => ({ z, w, d: w * 1.15, x: side * 0.087, skin: legSkin(z, bone), shade: 0.8 });
    f.tube(slot, 4, [leg(0.05, 0.05), leg(0.48, 0.062), leg(to, 0.09)], { from: 0.5 });
    const foot = (x: number, y: number, z: number) => f.vertex([side * 0.085 + x, y, z], 'shoe', { a: bone(BONE.foot) });
    f.net([[foot(0.045, 0.18, 0.01), foot(-0.045, 0.18, 0.01)], [foot(0.045, -0.06, 0.11), foot(-0.045, -0.06, 0.11)]]);
    const arm = (z: number, w: number, x: number): Ring => ({ z, w, d: w * 1.1, x: side * x, skin: { a: bone(BONE.hand), b: bone(BONE.arm), w: soft(1.09, 1.17, z) }, shade: 0.9 });
    f.tube('top', 3, [arm(0.88, 0.036, 0.236), arm(1.13, 0.046, 0.228), arm(1.44, 0.045, 0.185)]);
    f.tube('skin', 3, [arm(0.73, 0.018, 0.236), arm(0.89, 0.034, 0.236)]);
  });
  // the back of the head is hair, or a hat
  const ring = (z: number, w: number, y: number): Vertex[] => [0, 1.05, 2.1, Math.PI, -2.1, -1.05].map((a) => f.vertex([Math.sin(a) * w, Math.cos(a) * w * 1.2 + y, z], Math.abs(a) < 1.2 && z < 1.65 ? 'skin' : 'hair', HEAD));
  f.net([ring(1.47, 0.05, -0.01), ring(1.52, 0.055, 0.0), ring(1.6, 0.077, 0), ring(1.685, 0.066, -0.004), ring(1.725, 0, -0.004)], true);
}

// ------------------------------------------------------------ dogs

/** Half a metre high at the shoulder; the shader makes big and small ones of it, and lets the ears of some fold over. */
const dog = (f: Figure, x = 0, y = 0): void => {
  type Cut = [number, number, number, number];
  const lying = (slot: Slot, n: number, skin: Skin, cuts: Cut[]) => f.log(slot, n, cuts.map(([y_, w, d, z]) => ({ y: y_ + y, w, d, z, x, skin })));
  // a deep chest, a belly drawn in behind it
  lying('fur', 10, { a: BONE.trunk }, [[-0.325, 0.032, 0.045, 0.492], [-0.29, 0.07, 0.083, 0.472], [-0.215, 0.09, 0.104, 0.457], [-0.105, 0.084, 0.092, 0.465], [0.02, 0.097, 0.117, 0.444], [0.14, 0.102, 0.139, 0.428], [0.225, 0.092, 0.132, 0.441], [0.285, 0.064, 0.098, 0.464], [0.315, 0.032, 0.052, 0.48]]);
  const skull_: Skin = { a: BONE.skull };
  // neck, skull, muzzle
  lying('fur', 9, skull_, [[0.14, 0.06, 0.09, 0.484], [0.225, 0.074, 0.106, 0.528], [0.295, 0.066, 0.09, 0.588], [0.342, 0.071, 0.076, 0.634], [0.398, 0.073, 0.07, 0.645], [0.436, 0.057, 0.057, 0.632], [0.46, 0.041, 0.045, 0.616], [0.512, 0.034, 0.037, 0.607], [0.535, 0.021, 0.024, 0.607]]);
  for (const side of [1, -1]) {
    // hollow in front; rows: at the head, where it folds, the tip
    const ear = (dx: number, dy: number, z: number, shade = 0.85) => f.vertex([x + side * dx, y + dy, z], 'fur', skull_, shade);
    const rows = [[ear(0.016, 0.36, 0.7), ear(0.074, 0.352, 0.668), ear(0.05, 0.312, 0.685), ear(0.016, 0.36, 0.7)], [ear(0.028, 0.349, 0.742), ear(0.073, 0.344, 0.727), ear(0.056, 0.324, 0.735), ear(0.028, 0.349, 0.742)], Array.from({ length: 4 }, () => ear(0.06, 0.338, 0.789))];
    f.net(side > 0 ? rows : rows.map((r) => r.reverse()));
  }
  f.tube('dark', 6, [{ z: 0.598, w: 0.016, d: 0.013, x, y: y + 0.533, skin: skull_ }, { z: 0.614, w: 0.02, d: 0.017, x, y: y + 0.536, skin: skull_ }, { z: 0.627, w: 0.015, d: 0.013, x, y: y + 0.53, skin: skull_ }], { top: true, foot: true });
  f.both((side, bone) => {
    // each leg grows out of the flank: its upper end is hidden in there
    const leg = (of: number, at: number, cuts: [number, number, number, number, number][]) =>
      f.tube('fur', 7, cuts.map(([z, w, d, dx, dy]) => ({ z, w, d, x: x + side * dx, y: y + at + dy, skin: { a: bone(of) }, shade: mix(0.7, 0.95, soft(0.0, 0.2, z)) })), { foot: true });
    leg(BONE.fore, 0.19, [[0, 0.026, 0.037, 0.07, 0.02], [0.022, 0.027, 0.039, 0.07, 0.02], [0.05, 0.02, 0.024, 0.07, 0.004], [0.14, 0.019, 0.022, 0.07, -0.004], [0.225, 0.023, 0.03, 0.07, -0.008], [0.285, 0.03, 0.045, 0.069, -0.014], [0.36, 0.037, 0.062, 0.067, -0.006], [0.44, 0.036, 0.064, 0.061, 0.006], [0.52, 0.018, 0.036, 0.042, 0.01]]);
    leg(BONE.hind, -0.23, [[0, 0.025, 0.037, 0.069, -0.02], [0.022, 0.026, 0.039, 0.069, -0.02], [0.05, 0.019, 0.022, 0.069, -0.04], [0.14, 0.017, 0.024, 0.068, -0.058], [0.18, 0.02, 0.029, 0.068, -0.052], [0.245, 0.027, 0.044, 0.069, -0.016], [0.32, 0.037, 0.07, 0.069, 0.012], [0.41, 0.042, 0.088, 0.062, 0.006], [0.52, 0.018, 0.045, 0.036, -0.002]]);
  });
  // the tail: rings across its own way
  const way = [[-0.285, 0.505, 0.024], [-0.35, 0.525, 0.032], [-0.41, 0.568, 0.036], [-0.448, 0.63, 0.034], [-0.452, 0.695, 0.024], [-0.432, 0.742, 0.006]] as const;
  f.net(way.map(([ty, tz, r], i) => {
    const [p, q] = [way[Math.max(i - 1, 0)], way[Math.min(i + 1, way.length - 1)]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [oy, oz] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    return Array.from({ length: 6 }, (_, k) => {
      const [c, s_] = [Math.cos((k / 6) * 2 * Math.PI), Math.sin((k / 6) * 2 * Math.PI)];
      return f.vertex([x - c * r, y + ty + oy * s_ * r, tz + oz * s_ * r], 'fur', { a: BONE.tail }, 0.9);
    });
  }), true);
};
/** Where a dog on a leash runs, seen from its owner. */
export const HEEL = [0.62, 0.75] as const;
export const DOGS = {
  dog: () => make((f) => dog(f)),
  led: () => make((f) => {
    dog(f, HEEL[0], HEEL[1]);
    // from the hand down to the collar
    const line = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      return [mix(0.25, HEEL[0], t), mix(0.05, HEEL[1] + 0.28, t), mix(0.8, 0.56, t) - 0.16 * Math.sin(Math.PI * t)] as const;
    });
    const row = (dx: number, dz: number) => line.map(([x, y, z], i) => f.vertex([x + dx, y, z + dz], 'dark', { a: BONE.leash }, 1, i / 6));
    f.net([row(0, -0.006), row(0, 0.006)]);
    f.net([row(-0.006, 0), row(0.006, 0)]);
  }),
} satisfies Record<string, () => FigureData>;
