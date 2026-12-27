/**
 * Birds: the golden eagle a visitor flies with, the pigeons and mynas that fly up before somebody
 * on foot. All of them are made of a few curved sheets; the shaders beat their wings.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferGeometry, Matrix4, Mesh, type PerspectiveCamera, type RawShaderMaterial, Vector4 } from 'three';
import type { City } from '../city/city.ts';
import { Swarm } from './folk.ts';
import { STREET } from './glsl.ts';
import type { Shadows } from './shadows.ts';
import { LAID, laid } from './vehicle-ground.ts';

type V3 = readonly [number, number, number];
type V4 = readonly [number, number, number, number];
const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Reads a line through points [x, y]. */
const along = (line: readonly (readonly [number, number])[], x: number) => {
  let i = 1;
  while (i < line.length - 1 && line[i][0] < x) i++;
  const [a, b] = [line[i - 1], line[i]];
  return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])));
};

/** Sheets of vertices with whatever numbers a shader wants to know about them. */
class Sheets {
  place: number[] = [];
  own: number[][];
  index: number[] = [];
  private sizes: number[];

  constructor(...sizes: number[]) {
    this.sizes = sizes;
    this.own = sizes.map(() => []);
  }

  /** Rows of points that belong together; `close` = the last column meets the first one. */
  sheet(rows: readonly (readonly { p: V3; own: readonly (readonly number[])[] }[])[], close = false): void {
    const first = this.place.length / 3;
    const wide = rows[0].length;
    for (const row of rows) {
      for (const { p, own } of row) {
        this.place.push(...p);
        own.forEach((v, i) => this.own[i].push(...v));
      }
    }
    const at = (j: number, i: number) => first + j * wide + (i % wide);
    for (let j = 1; j < rows.length; j++) {
      for (let i = 1; i < wide + Number(close); i++) this.index.push(at(j - 1, i - 1), at(j, i), at(j - 1, i), at(j - 1, i - 1), at(j, i - 1), at(j, i));
    }
  }

  /** Normals of what is smooth: from the triangles, points at the same place share one. */
  normals(): Float32Array {
    const { place, index } = this;
    const sum = new Map<string, number[]>();
    const key = (i: number) => `${Math.round(place[3 * i] * 5000)},${Math.round(place[3 * i + 1] * 5000)},${Math.round(place[3 * i + 2] * 5000)}`;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map((i) => place.slice(3 * i, 3 * i + 3));
      const [e, f] = [b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (let k = 0; k < 3; k++) {
        const s = sum.get(key(index[t + k])) ?? [0, 0, 0];
        sum.set(key(index[t + k]), s.map((v, m) => v + n[m]));
      }
    }
    const out = new Float32Array(place.length);
    for (let i = 0; i < place.length / 3; i++) {
      const n = sum.get(key(i)) ?? [0, 0, 1];
      const l = Math.hypot(...n) || 1;
      out.set(n.map((v) => v / l), 3 * i);
    }
    return out;
  }

  fill(g: BufferGeometry, names: string[]): void {
    g.setAttribute('aPlace', new BufferAttribute(Float32Array.from(this.place), 3));
    names.forEach((name, i) => g.setAttribute(name, new BufferAttribute(Float32Array.from(this.own[i]), this.sizes[i])));
    g.setIndex(this.index);
  }
}

// ------------------------------------------------------------ the eagle

const PART = { body: 0, beak: 1, arm: 2, long: 3, short: 4, tail: 5, foot: 6 } as const;
/** Where the hand of the wing begins, metres to the right and forwards. */
const WRIST = [0.5, 0.115] as const;

/** A golden eagle with its wings spread, flat, front towards +y; the shader folds and beats them. */
function eagle(): Sheets {
  // root of a feather and its angle, spread; what it is, place in its row, its angle when folded, side; pattern
  const s = new Sheets(4, 4, 3);
  const NONE: V4 = [0, 0, 0, 0];

  // ---- trunk, neck and head: y, half width, half height, middle
  const TRUNK: V4[] = [[-0.36, 0.002, 0.002, 0.004], [-0.345, 0.030, 0.010, 0.004], [-0.29, 0.050, 0.022, 0.003], [-0.22, 0.066, 0.043, 0], [-0.13, 0.083, 0.068, -0.004], [-0.04, 0.095, 0.085, -0.006], [0.04, 0.098, 0.089, -0.005], [0.105, 0.088, 0.079, 0], [0.155, 0.068, 0.064, 0.008], [0.195, 0.052, 0.052, 0.016], [0.235, 0.045, 0.045, 0.022], [0.275, 0.0435, 0.0425, 0.026], [0.308, 0.039, 0.038, 0.027], [0.332, 0.029, 0.030, 0.025], [0.345, 0.019, 0.021, 0.021], [0.349, 0.001, 0.001, 0.019]];
  const N = 16;
  s.sheet(TRUNK.map(([y, w, h, z]) => Array.from({ length: N + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (i / N) * 2 * Math.PI;
    return { p: [Math.cos(a) * w, y, z + Math.sin(a) * h * (Math.sin(a) > 0 ? 0.92 : 1.05)] as const, own: [NONE, [PART.body, 0, 0, 0], [(i / N) * 0.56, y, Math.sin(a)]] };
  })));
  // the beak: yellow where it begins, hooked and dark at its end
  const BEAK: V4[] = [[0.336, 0.0165, 0.017, 0.016], [0.352, 0.0135, 0.0165, 0.0135], [0.368, 0.0095, 0.0135, 0.009], [0.381, 0.0055, 0.009, 0.001], [0.387, 0.001, 0.002, -0.009]];
  s.sheet(BEAK.map(([y, w, h, z]) => Array.from({ length: 9 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 8) * 2 * Math.PI;
    return { p: [Math.cos(a) * w, y, z + Math.sin(a) * h] as const, own: [NONE, [PART.beak, 0, 0, 0], [0, y, z + Math.sin(a) * h]] };
  })));

  for (const side of [1, -1]) {
    // ---- the arm under its small feathers: front edge, rear edge, thickness over x
    const FRONT = [[0, 0.110], [0.10, 0.126], [0.22, 0.128], [0.34, 0.147], [0.45, 0.174], [0.52, 0.180], [0.60, 0.170], [0.68, 0.152], [0.75, 0.132]] as const;
    const REAR = [[0, -0.135], [0.12, -0.120], [0.24, -0.104], [0.36, -0.082], [0.47, -0.046], [0.55, -0.022], [0.63, 0.010], [0.70, 0.058], [0.75, 0.118]] as const;
    const THICK = [[0, 0.050], [0.12, 0.046], [0.24, 0.038], [0.36, 0.030], [0.50, 0.024], [0.62, 0.014], [0.75, 0.005]] as const;
    const X = [0, 0.05, 0.10, 0.16, 0.22, 0.28, 0.34, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75];
    const over = (c: number) => 1.55 * Math.sqrt(c) * (1 - c) ** 0.75 + 0.12 * c;
    // from the rear edge above, around the front edge, to the middle below
    const C = [1, 0.8, 0.6, 0.42, 0.26, 0.13, 0.04, 0, -0.05, -0.2, -0.42, -0.62];
    s.sheet(X.map((x) => C.map((c) => {
      const [f, r, t] = [along(FRONT, x), along(REAR, x), along(THICK, x)];
      const z = c >= 0 ? 0.004 + t * over(c) : -0.004 - t * 0.55 * over(-c);
      return { p: [x, mix(f, r, Math.abs(c)), z] as const, own: [NONE, [PART.arm, 0, 0, side], [x, c, mix(f, r, Math.abs(c))]] };
    })));

    /** One long feather: seven or so pairs of points along its shaft, the front vane narrower than the rear one. */
    const feather = (part: number, root: V3, open: number, closed: number, long: number, wide: number, u: number, shape: readonly (readonly [number, number])[], front = 0.36, own = side) => {
      s.sheet(shape.map(([t, w]) => [-1, 0, 1].map((e) => ({
        p: [e * wide * w * (e > 0 ? front : 1 - front) + 0.012 * long * Math.sin(t * Math.PI), t * long, e ? -0.0016 : 0.0008] as const,
        own: [[...root, open * RAD], [part, u, closed * RAD, own], [t, e, long]],
      }))));
    };
    // ---- the hand: ten long feathers, the outer ones get narrow and stand apart like fingers
    const FINGER = [[0, 0.6], [0.2, 0.92], [0.40, 1], [0.50, 0.90], [0.60, 0.70], [0.76, 0.64], [0.89, 0.55], [0.965, 0.33], [1, 0.05]] as const;
    const BROAD = [[0, 0.7], [0.3, 0.95], [0.62, 1], [0.80, 0.90], [0.91, 0.66], [0.975, 0.36], [1, 0.05]] as const;
    const OPEN = [13, 21, 30, 39, 48.5, 58, 67.5, 77, 85.5, 93];
    const LONG = [0.292, 0.308, 0.330, 0.358, 0.394, 0.435, 0.468, 0.474, 0.444, 0.372];
    for (let i = 0; i < 10; i++) {
      const u = i / 9;
      feather(PART.long, [mix(0.508, 0.655, u), mix(0.105, 0.128, u), -0.0013 * i], OPEN[i], mix(-7, 13, u), LONG[i], i > 3 ? 0.074 : 0.062, u, i > 3 ? FINGER : BROAD);
    }
    // ---- the forearm and the upper arm
    for (let i = 0; i < 17; i++) {
      const u = i / 16;
      const x = mix(0.492, 0.085, u);
      feather(PART.short, [x, along([[0.08, 0.02], [0.24, 0.045], [0.5, 0.105]], x), 0.0012 * i], mix(9, -9, u), mix(-2, -14, u), along([[0, 0.283], [0.3, 0.302], [0.55, 0.300], [0.8, 0.262], [1, 0.205]], u), 0.058, u, BROAD, 0.42);
    }
    // ---- half of the tail
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6;
      feather(PART.tail, [0.006 + 0.020 * u, -0.235, 0.004 - 0.0014 * i], u, 0, 0.300 - 0.012 * u * u, 0.056, u, [[0, 0.5], [0.3, 0.8], [0.65, 1], [0.88, 1], [0.955, 0.82], [1, 0.25]], 0.5);
    }
    // ---- a foot under the tail
    const LEG: V4[] = [[-0.07, 0.030, 0.024, -0.050], [-0.14, 0.024, 0.018, -0.047], [-0.195, 0.011, 0.010, -0.038], [-0.232, 0.013, 0.010, -0.031], [-0.268, 0.006, 0.006, -0.036]];
    s.sheet(LEG.map(([y, w, h, z]) => Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * 2 * Math.PI;
      return { p: [side * 0.038 + Math.cos(a) * w, y, z + Math.sin(a) * h] as const, own: [NONE, [PART.foot, 0, 0, 0], [0, y, 0]] };
    })));
  }
  return s;
}

