/**
 * Twigs with their leaves. The graphics card paints them once, when somebody first goes down to
 * the street: every leaf near a walker is a part of one of these pictures, hung into a crown.
 *
 *   red    covered by leaves
 *   green  how bright they are, times red
 *   blue   which of them come last and fall first, times red
 *   alpha  how near the next twig is: 1 on it, 0 from NEAR metres on. Snow lies where it is high
 */
import {
  AddEquation, Camera, CustomBlending, DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, MaxEquation, Mesh, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, SrcAlphaFactor, type Texture, UnsignedByteType, WebGLArrayRenderTarget, type WebGLRenderer,
  WebGLRenderTarget, ZeroFactor,
} from 'three';
import type { Source } from '../city/warm.ts';

/** metres */
export const NEAR = 0.03;
const NEAR_CODE = NEAR.toFixed(3);

const TWIG = 0;
const [ELM, DELTA, OAK, BIRCH, APPLE, FLOWER, NEEDLES] = [1, 2, 3, 4, 5, 6, 7];

export interface Spray {
  /** left, bottom, right, top in the picture, 0..1 */
  box: [number, number, number, number];
  /** metres; the twig comes in at the middle of the lower side */
  wide: number;
  tall: number;
}
export type SprayKind = 'elm' | 'poplar' | 'oak' | 'birch' | 'spruce' | 'apple' | 'bloom';
export interface Sprays {
  texture: Texture;
  of: Record<SprayKind, Spray[]>;
  /** see CARPETS, a layer for each species */
  carpets: Texture;
}

/** The same numbers every time: a tree must not look different after a visit to the map. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws one picture, in metres. Angles are clockwise from "up". */
class Pen {
  /** x, y, angle, length; half width at the start and at the end, 0, TWIG */
  twigs: number[] = [];
  /** x, y, angle, length; width, tone, order, kind */
  leaves: number[] = [];
  readonly r: () => number;
  readonly wide: number;
  readonly tall: number;

  constructor(wide: number, tall: number, seed: number) {
    [this.wide, this.tall, this.r] = [wide, tall, dice(seed)];
  }

  private inside(x: number, y: number, edge: number): boolean {
    return x > edge && x < this.wide - edge && y > edge * 0.2 && y < this.tall - edge;
  }

  leaf(kind: number, x: number, y: number, a: number, long: number, wide: number): void {
    const { r } = this;
    if (!this.inside(x, y, 0.006) || !this.inside(x + Math.sin(a) * long, y + Math.cos(a) * long, 0.006)) return;
    this.leaves.push(x, y, a, long, wide, 0.42 + 0.58 * r(), r(), kind);
  }

  /** A twig in pieces of `step`; `at` hears about every joint: place, direction, share of the way, number. */
  twig(x: number, y: number, a: number, o: { long: number; step: number; zig: number; bend: number; from: number; to: number }, at: (x: number, y: number, a: number, t: number, i: number) => void): void {
    const n = Math.max(Math.round(o.long / o.step), 1);
    for (let i = 0; i < n; i++) {
      const turn = a + (i % 2 ? 1 : -1) * o.zig * (0.5 + this.r()) * 0.5;
      const [u, v] = [x + Math.sin(turn) * o.step, y + Math.cos(turn) * o.step];
      if (!this.inside(u, v, NEAR)) return;
      const t = i / n;
      this.twigs.push(x, y, turn, o.step, (o.from + (o.to - o.from) * t) / 2, (o.from + (o.to - o.from) * (t + 1 / n)) / 2, 0, TWIG);
      [x, y] = [u, v];
      a += o.bend * o.step;
      at(x, y, a, (i + 1) / n, i);
    }
  }
}

const side = (i: number) => (i % 2 ? 1 : -1);