const g = (v: number) => v.toFixed(4);
const EAGLE_VERTEX = /* glsl */ `
in vec3 aPlace;           // metres; on a feather: across its shaft, along it, over it
in vec3 aFace;
in vec4 aRoot;            // where a feather grows, its angle from backwards to outwards
in vec4 aPart;            // what it is, place in its row, its angle when the wing is folded, side
in vec3 aRun;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uWing;       // how far the shoulder and the wrist are lifted (radians), folded 0..1, load on the feathers
uniform vec4 uTail;       // spread 0..1, turned, lifted; twist of the wings
uniform vec4 uHead;       // turned, lifted; how far the right and the left wing are folded on top
out vec3 vPos;
out vec3 vNormal;
out vec3 vRun;
flat out vec4 vPart;
vec2 spin(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
/** From the flat bird to the one that flies. */
vec3 pose(vec3 p) {
  int part = int(aPart.x + 0.5);
  if (part == ${PART.body} || part == ${PART.beak}) {
    // the head turns, the trunk does not
    float k = smoothstep(0.13, 0.25, p.y);
    p.yz = vec2(0.17, 0.01) + spin(p.yz - vec2(0.17, 0.01), uHead.y * k);
    p.xy = vec2(0.0, 0.17) + spin(p.xy - vec2(0.0, 0.17), -uHead.x * k);
    return p;
  }
  if (part == ${PART.foot}) return p;
  if (part == ${PART.tail}) {
    float a = aRoot.w * ${g(1 / RAD)} * mix(0.09, 0.62, uTail.x);
    vec3 q = vec3(cos(a) * p.x + sin(a) * p.y, sin(a) * p.x - cos(a) * p.y, p.z);
    q.xy += aRoot.xy;
    // the outer ones hang lower, the whole tail is a shallow roof
    q.z += aRoot.z - 0.10 * q.x * q.x / 0.12 - 0.05 * (q.x * aPart.y) + 0.10 * p.y * p.y * uTail.z * 6.0;
    q.x *= aPart.w;
    q.yz = vec2(-0.22, 0.0) + spin(q.yz - vec2(-0.22, 0.0), -uTail.z);
    q.xz = spin(q.xz, -uTail.y * smoothstep(-0.2, -0.4, q.y));
    return q;
  }
  // ---- a wing: folded in its plane first
  float fold = clamp(uWing.z + (aPart.w > 0.0 ? uHead.z : uHead.w), 0.0, 1.0), load = uWing.w;
  vec2 wrist = vec2(${g(WRIST[0])}, ${g(WRIST[1])}), to = wrist * vec2(1.0 - 0.36 * fold, 1.0) + vec2(0.0, 0.055 * fold);
  float hand = 1.15 * fold;
  vec3 q;
  if (part == ${PART.arm}) {
    float k = smoothstep(0.40, 0.62, p.x);
    vec2 inner = vec2(p.x * (1.0 - 0.36 * fold), p.y + 0.055 * fold * smoothstep(0.1, 0.5, p.x)), outer = to + spin(p.xy - wrist, -hand);
    q = vec3(mix(inner, outer, k), p.z);
  } else {
    float t = aRun.x, u = aPart.y;
    bool primary = part == ${PART.long};
    float a = mix(aRoot.w, aPart.z, fold);
    vec2 root = primary ? to + spin(aRoot.xy - wrist, -hand) : vec2(aRoot.x * (1.0 - 0.36 * fold), aRoot.y + 0.055 * fold * smoothstep(0.1, 0.5, aRoot.x));
    // every feather trembles a little in its own time
    float finger = primary ? smoothstep(0.25, 0.8, u) : 0.0, tremble = 0.005 * finger * t * t * sin(uTime * 31.0 + u * 40.0 + aPart.w);
    q = vec3(root + vec2(cos(a), sin(a)) * p.x + vec2(sin(a), -cos(a)) * p.y, aRoot.z + p.z);
    // the air bends the fingers up, the more the farther out they are
    q.z += (primary ? 0.030 + 0.125 * finger * load : -0.012) * t * t + tremble;
    // each one lies over its outer neighbour like a slat
    q.z -= p.x * (primary ? 0.16 : 0.10);
  }
  // hollow from below, the rear edge lower than the front one
  float back = min(q.y - 0.10, 0.0);
  q.z -= 0.42 * back * back * smoothstep(0.75, 0.35, q.x);
  q.z += uTail.w * (q.y - 0.08) * smoothstep(0.2, 0.9, q.x);
  // ---- then lifted, joint by joint
  float x = 0.05, z = 0.018, step_ = (q.x - x) / 8.0, a = 0.0;
  for (int i = 0; i < 8; i++) {
    float m = x + step_ * 0.5;
    a = uWing.x * smoothstep(0.03, 0.12, m) - 0.35 * uWing.x * smoothstep(0.20, 0.34, m) * step(0.0, uWing.x) + uWing.y * smoothstep(to.x - 0.09, to.x + 0.13, m);
    x += step_ * cos(a);
    z += step_ * sin(a);
  }
  q = vec3(x - sin(a) * q.z, q.y, z + cos(a) * q.z);
  q.x *= aPart.w;
  return q;
}
void main() {
  vec3 a = normalize(abs(aFace.z) < 0.9 ? cross(aFace, vec3(0.0, 0.0, 1.0)) : cross(aFace, vec3(0.0, 1.0, 0.0))), b = cross(aFace, a);
  vec3 p = pose(aPlace);
  vec3 n = cross(pose(aPlace + a * 0.003) - p, pose(aPlace + b * 0.003) - p);
  // the left wing is a mirror
  n *= aPart.w < 0.0 ? -1.0 : 1.0;
  int part = int(aPart.x + 0.5);
  // a feather is written with its tip backwards: its upper side needs another sign
  if (part == ${PART.long} || part == ${PART.short} || part == ${PART.tail}) n = -n;
  vNormal = mat3(modelMatrix) * (n / max(length(n), 1e-9));
  vRun = aRun;
  vPart = aPart;
  vPos = (modelMatrix * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.0));
}
`;