/** Elm: flat sprays, twigs to the left and to the right, never two of the same length, small leaves in two rows. */
function elm(p: Pen): void {
  const { r } = p;
  const leaves = (x: number, y: number, a: number, i: number) => p.leaf(ELM, x, y, a + side(i) * (0.75 + 0.4 * r()), 0.05 + 0.02 * r(), 0.032 + 0.008 * r());
  p.twig(p.wide / 2, 0.005, (r() - 0.5) * 0.3, { long: 1.2, step: 0.045, zig: 0.24, bend: (r() - 0.5) * 0.7, from: 0.0075, to: 0.0022 }, (x, y, a, t, i) => {
    if (t > 0.35) leaves(x, y, a, i);
    if (t < 0.06 || r() < 0.16) return;
    const s = r() < 0.8 ? side(i) : -side(i);
    p.twig(x, y, a + s * (0.55 + 0.6 * r()), { long: (0.56 - 0.38 * t) * (0.25 + r()), step: 0.036, zig: 0.36, bend: s * (0.6 - 1.9 * r()), from: 0.0036, to: 0.0016 }, (x2, y2, a2, t2, k) => {
      leaves(x2, y2, a2, k);
      if (r() < 0.45 || t2 > 0.9) return;
      const s2 = r() < 0.75 ? side(k) : -side(k);
      p.twig(x2, y2, a2 + s2 * (0.55 + 0.6 * r()), { long: (0.23 - 0.1 * t2) * (0.35 + r()), step: 0.032, zig: 0.36, bend: s2 * (0.5 - 2 * r()), from: 0.0021, to: 0.0013 }, (x3, y3, a3, _t, m) => leaves(x3, y3, a3, m));
    });
  });
}

/** Pyramidal poplar: everything strives upwards; shiny leaves like the ace of spades on long stalks. */
function poplar(p: Pen): void {
  const { r } = p;
  const leaves = (x: number, y: number, a: number, i: number) => {
    const [b, stalk] = [a + side(i) * (0.55 + 0.6 * r()), 0.02 + 0.02 * r()];
    p.leaf(DELTA, x + Math.sin(b) * stalk, y + Math.cos(b) * stalk, b + (r() - 0.5) * 0.9, 0.06 + 0.022 * r(), 0.056 + 0.018 * r());
  };
  p.twig(p.wide / 2, 0.005, (r() - 0.5) * 0.12, { long: 1.24, step: 0.05, zig: 0.1, bend: (r() - 0.5) * 0.2, from: 0.012, to: 0.004 }, (x, y, a, t, i) => {
    if (t > 0.3) leaves(x, y, a, i);
    if (i % 2 || t > 0.8) return;
    const s = side(i / 2);
    p.twig(x, y, a + s * (0.42 + 0.2 * r()), { long: (0.62 - 0.45 * t) * (0.7 + 0.5 * r()), step: 0.045, zig: 0.12, bend: -s * (0.5 + 0.4 * r()), from: 0.005, to: 0.002 }, (x2, y2, a2, t2, k) => {
      leaves(x2, y2, a2, k);
      if (k % 4 === 2 && t2 < 0.8) p.twig(x2, y2, a2 + side(k / 2) * 0.5, { long: 0.1 + 0.08 * r(), step: 0.045, zig: 0.1, bend: 0, from: 0.003, to: 0.002 }, (x3, y3, a3, _t, m) => leaves(x3, y3, a3, m));
    });
  });
}

/** Oak: crooked twigs, the lobed leaves sit in bunches at their ends. */
function oak(p: Pen): void {
  const { r } = p;
  const bunch = (x: number, y: number, a: number, n: number) => {
    for (let k = 0; k < n; k++) p.leaf(OAK, x, y, a + ((k + 0.5) / n - 0.5) * 3.6 + (r() - 0.5) * 0.4, 0.105 + 0.04 * r(), 0.062 + 0.016 * r());
  };
  p.twig(p.wide / 2, 0.005, (r() - 0.5) * 0.3, { long: 1.05, step: 0.05, zig: 0.4, bend: (r() - 0.5) * 0.9, from: 0.0105, to: 0.004 }, (x, y, a, t, i) => {
    if (t === 1) bunch(x, y, a, 7);
    else if (t > 0.4 && i % 2) bunch(x, y, a, 2);
    if (r() < 0.45 || t < 0.05 || t > 0.95) return;
    const s = r() < 0.75 ? side(i) : -side(i);
    p.twig(x, y, a + s * (0.8 + 0.3 * r()), { long: (0.52 - 0.28 * t) * (0.35 + 0.9 * r()), step: 0.04, zig: 0.45, bend: s * (0.4 - 1.8 * r()), from: 0.0048, to: 0.0026 }, (x2, y2, a2, t2, k) => {
      if (t2 === 1) bunch(x2, y2, a2, 6);
      else if (r() < 0.4) {
        const s2 = r() < 0.7 ? side(k) : -side(k);
        p.twig(x2, y2, a2 + s2 * (0.8 + 0.3 * r()), { long: 0.07 + 0.15 * r(), step: 0.036, zig: 0.45, bend: 0, from: 0.0032, to: 0.0022 }, (x3, y3, a3, t3) => t3 === 1 && bunch(x3, y3, a3, 5));
      }
    });
  });
}

/** Birch: long thin strings that hang; "up" in the picture is where they hang to. */
function birch(p: Pen): void {
  const { r } = p;
  const leaves = (x: number, y: number, a: number, i: number) => {
    const b = a + side(i) * (0.7 + 0.6 * r());
    p.leaf(BIRCH, x + Math.sin(b) * 0.014, y + Math.cos(b) * 0.014, b + (r() - 0.5) * 0.5, 0.044 + 0.016 * r(), 0.036 + 0.012 * r());
  };
  for (let n = 0; n < 4; n++) {
    const a0 = (n - 1.5) * 0.17 + (r() - 0.5) * 0.1;
    p.twig(p.wide / 2 + (n - 1.5) * 0.03, 0.005, a0, { long: (n % 3 ? 1.55 : 1.2) * (0.85 + 0.2 * r()), step: 0.05, zig: 0.1, bend: -a0 * 0.75, from: 0.006, to: 0.0015 }, (x, y, a, t, i) => {
      if (t > 0.12) leaves(x, y, a, i);
      if (i % 3 !== 1 || t > 0.9) return;
      const s = side((i - 1) / 3 + n);
      p.twig(x, y, a + s * (0.5 + 0.3 * r()), { long: 0.16 + 0.24 * r() * (1 - t * 0.6), step: 0.042, zig: 0.12, bend: -s * 2.2, from: 0.0025, to: 0.0012 }, (x2, y2, a2, _t, k) => leaves(x2, y2, a2, k));
    });
  }
}

/** Apple: short crooked twigs with bunches of leaves; `bloom` = flowers instead. */
function apple(p: Pen, bloom: boolean): void {
  const { r } = p;
  const bunch = (x: number, y: number, a: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const b = a + ((k + 0.5) / n - 0.5) * 3.8 + (r() - 0.5) * 0.5;
      if (!bloom) p.leaf(APPLE, x, y, b, 0.062 + 0.024 * r(), 0.036 + 0.01 * r());
      else {
        if (r() < 0.35) p.leaf(APPLE, x, y, b, 0.035, 0.018);
        const [d, size] = [0.02 + 0.03 * r(), 0.036 + 0.01 * r()];
        p.leaf(FLOWER, x + Math.sin(b) * d - size / 2, y + Math.cos(b) * d, Math.PI / 2, size, size);
      }
    }
  };
  p.twig(p.wide / 2, 0.005, (r() - 0.5) * 0.4, { long: 0.74, step: 0.045, zig: 0.4, bend: (r() - 0.5) * 0.8, from: 0.01, to: 0.004 }, (x, y, a, t, i) => {
    if (t === 1 || (t > 0.3 && i % 2)) bunch(x, y, a, t === 1 ? 6 : 3);
    if (i % 2 || t > 0.92) return;
    const s = side(i / 2);
    p.twig(x, y, a + s * (0.75 + 0.3 * r()), { long: (0.36 - 0.18 * t) * (0.6 + 0.6 * r()), step: 0.04, zig: 0.4, bend: -s * 1.2, from: 0.0045, to: 0.0025 }, (x2, y2, a2, t2, k) => {
      if (t2 === 1 || k % 2) bunch(x2, y2, a2, t2 === 1 ? 6 : 3);
    });
  });
}