const EAGLE_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
in vec3 vRun;
flat in vec4 vPart;
uniform float uOver;      // metres over the ground
out vec4 fragColour;
${STREET}
/** Small feathers that lie over each other like tiles, tips towards +y: metres of its own width to the edge of the tip, across it, its dice. */
vec3 tile(vec2 p) {
  float j = floor(p.y);
  for (int k = 1; k >= 0; k--) {
    float row = j - float(k), x = p.x + 0.5 * mod(row, 2.0), dx = fract(x) - 0.5, tip = row + 1.0 + 0.62 * sqrt(max(1.0 - 3.6 * dx * dx, 0.0)) - 0.25;
    if (p.y < tip || k == 0) return vec3(tip - p.y, dx, hash(vec2(floor(x) + 300.0, row + 300.0)));
  }
  return vec3(0.0);
}
const vec3 DARK = vec3(0.030, 0.0195, 0.0125), BROWN = vec3(0.053, 0.0345, 0.0215), PALE = vec3(0.185, 0.128, 0.076), GOLD = vec3(0.34, 0.200, 0.078);
/** A small feather: dark in the middle, worn and pale at its rim, a shadow under the next one. */
vec3 plume(vec3 t, vec3 body, vec3 rim, float fine, inout vec2 bend) {
  body *= 0.72 + 0.56 * t.z;
  bend += vec2(t.y * 0.9, 0.35 - 0.8 * smoothstep(0.30, 0.0, t.x)) * fine;
  float worn = smoothstep(0.26, 0.05, t.x);
  return mix(body * 0.95, mix(body, rim, worn * 0.75) * mix(0.55, 1.0, smoothstep(1.35, 0.8, t.x)) * (1.0 - 0.35 * smoothstep(0.03, 0.0, abs(t.y)) * smoothstep(0.1, 0.4, t.x)), fine);
}
void main() {
  int part = int(vPart.x + 0.5);
  vec3 n = vNormal / max(length(vNormal), 1e-4), way = vPos - uEye;
  float far = length(way), e = max(far * 0.0011, 3e-4);
  vec3 look = way / max(far, 1e-3), body = DARK;
  bool below = dot(n, look) > 0.0 && part >= ${PART.arm} && part <= ${PART.tail};
  if (below) n = -n;
  vec2 bend = vec2(0.0);
  float thin_ = 0.0, shade = 1.0, gloss = 0.16;
  if (part == ${PART.body}) {
    float y = vRun.y, fine = smoothstep(0.012, 0.004, e);
    // from the mantle to the tail the feathers get longer; crown and nape are of old gold
    float size = mix(0.021, 0.032, smoothstep(0.16, -0.2, y));
    vec3 t = tile(vec2(vRun.x / 0.028 + 0.5, (0.4 - y) / size * 0.72));
    vec4 a = texture(uNoise, vec2(vRun.x * 5.0, y * 1.1));
    float nape = smoothstep(0.115, 0.215, y + 0.05 * (a.w - 0.5) + 0.02 * vRun.z), rump = smoothstep(-0.20, -0.29, y);
    body = plume(t, mix(BROWN * 0.80, mix(BROWN, PALE, 0.45), rump), mix(PALE * 0.55, PALE * 0.95, rump), fine, bend);
    // pointed feathers on the neck, streak by streak
    float streak = texture(uNoise, vec2(vRun.x * 13.0, y * 2.1 + 0.3)).w;
    body = mix(body, mix(GOLD * 0.30, GOLD * 1.10, smoothstep(0.28, 0.72, streak)) * mix(1.0, 0.72, smoothstep(0.27, 0.33, y)), nape * mix(0.35, 1.0, smoothstep(-0.5, 0.35, vRun.z)));
    bend = mix(bend, vec2((streak - 0.5) * 1.2, 0.0), nape);
    body *= mix(0.62, 1.0, smoothstep(-0.7, 0.2, vRun.z));
    // the eye under its brow
    vec2 q = vec2(vRun.y - 0.316, vRun.z - 0.30);
    float eye = length(q * vec2(1.0, 0.030));
    body = mix(body, vec3(0.012, 0.008, 0.005), smoothstep(0.0095, 0.0070, eye));
    gloss = mix(gloss, 0.9, smoothstep(0.0075, 0.0055, eye));
  } else if (part == ${PART.beak}) {
    body = mix(vec3(0.60, 0.42, 0.035), vec3(0.035, 0.034, 0.036), smoothstep(0.350, 0.356, vRun.y));
    gloss = 0.7;
  } else if (part == ${PART.foot}) {
    body = mix(DARK, vec3(0.36, 0.25, 0.04), smoothstep(-0.19, -0.205, vRun.y));
    body = mix(body, vec3(0.02), smoothstep(-0.255, -0.262, vRun.y));
  } else if (part == ${PART.arm}) {
    float x = vRun.x, c = vRun.y, fine = smoothstep(0.012, 0.004, e);
    if (c > 0.0) {
      // three sorts of small feathers, the middle ones worn pale by the sun: the light band every berkut has
      float small = 0.0175, deep = c * mix(0.25, 0.10, smoothstep(0.45, 0.75, x));
      vec3 t = tile(vec2(x / small, deep / small * 0.8));
      float band = smoothstep(0.24, 0.42, c) * smoothstep(0.78, 0.60, c) * smoothstep(0.62, 0.40, x) * smoothstep(0.02, 0.12, x);
      float dusk = texture(uNoise, vec2(x * 2.0, c * 0.6)).z;
      vec2 b = vec2(0.0);
      body = plume(t, mix(BROWN * 0.85, PALE, band * (0.30 + 0.75 * dusk)), mix(PALE * 0.5, PALE * 1.45, band), fine, b);
      // the last row is long: its tips lie on the flight feathers
      float wide = 0.031, u = x / wide, k = floor(u), dx = fract(u) - 0.5, tip = 0.93 + 0.07 * sqrt(max(1.0 - 3.8 * dx * dx, 0.0)) + 0.012 * (hash(vec2(k, 7.0)) - 0.5);
      if (c > tip) discard;
      float last = smoothstep(0.615, 0.635, c + 0.03 * dx * dx * 4.0);
      vec3 l = mix(BROWN, PALE, 0.10 + 0.22 * hash(vec2(k, 11.0)) * smoothstep(0.55, 0.2, x)) * (0.55 + 0.35 * hash(vec2(k, 3.0)));
      l = mix(l, PALE * 0.9, smoothstep(0.045, 0.006, tip - c) * 0.6) * (1.0 - 0.45 * smoothstep(0.38, 0.50, abs(dx))) * (0.65 + 0.35 * smoothstep(0.63, 0.72, c)) * (1.0 - 0.3 * smoothstep(0.035, 0.0, abs(dx)));
      body = mix(body, l, last);
      bend = mix(b, vec2(dx * 0.9, 0.0) * fine, last);
    } else {
      vec3 t = tile(vec2(x / 0.024, -c * 0.22 / 0.024 * 0.8));
      if (-c > 0.58 + 0.04 * sin(x * 210.0)) discard;
      body = plume(t, BROWN * 0.85, PALE * 0.55, fine, bend);
    }
  } else {
    // ---- a flight feather: shaft, two vanes of fine barbs, faint bars
    float t = vRun.x, s = vRun.y, u = vPart.y, long_ = vRun.z, fine = smoothstep(0.009, 0.003, e);
    vec4 a = texture(uNoise, vec2(t * long_ * 1.6 + u * 7.0, s * 0.11 + u * 3.0));
    float barb = texture(uNoise, vec2((t * long_ - abs(s) * 0.022) * 21.0 + u, s * 0.4 + u * 5.0)).w;
    bool tail = part == ${PART.tail};
    float bars = smoothstep(0.35, 0.75, 0.5 + 0.5 * sin((t * long_ + 0.012 * abs(s) + 0.016 * a.z) * (tail ? 95.0 : 118.0) + u * 5.0));
    if (tail) {
      body = mix(vec3(0.098, 0.077, 0.058), vec3(0.036, 0.027, 0.020), bars * 0.75);
      body = mix(body, vec3(0.021, 0.0155, 0.012), smoothstep(0.62, 0.72, t + 0.05 * (a.z - 0.5)));
      body = mix(body, PALE * 0.8, smoothstep(0.975, 0.995, t) * 0.5);
    } else {
      float outer = part == ${PART.long} ? smoothstep(0.2, 0.7, u) : 0.0;
      vec3 root = mix(vec3(0.070, 0.053, 0.039), vec3(0.120, 0.101, 0.082), outer * 0.6);
      body = mix(root, vec3(0.026, 0.0195, 0.015), smoothstep(0.30, 0.66, t + 0.08 * (a.z - 0.5)));
      body *= 1.0 - 0.42 * bars * (1.0 - smoothstep(0.55, 0.85, t) * 0.6);
      body = mix(body, PALE * 0.62, smoothstep(0.970, 0.995, t) * 0.55);
    }
    if (below) body = mix(body, vec3(0.135, 0.122, 0.105) * (0.62 + 0.38 * (1.0 - bars)), 0.45);
    body *= mix(1.0, 0.78 + 0.44 * barb, fine);
    // rim, shaft, and the shadow of the feather that lies on this one
    body *= 1.0 + 0.45 * smoothstep(0.80, 0.97, abs(s)) * fine;
    float shaft = smoothstep(0.055 + e * 6.0, 0.015, abs(s));
    body = mix(body, below ? vec3(0.32, 0.28, 0.22) : vec3(0.030, 0.021, 0.015), shaft * 0.75 * (1.0 - t * 0.6));
    float apart = part == ${PART.long} ? smoothstep(0.35, 0.6, u) * smoothstep(0.42, 0.62, t) : 0.0;
    shade *= 1.0 - 0.52 * smoothstep(0.05, -0.55, s) * (1.0 - apart) * (below ? 0.3 : 1.0);
    bend = vec2(-s * 0.42 + (barb - 0.5) * 0.35 * fine, 0.0);
    thin_ = 0.55 + 0.45 * apart;
    gloss = 0.30;
  }
  // ---- light
  vec3 side = cross(vec3(0.0, 0.0, 1.0), n);
  side = length(side) > 0.05 ? normalize(side) : vec3(1.0, 0.0, 0.0);
  n = normalize(n + (side * bend.x + cross(n, side) * bend.y) * 0.55);
  float key = shadowAt(vPos, n) * cloudShade(vPos), sun = dot(n, uSun);
  vec3 c = body * daylight(n, 0.9, key, 1.0) * shade;
  // sun from the other side glows through the vanes
  c += thin_ * (body + 0.012) * vec3(1.15, 0.82, 0.50) * uSunLight * key * max(-sun, 0.0) * 0.38;
  float rim = pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 4.0);
  vec3 away = reflect(look, n);
  c += (skyColour(vec3(away.xy, max(away.z, 0.0))) * rim * 0.45 + uSunLight * key * pow(max(dot(away, uSun), 0.0), 14.0) * 0.22) * gloss;
  // the city lights a bird from below
  if (uNight > 0.0) {
    float glow = textureLod(uMap, (vPos.xy - uMapBox.xy) * uMapBox.z, 5.0).a;
    c += body * (LAMP * glow * (0.55 - 0.45 * n.z) * exp(-uOver / 260.0) * 1.6 + lampsAt(vPos.xy * uWrap, uOver)) * uNight * uDim;
  }
  c *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(air(c, vPos), 1.0);
}
`;

/** The bird somebody flies with. */
export class Eagle {
  private city: City;
  private mesh: Mesh;
  private wing = new Vector4();
  private tail = new Vector4(0.4, 0, 0, 0);
  private head = new Vector4();
  private over = { value: 100 };
  private clock = 0;
  private stroke = 0;
  private was = { x: 0, y: 0, z: 0, heading: 0, speed: 14, rate: 0, effort: 0, dive: 0, slow: 0 };
  private turn = [new Matrix4(), new Matrix4(), new Matrix4()];

  constructor(city: City, uniforms: Record<string, { value: unknown }>) {
    this.city = city;
    const shape = eagle();
    const geometry = new BufferGeometry();
    const face = shape.normals();
    shape.fill(geometry, ['aRoot', 'aPart', 'aRun']);
    // whatever is a feather is flat: its shader bends it
    const parts = shape.own[1];
    for (let i = 0; i < face.length / 3; i++) {
      const part = parts[4 * i];
      if (part === PART.long || part === PART.short || part === PART.tail) face.set([0, 0, 1], 3 * i);
    }
    geometry.setAttribute('aFace', new BufferAttribute(face, 3));
    const material = Object.assign(city.material(EAGLE_VERTEX, EAGLE_FRAGMENT, { ...uniforms, uWing: { value: this.wing }, uTail: { value: this.tail }, uHead: { value: this.head }, uOver: this.over }), { side: DoubleSide });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 0.45;
    this.mesh.visible = false;
    city.scene.add(this.mesh);
  }

  get visible(): boolean {
    return this.mesh.visible;
  }
  set visible(yes: boolean) {
    this.mesh.visible = yes;
  }

  /**
   * Metres of the map; heading clockwise from north, pitch and bank (right wing down) in degrees;
   * how hard it works, 0 = glides, 1 = climbs. The place in the stroke, 0..1, it can count by itself.
   * Whoever takes off looks out of it for a moment: `size` lets it grow when the eyes are out.
   */
  place(x: number, y: number, z: number, heading: number, pitch: number, bank: number, beat: number, stroke?: number, size = 1): void {
    const { was, wing, tail, head, city } = this;
    const now = city.uniforms.uTime.value;
    const dt = clamp(now - this.clock, 0, 0.1);
    this.clock = now;
    const moved = Math.hypot(x - was.x, y - was.y, z - was.z);
    const calm = 1 - Math.exp(-dt * 3);
    if (dt > 0 && moved < 20) {
      was.speed += (moved / dt - was.speed) * calm;
      was.rate += (clamp(((((heading - was.heading) % 360) + 540) % 360 - 180) / dt, -90, 90) - was.rate) * calm;
    }
    Object.assign(was, { x, y, z, heading });
    was.effort += (beat - was.effort) * (dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
    this.stroke = stroke ?? (this.stroke + dt * (1.5 + 0.9 * beat) * soft(0, 0.12, beat)) % 1;
    const [e, a] = [was.effort, this.stroke * 2 * Math.PI];
    // fast and steep down: the wings close; slow or in a bend: everything opens
    was.dive += (Math.max(soft(20, 44, was.speed), 0.75 * soft(-12, -50, pitch)) - was.dive) * (dt > 0 ? 1 - Math.exp(-dt * 2) : 1);
    const slow = Math.max(soft(15, 9, was.speed), soft(12, 40, Math.abs(bank)) * 0.7, e * 0.55);
    was.slow += (slow - was.slow) * (dt > 0 ? calm : 1);
    const [up, down] = [Math.max(-Math.sin(a), 0), Math.max(Math.sin(a), 0)];
    const sway = Math.sin(now * 0.9) * 0.012 + Math.sin(now * 2.3) * 0.006;
    wing.set(
      mix(0.17 + sway + 0.05 * was.slow - 0.06 * was.dive, 0.12 + 0.60 * Math.cos(a), e),
      mix(0.015 - sway, 0.50 * down - 0.72 * up, e),
      clamp(0.02 + 0.62 * was.dive + e * 0.42 * Math.max(-Math.sin(a + 0.35), 0) ** 1.2),
      mix(1 - 0.35 * was.dive, 0.75 + 0.75 * down - 1.05 * up, e),
    );
    const steer = clamp(was.rate / 70, -1, 1);
    tail.set(clamp(0.28 + 0.62 * was.slow - 0.28 * was.dive), -steer * 0.38 - 0.05 * Math.sin(now * 0.7), 0.05 * was.slow + e * 0.10 * Math.sin(a + 0.9), e * (0.26 * down - 0.20 * up));
    head.set(clamp(steer * 0.5 + 0.16 * Math.sin(now * 0.37) * Math.sin(now * 0.83), -0.6, 0.6), clamp(-pitch * RAD * 0.35, -0.35, 0.45) - 0.04, 0.12 * Math.max(steer, 0), 0.12 * Math.max(-steer, 0));
    this.over.value = Math.max(z - city.height(x, y), 0);
    // a stroke lifts the trunk a little
    const bob = -0.032 * e * Math.sin(a);
    const [m, rx, ry] = this.turn;
    m.makeRotationZ(-heading * RAD).multiply(rx.makeRotationX(pitch * RAD)).multiply(ry.makeRotationY(bank * RAD));
    m.multiply(rx.makeScale(size, size, size));
    m.setPosition(x, y, z + bob);
    this.mesh.matrix.copy(m);
    this.mesh.matrixWorld.copy(m);
  }
}

// ------------------------------------------------------------ pigeons and mynas

/** How a small bird is built, from the rump to the tip of the beak: standing [y, z], flying [y, z], half width, half height. */
type Rib = readonly [number, number, number, number, number, number];
interface Sort {
  ribs: Rib[];
  /** where the tail ends when it stands and when it flies, half its width there, folded and spread */
  tail: readonly [number, number, number, number, number, number];
  /** half of its span, depth of the wing, where the legs begin */
  wing: readonly [number, number];
  leg: readonly [number, number];
}
const PIGEON: Sort = {
  ribs: [[-0.095, 0.098, -0.115, 0, 0.012, 0.008], [-0.055, 0.108, -0.070, 0, 0.030, 0.022], [-0.010, 0.116, -0.020, -0.003, 0.043, 0.039], [0.032, 0.130, 0.030, -0.004, 0.046, 0.046], [0.064, 0.152, 0.075, 0, 0.038, 0.039], [0.077, 0.176, 0.108, 0.008, 0.024, 0.026], [0.081, 0.196, 0.130, 0.014, 0.0185, 0.0195], [0.088, 0.212, 0.150, 0.018, 0.0175, 0.0185], [0.103, 0.217, 0.166, 0.018, 0.0120, 0.0130], [0.110, 0.2155, 0.173, 0.017, 0.0045, 0.0050], [0.124, 0.210, 0.188, 0.0145, 0.0008, 0.0010]],
  tail: [-0.205, 0.086, -0.225, -0.004, 0.027, 0.070],
  wing: [0.33, 0.118],
  leg: [0.021, 0.088],
};
const MYNA: Sort = {
  ribs: [[-0.075, 0.068, -0.090, 0, 0.010, 0.007], [-0.045, 0.083, -0.055, 0, 0.022, 0.018], [-0.012, 0.099, -0.018, -0.003, 0.031, 0.030], [0.018, 0.119, 0.022, -0.003, 0.033, 0.034], [0.037, 0.140, 0.055, 0, 0.027, 0.029], [0.045, 0.157, 0.079, 0.005, 0.0195, 0.021], [0.049, 0.170, 0.096, 0.009, 0.0165, 0.0175], [0.057, 0.181, 0.112, 0.012, 0.0155, 0.0165], [0.070, 0.183, 0.125, 0.011, 0.0100, 0.0115], [0.077, 0.181, 0.132, 0.010, 0.0044, 0.0054], [0.096, 0.175, 0.151, 0.006, 0.0008, 0.0010]],
  tail: [-0.142, 0.032, -0.165, -0.002, 0.018, 0.046],
  wing: [0.215, 0.088],
  leg: [0.014, 0.078],
};
const LIMB = { trunk: 0, tail: 1, leg: 2, wing: 3 } as const;

/** Every point twice: standing with folded wings, flying with spread ones. */
function small({ ribs, tail, wing, leg }: Sort): { g: InstancedBufferGeometry; triangles: number } {
  const s = new Sheets(3, 4);
  const at = (r: number, k: 0 | 2) => {
    const i = Math.min(Math.floor(r), ribs.length - 2);
    const t = r - i;
    const v = (j: number) => mix(ribs[i][j], ribs[i + 1][j], t);
    // across the way the spine goes
    const [a, b] = [ribs[Math.max(i - Number(t < 0.5), 0)], ribs[Math.min(i + 1 + Number(t >= 0.5), ribs.length - 1)]];
    const [dy, dz] = [b[k] - a[k], b[k + 1] - a[k + 1]];
    const l = Math.hypot(dy, dz) || 1;
    return { y: v(k), z: v(k + 1), w: v(4), h: v(5), uy: -dz / l, uz: dy / l };
  };
  const skin = (r: number, angle: number, k: 0 | 2, out = 1): V3 => {
    const p = at(r, k);
    const [c, h] = [Math.cos(angle * RAD) * p.w * out, Math.sin(angle * RAD) * p.h * out];
    return [c, p.y + p.uy * h, p.z + p.uz * h];
  };
  const N = 8;
  s.sheet(ribs.map((_, r) => Array.from({ length: N + 1 }, (_, i) => {
    const angle = -90 + (i / N) * 360;
    return { p: skin(r, angle, 0), own: [skin(r, angle, 2), [LIMB.trunk, r / (ribs.length - 1), Math.sin(angle * RAD), 0]] };
  })));
  const root = { stand: skin(0.4, 60, 0), fly: skin(0.4, 60, 2) };
  s.sheet([0, 0.55, 1].map((t) => [-1, 0, 1].map((e) => {
    const [w, wide] = [mix(ribs[1][4] * 0.75, tail[4], t), mix(ribs[1][4] * 0.8, tail[5], t)];
    const roof = 0.003 * (1 - Math.abs(e));
    return { p: [e * w, mix(root.stand[1], tail[0], t), mix(root.stand[2], tail[1], t) + roof] as const, own: [[e * wide, mix(root.fly[1], tail[2], t) + 0.012 * Math.abs(e) * t, mix(root.fly[2], tail[3], t) + roof], [LIMB.tail, t, e, 0]] };
  })));
  for (const side of [1, -1]) {
    const [lx, lz] = leg;
    // a shin seen from everywhere, three toes
    for (const [ax, ay] of [[0.0026, 0], [0, 0.0026]]) {
      s.sheet([[lz + 0.02, -0.004, 0], [0.004, 0.006, 1]].map(([z, y, t]) => [-1, 1].map((e) => ({ p: [side * lx + e * ax, y + e * ay, z] as const, own: [[side * lx * 0.8 + e * ax, -0.03 - 0.05 * t + e * ay, -0.030], [LIMB.leg, t, 0, side]] }))));
    }
    for (const a of [-0.45, 0, 0.45]) {
      s.sheet([0, 1].map((t) => [-1, 1].map((e) => ({ p: [side * lx + Math.sin(a) * 0.028 * t + e * 0.0022 * Math.cos(a), 0.004 + Math.cos(a) * 0.028 * t, 0.004 - 0.002 * t] as const, own: [[side * lx * 0.8, -0.085, -0.030], [LIMB.leg, 1, 0, side]] }))));
    }
    // ---- the wing, from the shoulder to the tip: on the flank, in the air
    const [span, deep] = wing;
    const [end, tip] = [{ y: mix(root.stand[1], tail[0], 0.62), z: mix(root.stand[2], tail[1], 0.62) + 0.006 }, 0.5 * tail[4]];
    const FOLDED: [number, number, number, number][] = [[3.9, 2, 3.75, 64], [3.2, -34, 2.5, 66], [1.75, -32, 1.3, 72]];
    const SPREAD: [number, number, number][] = [[0.07, 0.50, -0.44], [0.40, 0.70, -0.42], [0.70, 0.52, -0.46], [1, -0.18, -0.42]];
    s.sheet(SPREAD.map(([x, front, rear], j) => [0, 0.5, 1].map((c) => {
      const f = FOLDED[j];
      const p: V3 = f ? skin(mix(f[0], f[2], c), mix(f[1], f[3], c), 0, c === 0.5 ? 1.13 : 1.05) : [mix(tip, 0.2 * tip, c), end.y, end.z + 0.004 * c];
      return { p: [p[0] * side, p[1], p[2]] as const, own: [[side * x * span, mix(front, rear, c) * deep + 0.03, 0.012 + (c === 0.5 ? 0.007 : 0)], [LIMB.wing, x, c, side]] };
    })));
  }
  const geometry = new InstancedBufferGeometry();
  const stand = s.normals();
  s.fill(geometry, ['aOpen', 'aPart']);
  const place = s.place;
  s.place = s.own[0];
  const fly = s.normals();
  s.place = place;
  // the left side is a mirror: its sheets are wound the other way
  const parts = s.own[1];
  for (const face of [stand, fly]) for (let i = 0; i < face.length / 3; i++) if (parts[4 * i] === LIMB.wing && parts[4 * i + 3] < 0) for (let k = 0; k < 3; k++) face[3 * i + k] *= -1;
  geometry.setAttribute('aFace', new BufferAttribute(stand, 3));
  geometry.setAttribute('aFaceOpen', new BufferAttribute(fly, 3));
  return { g: geometry, triangles: s.index.length / 3 };
}

const SMALL_VERTEX = /* glsl */ `
in vec3 aPlace;           // standing
in vec3 aFace;
in vec3 aOpen;            // flying
in vec3 aFaceOpen;
in vec4 aPart;            // what it is, along it 0..1, across it, side
in vec4 aSpot;            // x, y, z from the anchor, turned clockwise from north
in vec4 aPose;            // nose up, right wing down (radians), flies 0..1, place in the stroke of the wings (radians)
in vec4 aLife;            // steps walked, nose on the ground 0..1, dice, how strong the strokes are
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vPos;
out vec3 vNormal;
flat out vec2 vWho;       // part, dice
out vec3 vPart;           // along, across; flies
vec2 spin(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
void main() {
  int part = int(aPart.x + 0.5);
  float fly = aPose.z, u = aPart.y, dice = aLife.z, size = 0.93 + 0.14 * dice;
  vec3 p = aPlace, f = aFace, q = aOpen, h = aFaceOpen;
  // ---- on the ground: the head stays behind and catches up, step by step
  float step_ = fract(aLife.x), nod = step_ < 0.72 ? 1.0 - step_ / 0.36 : -1.0 + (step_ - 0.72) / 0.14, on = 1.0 - fly;
  if (part == ${LIMB.leg}) {
    float swing = sin(3.14159 * aLife.x + (aPart.w > 0.0 ? 0.0 : 3.14159));
    p.y += 0.020 * swing * u * step(0.001, aLife.x);
    p.z += 0.010 * max(cos(3.14159 * aLife.x + (aPart.w > 0.0 ? 0.0 : 3.14159)), 0.0) * u * step(0.001, aLife.x);
  } else {
    float neck = part == ${LIMB.trunk} ? smoothstep(0.42, 0.68, u) : 0.0;
    p.y += 0.013 * nod * neck * step(0.001, aLife.x);
    vec2 hip = vec2(-0.005, 0.10), at = vec2(0.06, 0.15);
    // down to a crumb: the trunk tips over, the neck a little more
    p.yz = at + spin(p.yz - at, -1.25 * aLife.y * neck);
    f.yz = spin(f.yz, -1.25 * aLife.y * neck);
    p.yz = hip + spin(p.yz - hip, -0.62 * aLife.y);
    f.yz = spin(f.yz, -0.62 * aLife.y);
  }
  // ---- in the air
  if (part == ${LIMB.wing}) {
    // the tip comes after the shoulder; on its way up the wing is drawn in
    float s = aPart.w, x = abs(q.x), a = aLife.w * 0.95 * cos(aPose.w - 1.5 * u) + 0.16 + 0.22 * (1.0 - aLife.w), up = max(-sin(aPose.w), 0.0) * aLife.w;
    x *= 1.0 - 0.34 * up * u;
    q = vec3(s * (0.02 + (x - 0.02) * cos(a) - q.z * sin(a)), q.y - 0.05 * up * u, (x - 0.02) * sin(a) + q.z * cos(a));
    h.xz = spin(h.xz, s * a);
  }
  q.yz = spin(q.yz, aPose.x);
  h.yz = spin(h.yz, aPose.x);
  q.xz = spin(q.xz, -aPose.y);
  h.xz = spin(h.xz, -aPose.y);
  p = mix(p, q + vec3(0.0, 0.0, 0.11), fly);
  f = mix(f, h, fly);
  float s = sin(aSpot.w), c = cos(aSpot.w);
  mat2 turn = mat2(c, -s, s, c);
  p.xy = turn * p.xy;
  vNormal = vec3(turn * f.xy, f.z);
  vec4 at = modelMatrix * vec4(p * size + aSpot.xyz, 1.0);
  vPos = at.xyz;
  vWho = vec2(aPart.x, dice);
  vPart = vec3(aPart.yz, fly);
  gl_Position = projectionMatrix * (viewMatrix * at);
}
`;

const SMALL_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
flat in vec2 vWho;
in vec3 vPart;
out vec4 fragColour;
${STREET}
void main() {
  int part = int(vWho.x + 0.5);
  float dice = vWho.y, u = vPart.x, v = vPart.y, gloss = 0.12;
  vec3 n = vNormal / max(length(vNormal), 1e-4), way = vPos - uEye, look = way / max(length(way), 1e-3), body;
  if (part == ${LIMB.wing} || part == ${LIMB.tail}) n *= dot(n, look) > 0.0 ? -1.0 : 1.0;
#ifdef MYNA
  if (part == ${LIMB.trunk}) {
    body = mix(vec3(0.078, 0.048, 0.031), vec3(0.110, 0.072, 0.050), smoothstep(0.1, -0.7, v));
    body = mix(body, vec3(0.42), smoothstep(0.24, 0.12, u) * smoothstep(-0.2, -0.6, v));
    // a black hood, yellow skin around the eye, a yellow beak
    body = mix(body, vec3(0.010, 0.010, 0.012), smoothstep(0.42, 0.52, u));
    body = mix(body, vec3(0.62, 0.40, 0.02), smoothstep(0.10, 0.05, abs(u - 0.745)) * smoothstep(0.42, 0.22, abs(v - 0.05)));
    body = mix(body, vec3(0.03), smoothstep(0.030, 0.020, length(vec2(u - 0.775, (v - 0.22) * 0.10))));
    body = mix(body, vec3(0.62, 0.41, 0.03), smoothstep(0.865, 0.885, u));
    gloss = 0.35;
  } else if (part == ${LIMB.tail}) body = mix(vec3(0.016, 0.014, 0.014), vec3(0.50), smoothstep(0.80, 0.86, u + 0.10 * abs(v)));
  else if (part == ${LIMB.leg}) body = vec3(0.46, 0.29, 0.03);
  else {
    // coverts as brown as the back, black flight feathers, and between them the white that flashes when it flies
    body = mix(vec3(0.070, 0.043, 0.028), vec3(0.018, 0.014, 0.013), smoothstep(0.42, 0.52, v + 0.5 * smoothstep(0.42, 0.62, u)));
    float white = mix(0.035, 0.115, vPart.z);
    body = mix(body, vec3(0.50), smoothstep(0.03, 0.0, abs(u - 0.54) - white) * smoothstep(0.10, 0.20, v) * smoothstep(mix(0.42, 0.86, vPart.z), mix(0.34, 0.74, vPart.z), v));
  }
#else
  // blue ones with two bars, dark chequered ones, some white or red ones
  float sort = fract(dice * 7.31);
  vec3 blue = sort < 0.62 ? vec3(0.172, 0.182, 0.198) : sort < 0.84 ? vec3(0.066, 0.070, 0.079) : sort < 0.92 ? vec3(0.150, 0.066, 0.042) : vec3(0.50, 0.50, 0.49);
  vec3 dark = sort < 0.84 ? vec3(0.056, 0.061, 0.072) : sort < 0.92 ? vec3(0.090, 0.040, 0.030) : vec3(0.40);
  if (part == ${LIMB.trunk}) {
    body = mix(blue, dark, smoothstep(0.30, 0.50, u));
    body = mix(body, vec3(0.45), smoothstep(0.17, 0.10, u) * smoothstep(-0.1, 0.4, v));
    // the neck is green from one side and violet from the other
    float turn_ = dot(n, normalize(vec3(-look.y, look.x, 0.6))), neck = smoothstep(0.38, 0.47, u) * smoothstep(0.68, 0.58, u);
    body = mix(body, mix(vec3(0.026, 0.085, 0.056), vec3(0.088, 0.040, 0.082), smoothstep(-0.35, 0.45, turn_)), neck * (sort < 0.92 ? 0.8 : 0.2));
    gloss += 0.4 * neck;
    body = mix(body, vec3(0.45, 0.13, 0.02), smoothstep(0.030, 0.018, length(vec2(u - 0.765, (v - 0.18) * 0.10))));
    body = mix(body, vec3(0.45), smoothstep(0.870, 0.890, u) * smoothstep(0.93, 0.915, u) * step(0.0, v));
    body = mix(body, vec3(0.030), smoothstep(0.915, 0.930, u));
  } else if (part == ${LIMB.tail}) body = mix(blue, vec3(0.022, 0.024, 0.030), smoothstep(0.68, 0.76, u));
  else if (part == ${LIMB.leg}) body = vec3(0.22, 0.055, 0.045);
  else {
    float inner = smoothstep(0.62, 0.46, u), below = step(n.z * vPart.z, -0.01);
    body = mix(blue * 1.15, dark, smoothstep(0.55, 0.9, v) * 0.35 * (1.0 - inner) + smoothstep(0.72, 1.0, u) * 0.6);
    if (sort < 0.84) {
      float bars = max(smoothstep(0.035, 0.015, abs(v - 0.60) - 0.045), smoothstep(0.035, 0.015, abs(v - 0.87) - 0.055)) * inner;
      body = mix(body, vec3(0.016, 0.017, 0.020), bars);
      if (sort > 0.62) body = mix(body, vec3(0.20, 0.22, 0.25), step(0.5, fract(u * 14.0 + 0.5 * floor(v * 9.0))) * step(0.35, fract(v * 9.0)) * inner * step(v, 0.55));
    }
    // white under the wings
    body = mix(body, vec3(0.42, 0.43, 0.45), below * 0.7);
  }
#endif
  vec4 a = texture(uNoise, vec2(u * 0.9 + dice * 5.0, v * 0.35 + dice));
  body *= 0.86 + 0.28 * a.w;
  vec2 uv = vPos.xy * uWrap;
  float key = shadowAt(vPos, n) * cloudShade(vPos), sun = dot(n, uSun);
  vec3 lamps = lampsAt(uv, 0.2);
  vec3 c = body * (daylight(n, 0.9, key, corner(texture(uPlace, uv).b)) + lamps * (0.5 + 0.5 * max(n.z, 0.0)));
  if (part == ${LIMB.wing} || part == ${LIMB.tail}) c += body * uSunLight * key * max(-sun, 0.0) * 0.35;
  float rim = pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 4.0);
  vec3 away = reflect(look, n);
  c += (skyColour(vec3(away.xy, max(away.z, 0.0))) * rim * 0.4 + uSunLight * key * pow(max(dot(away, uSun), 0.0), 18.0) * 0.3) * gloss;
  c *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(air(c, vPos), 1.0);
}
`;

/** The shadow of a small bird, near its feet or far away while it flies. */
const SPECK_VERTEX = /* glsl */ `
in vec2 aCorner;
in vec4 aSpot;
in vec4 aPose;
in vec4 aLife;            // as for the bird; the last one is used for its height over the ground here
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vPos;
out vec2 vOwn;
flat out vec3 vShape;     // how long it is, how wide, how soft
void main() {
  float high = max(aLife.w, 0.0), fly = aPose.z;
  vec2 s = uSunLight.x > 0.004 ? -uSun.xy / max(uSun.z, 0.14) : vec2(0.0);
  float far = length(s);
  // spread wings lie across the way it flies, a standing bird is drawn out by the sun
  vec2 along = fly > 0.5 ? vec2(cos(aSpot.w), -sin(aSpot.w)) : far > 0.01 ? s / far : vec2(0.0, 1.0);
  float soft_ = 0.012 + 0.03 * high;
  vShape = vec3(fly > 0.5 ? mix(0.22, 0.10, 0.5 + 0.5 * cos(aPose.w)) : 0.055 + 0.09 * min(far, 4.0), fly > 0.5 ? 0.05 : 0.042, soft_);
  vec2 middle = s * (high + 0.11) * (fly > 0.5 ? 1.0 : 0.0) + (fly > 0.5 ? vec2(0.0) : along * 0.09 * min(far, 4.0));
  vOwn = (aCorner * 2.0 - 1.0) * (vShape.xy + soft_ * 2.0);
  vec4 p = modelMatrix * vec4(aSpot.xyz - vec3(0.0, 0.0, high - 0.022) + vec3(middle + along * vOwn.x - vec2(along.y, -along.x) * vOwn.y, 0.0), 1.0);
  vPos = p.xyz;
  gl_Position = projectionMatrix * (viewMatrix * p);
}
`;
const SPECK_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec2 vOwn;
flat in vec3 vShape;
${LAID}
void main() {
  float d = (length(vOwn / vShape.xy) - 1.0) * vShape.y, dark = smoothstep(vShape.z, -vShape.z, d) * min(0.03 / vShape.z, 1.0);
  lay(vPos, 1.0 - dark, 1.0 - 0.35 * dark, vec3(0.0), vec3(0.0));
}
`;

interface Flight {
  from: V3;
  to: V3;
  /** seconds, and how many have gone */
  time: number;
  gone: number;
  /** radius of the loop on the way and where on it the way begins; how high */
  loop: number;
  start: number;
  way: number;
  high: number;
}
interface Bird {
  x: number;
  y: number;
  z: number;
  turn: number;
  pitch: number;
  bank: number;
  fly: number;
  beat: number;
  power: number;
  walked: number;
  down: number;
  dice: number;
  mood: 'look' | 'walk' | 'peck';
  left: number;
  to: [number, number];
  flight: Flight | null;
}
interface Flock {
  x: number;
  y: number;
  wide: number;
  myna: boolean;
  birds: Bird[];
  /** seconds until some of them take a turn over the roofs by themselves */
  restless: number;
  /** seconds in which nobody hears it once more */
  hush: number;
}

/** x, y in metres of the map, metres from the middle to the edge, how many: pigeons, or mynas if less than nothing */
export const FLOCK = 4;
/** Farther away nobody sees them, metres. */
const SEEN = 130;

export class Birds {
  /** They fly up when somebody comes as near as this, metres; before an eagle they flee earlier. */
  fear = 3;
  /** A flock takes wing at x, y, so many birds at once: before somebody, or for a round of its own. */
  onRise = (_x: number, _y: number, _many: number): void => {};
  private city: City;
  private flocks = new Map<string, Flock>();
  private swarms: [Swarm, Swarm];
  private specks: Swarm;
  private anchor = new Matrix4();
  private row = new Float32Array(12);
  private random: () => number;

  constructor(city: City, _shadows: Shadows, uniforms: Record<string, { value: unknown }>, random: () => number = Math.random) {
    [this.city, this.random] = [city, random];
    const swarm = (sort: Sort, defines: Record<string, string>) => {
      const material: RawShaderMaterial = Object.assign(city.material(SMALL_VERTEX, SMALL_FRAGMENT, uniforms, defines), { side: DoubleSide });
      return new Swarm(city.scene, material, 0.45, ['aSpot', 'aPose', 'aLife'], (into) => {
        const { g: from } = small(sort);
        for (const [name, a] of Object.entries(from.attributes)) into.setAttribute(name, a);
        into.setIndex(from.index);
      });
    };
    this.swarms = [swarm(PIGEON, {}), swarm(MYNA, { MYNA: '1' })];
    this.specks = new Swarm(city.scene, laid(city.material(SPECK_VERTEX, SPECK_FRAGMENT, uniforms)), 1.7, ['aSpot', 'aPose', 'aLife'], (into) => {
      into.setAttribute('aCorner', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      into.setIndex([0, 1, 2, 0, 2, 3]);
    });
  }

  /** The places where birds are, FLOCK numbers each; whoever was there before stays where they are. */
  flock(places: Float32Array): void {
    const next = new Map<string, Flock>();
    for (let k = 0; k + FLOCK <= places.length; k += FLOCK) {
      const [x, y, wide, many] = [places[k], places[k + 1], places[k + 2], Math.round(places[k + 3])];
      if (!many) continue;
      const key = `${x} ${y} ${many}`;
      const old = this.flocks.get(key);
      if (old) {
        next.set(key, old);
        continue;
      }
      const flock: Flock = { x, y, wide, myna: many < 0, birds: [], restless: 10 + 40 * this.random(), hush: 0 };
      // most of them sit together, a few stand apart
      const crumbs = this.spot(flock, 0.6);
      for (let i = 0; i < Math.abs(many); i++) {
        const [bx, by] = this.random() < 0.7 && many > 0 ? [mix(crumbs[0], this.spot(flock)[0], 0.4), mix(crumbs[1], this.spot(flock)[1], 0.4)] : this.spot(flock);
        flock.birds.push({ x: bx, y: by, z: this.city.height(bx, by), turn: this.random() * 6.28, pitch: 0, bank: 0, fly: 0, beat: this.random() * 6.28, power: 1, walked: 0, down: 0, dice: this.random(), mood: 'look', left: this.random() * 3, to: [bx, by], flight: null });
      }
      next.set(key, flock);
    }
    this.flocks = next;
  }

  private spot({ x, y, wide }: Flock, part = 1): [number, number] {
    const [a, r] = [this.random() * 6.2832, Math.sqrt(this.random()) * wide * part];
    return [x + Math.sin(a) * r, y + Math.cos(a) * r];
  }

  /** `seconds` since the last frame; `people` as for Folk: the birds make way for them. */
  update(camera: PerspectiveCamera, seconds: number, people?: Float32Array, n = 0): void {
    const [ex, ey, ez] = camera.position.toArray();
    const dt = Math.min(seconds, 0.1);
    const [ax, ay, az] = [Math.round(ex), Math.round(ey), Math.round(ez)];
    const { row } = this;
    for (const f of this.flocks.values()) {
      const away = Math.hypot(f.x - ex, f.y - ey);
      if (away > SEEN + f.wide) continue;
      const near: number[] = [];
      if (people) for (let k = 0; k < n * 8; k += 8) if (Math.hypot(people[k] - f.x, people[k + 1] - f.y) < f.wide + 2) near.push(k);
      f.restless -= dt;
      f.hush -= dt;
      const up = f.restless < 0;
      if (up) f.restless = 25 + 50 * this.random();
      const far = (b: Bird) => Math.hypot(b.x - ex, b.y - ey) + Math.max(Math.abs(ez - b.z) - 2, 0);
      const sits = f.birds.filter((b) => !b.flight);
      let rising = sits.filter((b) => far(b) < this.fear * (0.75 + 0.7 * b.dice));
      if (rising.length) {
        // one is frightened, and most of those around it do not ask why
        const first = rising;
        rising = sits.filter((b) => first.includes(b) || (first.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < 4) && this.random() < (f.myna ? 0.5 : 0.8)));
        for (const b of rising) this.start(b, f, ex, ey, false, first.includes(b) ? 0 : 0.08 + 0.4 * this.random());
      } else if (up && !f.myna && f.birds.length > 5) {
        rising = sits.filter(() => this.random() < 0.8);
        for (const b of rising) this.start(b, f, ex, ey, true);
      }
      if (rising.length && f.hush < 0) {
        f.hush = 3;
        const sum = (of: (b: Bird) => number) => rising.reduce((s, b) => s + of(b), 0) / rising.length;
        this.onRise(sum((b) => b.x), sum((b) => b.y), rising.length);
      }
      for (const b of f.birds) {
        if (b.flight) this.flies(b, b.flight, dt, f.myna);
        else this.walks(b, f, dt, ex, ey, far(b), people, near);
        row[0] = b.x - ax;
        row[1] = b.y - ay;
        row[2] = b.z - az;
        row[3] = b.turn;
        row[4] = b.pitch;
        row[5] = b.bank;
        row[6] = b.fly;
        row[7] = b.beat;
        row[8] = b.walked;
        row[9] = b.down;
        row[10] = b.dice;
        row[11] = b.power;
        this.swarms[Number(f.myna)].put(row);
        if (away < 60) {
          row[11] = b.flight ? b.z - this.city.height(b.x, b.y) : 0;
          this.specks.put(row);
        }
      }
    }
    this.anchor.makeTranslation(ax, ay, az);
    for (const s of [...this.swarms, this.specks]) s.show(this.anchor);
  }

  /** Up into the air, and down again somewhere else. */
  private start(b: Bird, f: Flock, ex: number, ey: number, round: boolean, late = 0): void {
    let to = this.spot(f);
    for (let k = 0; k < 5 && Math.hypot(to[0] - ex, to[1] - ey) < 8; k++) to = this.spot(f);
    const loop = round ? 7 + 6 * this.random() : 1 + Math.min(f.wide * 0.35, 5) * this.random();
    const far = Math.hypot(to[0] - b.x, to[1] - b.y);
    // away from whoever has frightened it
    const flee = round ? this.random() * 6.28 : Math.atan2(b.x - ex, b.y - ey) + (this.random() - 0.5) * 1.6;
    const way = this.random() < 0.5 ? 1 : -1;
    b.flight = { from: [b.x, b.y, b.z], to: [...to, this.city.height(...to)], time: (6.28 * loop + far) / (f.myna ? 7 : 8.5) + 1.1, gone: -(round ? this.random() * 0.8 : late + this.random() * 0.12), loop, start: flee - (way * Math.PI) / 2, way, high: round ? 7 + 6 * this.random() : 1.6 + loop * 0.7 };
    b.down = 0;
    b.walked = 0;
  }

  private flies(b: Bird, f: Flight, dt: number, myna: boolean): void {
    f.gone += dt;
    if (f.gone < 0) return;
    const t = Math.min(f.gone / f.time, 1);
    // quick off the ground, slow before it
    const e = t < 0.85 ? t * 1.06 : 0.901 + (1 - (1 - (t - 0.85) / 0.15) ** 2) * 0.099;
    const a = f.start + f.way * e * 6.2832;
    const x = mix(f.from[0], f.to[0], e) + f.loop * (Math.sin(a) - Math.sin(f.start));
    const y = mix(f.from[1], f.to[1], e) + f.loop * (Math.cos(a) - Math.cos(f.start));
    const z = mix(f.from[2], f.to[2], e) + f.high * soft(0, 0.32, t) * soft(1, 0.55, t);
    const [vx, vy, vz] = [x - b.x, y - b.y, z - b.z];
    const v = Math.hypot(vx, vy) / Math.max(dt, 1e-3);
    if (v > 0.3) {
      const want = Math.atan2(vx, vy);
      const by = Math.atan2(Math.sin(want - b.turn), Math.cos(want - b.turn)) * (1 - Math.exp(-dt * 12));
      b.turn += by;
      b.bank += (clamp((by / Math.max(dt, 1e-3)) * v * 0.09, -0.95, 0.95) - b.bank) * (1 - Math.exp(-dt * 5));
      const lands = soft(0.82, 0.97, t);
      b.pitch += (clamp(Math.atan2(vz / Math.max(dt, 1e-3), Math.max(v, 1.5)) * 0.7, -0.5, 0.9) * (1 - lands) + 0.75 * lands - b.pitch) * (1 - Math.exp(-dt * 9));
    }
    [b.x, b.y, b.z] = [x, y, z];
    b.fly = Math.min(soft(0, 0.18, f.gone), soft(0, 0.2, f.time - f.gone));
    // strokes, now and then a glide with lifted wings
    const glide = t > 0.3 && t < 0.86 && Math.sin(f.gone * 1.9 + b.dice * 20) > 0.45;
    b.power += ((glide ? 0.06 : t < 0.2 || t > 0.86 ? 1 : 0.78) - b.power) * (1 - Math.exp(-dt * 9));
    b.beat = (b.beat + dt * 6.2832 * (myna ? 9 : 6.6)) % 6.2832;
    if (t >= 1) Object.assign(b, { flight: null, fly: 0, pitch: 0, bank: 0, mood: 'look', left: 0.6 + this.random() * 2 });
  }

  private walks(b: Bird, f: Flock, dt: number, ex: number, ey: number, d: number, people: Float32Array | undefined, near: number[]): void {
    b.left -= dt;
    let [fx, fy, hurry] = [0, 0, d < this.fear * 2.1];
    if (hurry) [fx, fy] = [b.x - ex, b.y - ey];
    for (const k of near) {
      const [dx, dy] = [b.x - people![k], b.y - people![k + 1]];
      if (Math.hypot(dx, dy) < 1.3) [fx, fy, hurry] = [dx, dy, true];
    }
    if (hurry) {
      const l = Math.hypot(fx, fy) || 1;
      b.mood = 'walk';
      b.to = [b.x + (fx / l) * 1.5, b.y + (fy / l) * 1.5];
      b.left = 0.8;
    } else if (b.left < 0) {
      const dice = this.random();
      if (b.mood === 'walk' || dice < 0.4) [b.mood, b.left] = dice < 0.62 ? ['peck', 0.8 + 3 * this.random()] : ['look', 0.5 + 2.5 * this.random()];
      else {
        b.mood = 'walk';
        const [a, r] = [b.turn + (this.random() - 0.5) * 2.6, 0.25 + 1.1 * this.random()];
        b.to = [b.x + Math.sin(a) * r, b.y + Math.cos(a) * r];
        if (Math.hypot(b.to[0] - f.x, b.to[1] - f.y) > f.wide) b.to = [mix(b.x, f.x, 0.2), mix(b.y, f.y, 0.2)];
        b.left = 5;
      }
    }
    if (b.mood === 'walk') {
      const [dx, dy] = [b.to[0] - b.x, b.to[1] - b.y];
      const far = Math.hypot(dx, dy);
      const v = hurry ? 0.75 : 0.26 + 0.12 * b.dice;
      if (far < 0.03) b.left = 0;
      else {
        const go = Math.min(v * dt, far);
        b.x += (dx / far) * go;
        b.y += (dy / far) * go;
        b.walked += go / 0.062;
        const want = Math.atan2(dx, dy);
        b.turn += Math.atan2(Math.sin(want - b.turn), Math.cos(want - b.turn)) * (1 - Math.exp(-dt * 9));
      }
    }
    // nobody stands on somebody else's feet
    for (const o of f.birds) {
      const [dx, dy] = [b.x - o.x, b.y - o.y];
      const far = Math.abs(dx) < 0.24 && Math.abs(dy) < 0.24 && o !== b && !o.flight ? Math.hypot(dx, dy) : 1;
      if (far > 0.24) continue;
      b.x += (dx / (far || 1)) * dt * 0.4 + 1e-4;
      b.y += (dy / (far || 1)) * dt * 0.4;
    }
    // three pecks, a look around, three pecks
    const t = b.left * 1.7 + b.dice * 7;
    const want = b.mood === 'peck' && Math.sin(t * 1.3) > -0.55 ? 0.72 + 0.28 * Math.sin(t * 9) : 0;
    b.down += (want - b.down) * (1 - Math.exp(-dt * 16));
    b.z = this.city.height(b.x, b.y);
  }
}