/** Spruce: a bough seen from above, side twigs like an old comb, needles all around. */
function spruce(p: Pen): void {
  const { r } = p;
  const needles = (x: number, y: number, a: number, long: number) => p.leaf(NEEDLES, x, y, a, long, 0.044 + 0.01 * r());
  const { tall } = p;
  p.twig(p.wide / 2, 0.005, (r() - 0.5) * 0.08, { long: tall - 0.06, step: 0.04, zig: 0.06, bend: (r() - 0.5) * 0.16, from: 0.02, to: 0.005 }, (x, y, a, t, i) => {
    needles(x - Math.sin(a) * 0.045, y - Math.cos(a) * 0.045, a, 0.075);
    if (r() < 0.12) return;
    const s = side(i);
    // broad behind the middle, narrow at the tip
    const long = (p.wide / 2 - 0.05) * Math.min(1, 0.55 + 2.2 * t) * (1.02 - t) ** 0.6 * (0.45 + 0.75 * r()) * 1.15;
    p.twig(x, y, a + s * (0.95 - 0.25 * t + 0.5 * (r() - 0.5)), { long, step: 0.045, zig: 0.12, bend: -s * (0.2 + 0.9 * r()), from: 0.006, to: 0.003 }, (x2, y2, a2, t2, k) => {
      needles(x2 - Math.sin(a2) * 0.05, y2 - Math.cos(a2) * 0.05, a2, 0.08);
      if (r() < 0.25 || t2 > 0.86) return;
      const s2 = r() < 0.7 ? side(k + i) : -side(k + i);
      const twig = (0.17 - 0.08 * t2) * (0.45 + r());
      const a3 = a2 + s2 * (0.55 + 0.5 * r());
      needles(x2, y2, a3, twig);
      if (twig > 0.13) needles(x2 + Math.sin(a3) * twig * 0.45, y2 + Math.cos(a3) * twig * 0.45, a3 - s2 * 0.7, twig * 0.55);
    });
  });
}

const VERTEX = /* glsl */ `
precision highp float;
precision highp int;
in vec4 aAt;
in vec4 aHow;
uniform vec2 uSize;       // the whole picture, metres
out vec2 vAt;             // metres along and across
flat out vec4 vHow;
flat out float vLong;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1) * 2.0 - 1.0);
#ifdef TWIGS
  float m = max(aHow.x, aHow.y) + ${NEAR_CODE};
  vAt = vec2(mix(-m, aAt.w + m, c.x), c.y * m);
#else
  vAt = vec2(c.x * aAt.w, c.y * aHow.x * 0.55);
#endif
  vHow = aHow;
  vLong = aAt.w;
  vec2 d = vec2(sin(aAt.z), cos(aAt.z));
  vec2 p = aAt.xy + d * vAt.x + vec2(d.y, -d.x) * vAt.y;
  gl_Position = vec4(p / uSize * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTexel;     // metres
in vec2 vAt;
flat in vec4 vHow;
flat in float vLong;
out vec4 fragColour;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
#ifdef TWIGS
  float s = clamp(vAt.x, 0.0, vLong);
  float d = length(vec2(vAt.x - s, vAt.y)) - mix(vHow.x, vHow.y, s / vLong);
  fragColour = vec4(1.0 - clamp(d / ${NEAR_CODE}, 0.0, 1.0));
#else
  int kind = int(vHow.w + 0.5);
  float s = vAt.x / vLong, half_ = vHow.x * 0.5;
  float t = vAt.y / half_;
  float tone = vHow.y, cover;
  if (kind == ${NEEDLES}) {
    // two rows, combed forwards; the farther out the thinner
    float a = abs(t), row = (vAt.x - abs(vAt.y) * 0.9) / 0.0075 + (t > 0.0 ? 0.5 : 0.0);
    float id = floor(row) + (t > 0.0 ? 91.0 : 0.0);
    float reach = (0.72 + 0.28 * hash(id + vHow.z * 57.0)) * smoothstep(1.02, 0.80, s) ;
    float thick = 0.5 * (1.0 - 0.55 * a);
    cover = clamp((thick - abs(fract(row) - 0.5) * 1.0) * 0.0075 / uTexel + 0.5, 0.0, 1.0) * smoothstep(reach + 0.08, reach - 0.08, a);
    tone *= 0.62 + 0.38 * a + 0.25 * (hash(id + 7.0) - 0.5);
  } else if (kind == ${FLOWER}) {
    vec2 q = vec2(s * 2.0 - 1.0, t);
    float r = length(q), a = atan(q.y, q.x + 1e-5) + vHow.z * 6.0;
    float edge = 0.62 + 0.36 * sqrt(abs(cos(a * 2.5)));
    cover = clamp((edge - r) * half_ / uTexel + 0.5, 0.0, 1.0);
    // yellow stamens are darker than petals, the order tells one from the other
    tone = mix(0.55, 0.80 + 0.2 * vHow.y, smoothstep(0.10, 0.34, r)) * (0.86 + 0.14 * r);
  } else {
    float h;
    if (kind == ${DELTA}) h = s < 0.26 ? sqrt(s / 0.26) * 0.98 : pow((1.0 - s) / 0.74, 0.82);
    else if (kind == ${BIRCH}) h = (s < 0.32 ? sqrt(s / 0.32) : pow((1.0 - s) / 0.68, 0.95)) * (0.93 + 0.12 * abs(fract(s * 9.0) - 0.5));
    else if (kind == ${OAK}) h = (0.22 + 0.78 * sin(3.14159 * pow(s, 1.35))) * (0.80 + 0.20 * cos(s * 26.0 + 0.6)) * smoothstep(1.0, 0.9, s);
    else if (kind == ${ELM}) h = pow(max(sin(3.14159 * pow(s, 0.88)), 0.0), 0.72) * (0.94 + 0.12 * abs(fract(s * 8.0) - 0.5));
    else h = sqrt(max(1.0 - (2.0 * s - 1.0) * (2.0 * s - 1.0), 0.0));
    cover = clamp((h - abs(t)) * half_ / uTexel + 0.5, 0.0, 1.0);
    // folded along the middle: one half looks more to the light; a pale rib, a dark foot
    float rib = smoothstep(1.4, 0.4, abs(vAt.y) / uTexel) * smoothstep(1.0, 0.6, s);
    tone *= (0.93 + 0.13 * sign(t) * (vHow.z > 0.5 ? 1.0 : -1.0)) * (0.80 + 0.22 * s) + 0.10 * rib;
  }
  if (cover < 0.004) discard;
  fragColour = vec4(1.0, clamp(tone, 0.0, 1.0), vHow.z, cover);
#endif
}
`;

/** What is painted, in this order; two of a kind so that no two crowns look combed alike. */
const PICTURES: { kind: SprayKind; wide: number; tall: number; draw: (p: Pen) => void }[] = [
  ...[1, 2].map(() => ({ kind: 'spruce' as const, wide: 0.94, tall: 1.55, draw: spruce })),
  ...[1, 2].map(() => ({ kind: 'birch' as const, wide: 0.62, tall: 1.6, draw: birch })),
  ...[1, 2].map(() => ({ kind: 'elm' as const, wide: 1.1, tall: 1.28, draw: elm })),
  ...[1, 2].map(() => ({ kind: 'poplar' as const, wide: 0.86, tall: 1.32, draw: poplar })),
  ...[1, 2].map(() => ({ kind: 'oak' as const, wide: 1.14, tall: 1.16, draw: oak })),
  ...[1, 2].map(() => ({ kind: 'apple' as const, wide: 0.78, tall: 0.82, draw: (p: Pen) => apple(p, false) })),
  { kind: 'bloom', wide: 0.78, tall: 0.82, draw: (p) => apple(p, true) },
];

/** metres: the side of a carpet */
export const CARPET = 1.28;
/**
 * Leaves and twigs of a species spread evenly over a square that fits to itself on all sides. The pictures of whole
 * trees are too small for single leaves, so on a sharp screen they get them from here. In the order of SPECIES: kind
 * of the leaves, how many, how long and wide, how far they turn from "up"; how many twigs, how far these do, how crooked.
 */
const CARPETS: readonly [kind: number, leaves: number, long: number, wide: number, turn: number, twigs: number, lean: number, zig: number][] = [
  [ELM, 1490, 0.062, 0.036, 3.14, 230, 3.14, 0.36],
  [DELTA, 700, 0.071, 0.064, 1.3, 230, 0.5, 0.12],
  [OAK, 530, 0.125, 0.07, 3.14, 230, 3.14, 0.45],
  [BIRCH, 1690, 0.052, 0.042, 1.2, 230, 0.35, 0.12],
  [NEEDLES, 715, 0.12, 0.049, 1.2, 230, 1.2, 0.12],
  [APPLE, 990, 0.074, 0.041, 3.14, 230, 3.14, 0.4],
];
/** The share of a carpet that its leaves cover (measured). */
export const COVERED = 0.8;

function carpet(n: number): [twigs: number[], leaves: number[]] {
  const [kind, leaves, long, wide, turn, twigs, lean, zig] = CARPETS[n];
  const r = dice(911 + n);
  const lists: [number[], number[]] = [[], []];
  // what reaches over an edge comes in again on the other side
  const put = (list: number[], x: number, y: number, a: number, size: number, ...more: number[]) => {
    const m = size / 2 + 0.05;
    const [u, v] = [x + (Math.sin(a) * size) / 2, y + (Math.cos(a) * size) / 2];
    for (const i of [-CARPET, 0, CARPET]) for (const j of [-CARPET, 0, CARPET]) if (u + i > -m && u + i < CARPET + m && v + j > -m && v + j < CARPET + m) list.push(x + i, y + j, a, size, ...more);
  };
  // steps that never come back to the same place spread points evenly
  const place = (i: number) => [((i * 0.7548777) % 1) * CARPET, ((i * 0.5698403) % 1) * CARPET];
  for (let i = 0; i < twigs; i++) {
    let [x, y] = place(i);
    let a = lean * (2 * r() - 1);
    const bend = 0.16 * (2 * r() - 1);
    for (let k = 0; k < 6; k++) {
      const b = a + side(k) * zig * (0.5 + r()) * 0.5;
      put(lists[0], x, y, b, 0.045, 0.0026 - 0.0003 * k, 0.0023 - 0.0003 * k, 0, TWIG);
      [x, y] = [x + Math.sin(b) * 0.045, y + Math.cos(b) * 0.045];
      a += bend;
    }
  }
  for (let i = 0; i < leaves; i++) {
    const [x, y] = place(i);
    put(lists[1], x, y, turn * (2 * r() - 1), long * (0.85 + 0.3 * r()), wide * (0.85 + 0.3 * r()), (0.42 + 0.58 * r()) * (0.74 + (0.26 * i) / leaves), r(), kind);
  }
  return lists;
}

/** Paints lists of twigs and leaves, eight numbers each (see Pen), over whatever is set as the target. */
function painter(renderer: WebGLRenderer): { paint: (lists: [number[], number[]], wide: number, high: number, sharp: number) => void; end: () => void } {
  const uniforms = { uSize: { value: [1, 1] }, uTexel: { value: 1 } };
  // each of the two leaves the channels of the other alone
  const blends = [
    { blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneFactor, blendEquationAlpha: MaxEquation, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor },
    { blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendEquationAlpha: AddEquation, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor },
  ] as const;
  const materials = blends.map((blend, n) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: n ? {} : { TWIGS: '' }, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, ...blend }));
  const [scene, camera] = [new Scene(), new Camera()];
  return {
    paint(lists, wide, high, sharp) {
      uniforms.uSize.value = [wide, high];
      uniforms.uTexel.value = 1 / sharp;
      const meshes = lists.map((list, n) => {
        const g = new InstancedBufferGeometry();
        const at = new Float32Array(list.length / 2);
        const how = new Float32Array(list.length / 2);
        for (let i = 0; i < list.length; i += 8) for (let c = 0; c < 4; c++) [at[i / 2 + c], how[i / 2 + c]] = [list[i + c], list[i + 4 + c]];
        g.setAttribute('aAt', new InstancedBufferAttribute(at, 4));
        g.setAttribute('aHow', new InstancedBufferAttribute(how, 4));
        g.setIndex([0, 1, 2, 2, 1, 3]);
        g.instanceCount = list.length / 8;
        materials[n].uniformsNeedUpdate = true;
        const m = new Mesh(g, materials[n]);
        m.frustumCulled = false;
        return m;
      });
      scene.add(...meshes);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      scene.clear();
      for (const m of meshes) m.geometry.dispose();
    },
    end: () => materials.forEach((m) => m.dispose()),
  };
}

/** What paints it, see city/warm.ts. */
export const SPRAY_BAKES: Source[] = [[VERTEX, FRAGMENT], [VERTEX, FRAGMENT, { TWIGS: '' }]];

/** `sharp` = texels of a metre */
export function sprays(renderer: WebGLRenderer, sharp: number): Sprays {
  // ---- where each of them goes: rows from the bottom, the tallest pictures first
  const width = 2 ** Math.round(Math.log2(sharp * 5));
  const edge = 4 / sharp;
  const of: Sprays['of'] = { elm: [], poplar: [], oak: [], birch: [], spruce: [], apple: [], bloom: [] };
  const [twigs, leaves]: [number[], number[]] = [[], []];
  let [x, y, row] = [edge, edge, 0];
  const spots = PICTURES.map(({ kind, wide, tall }) => {
    if (x + wide + edge > width / sharp) [x, y, row] = [edge, y + row + edge, 0];
    const spot = [x, y];
    // whoever asks what holds up the snow of a spruce looks far to the side, see treeglsl.ts: nothing of others must lie there
    const air = kind === 'spruce' ? 0.15 : edge;
    x += wide + air;
    row = Math.max(row, tall + air - edge);
    return spot;
  });
  const height = Math.ceil(((y + row + edge) * sharp) / 64) * 64;
  const [w, h] = [width / sharp, height / sharp];
  PICTURES.forEach(({ kind, wide, tall, draw }, n) => {
    const [left, bottom] = spots[n];
    const pen = new Pen(wide, tall, 77 + n * 13);
    draw(pen);
    const count = pen.leaves.length / 8;
    for (const [from, to] of [[pen.twigs, twigs], [pen.leaves, leaves]]) {
      for (let i = 0; i < from.length; i += 8) {
        // what lies under other leaves gets less light
        const tone = from === pen.leaves ? from[i + 5] * (0.74 + (0.26 * i) / 8 / count) : from[i + 5];
        to.push(from[i] + left, from[i + 1] + bottom, from[i + 2], from[i + 3], from[i + 4], tone, from[i + 6], from[i + 7]);
      }
    }
    of[kind].push({ box: [left / w, bottom / h, (left + wide) / w, (bottom + tall) / h], wide, tall });
  });

  const options = { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, colorSpace: NoColorSpace } as const;
  const { paint, end } = painter(renderer);
  const before = renderer.getRenderTarget();
  const target = new WebGLRenderTarget(width, height, options);
  target.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  renderer.setRenderTarget(target);
  paint([twigs, leaves], w, h, sharp);

  const size = 256;
  const rolls = new WebGLArrayRenderTarget(size, size, CARPETS.length, options);
  const carpets = rolls.texture as Texture & { mipmapsAutoUpdate: boolean };
  carpets.wrapS = carpets.wrapT = RepeatWrapping;
  for (let n = 0; n < CARPETS.length; n++) {
    carpets.mipmapsAutoUpdate = n === CARPETS.length - 1;
    renderer.setRenderTarget(rolls, n);
    paint(carpet(n), CARPET, CARPET, size / CARPET);
  }
  renderer.setRenderTarget(before);
  end();
  return { texture: target.texture, of, carpets };
}
