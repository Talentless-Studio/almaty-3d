/**
 * Aport apples with a note in each: they hang a metre over the pavement and wait for somebody
 * to come by. What has been read is an apple core.
 */
import { BufferAttribute, DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type PerspectiveCamera, type RawShaderMaterial, Vector4 } from 'three';
import type { City } from '../city/city.ts';
import { STREET } from './glsl.ts';
import { spot } from './walk.ts';

export type Kind = 'story' | 'fact' | 'joke';
export interface Note {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  ru: [string, string];
  kk: [string, string];
  en: [string, string];
  page: string | null;
}

/** What a vertex belongs to. */
const [SKIN, WOOD, LEAF, FLESH] = [0, 1, 2, 3];
/** Metres: half a metre of apple, its middle over the ground. */
const HIGH = 1.2;
const VERTEX = /* glsl */ `
in vec3 aPlace;
in vec4 aFace;            // normal, what it is
in vec4 aSpot;            // x, y, z from the anchor; its own number 0..1
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uBlock;
out vec3 vPos;
out vec3 vNormal;
out vec3 vIn;
flat out float vWhat;
void main() {
  // far away it is larger than it should be, or nobody would find it
  float far = distance(uBlock.xyz + aSpot.xyz, uEye), size = clamp(far * 0.026, 1.0, 6.5);
  float a = uTime * 0.7 + aSpot.w * 6.2831853, s = sin(a), c = cos(a);
  mat2 turn = mat2(c, s, -s, c);
  vec3 p = vec3(turn * aPlace.xy, aPlace.z) * size;
  p.z += 0.05 * sin(uTime * 1.6 + aSpot.w * 40.0) + 0.25 * (size - 1.0);
  vPos = uBlock.xyz + aSpot.xyz + p;
  vNormal = vec3(turn * aFace.xy, aFace.z);
  vIn = aPlace;
  vWhat = aFace.w;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aSpot.xyz + p, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
in vec3 vIn;
flat in float vWhat;
out vec4 fragColour;
${STREET}
void main() {
  steps(vPos.xy);
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 look = normalize(vPos - uEye);
  float round_ = atan(vIn.y, vIn.x) / 6.2831853, high = (vIn.z + 0.22) / 0.44;
  vec4 broad = textureLod(uNoise, vec2(round_ * 2.0, high * 0.25), 0.0), fine = textureLod(uNoise, vec2(round_ * 9.0, high * 0.45 + 0.3), 0.0);
  vec3 body;
  float gloss = 0.0;
  if (vWhat < 0.5) {
    // aport: red over a yellow ground, in strokes from the stalk down
    vec3 ground = mix(vec3(0.60, 0.50, 0.10), vec3(0.42, 0.50, 0.10), smoothstep(0.55, 0.95, high));
    float wash = smoothstep(0.18, 0.52, broad.z + 0.30 * smoothstep(0.1, 0.55, high) - 0.55 * smoothstep(0.90, 1.0, high) * step(length(vIn.xy), 0.13));
    body = mix(ground, vec3(0.50, 0.022, 0.014), wash * (0.80 + 0.35 * fine.w));
    body = mix(body, vec3(0.24, 0.004, 0.008), smoothstep(0.56, 0.74, fine.z) * wash * 0.8);
    body = mix(body, vec3(0.70, 0.55, 0.30), smoothstep(0.80, 0.84, textureLod(uNoise, vec2(round_ * 14.0, high * 4.0), 0.0).w) * 0.5);
    gloss = 1.0;
  } else if (vWhat < 1.5) body = vec3(0.10, 0.055, 0.028);
  else if (vWhat < 2.5) body = mix(vec3(0.10, 0.22, 0.035), vec3(0.20, 0.33, 0.07), smoothstep(0.012, 0.0, abs(vIn.y - 0.0)));
  else body = mix(vec3(0.80, 0.70, 0.42), vec3(0.62, 0.42, 0.20), smoothstep(0.45, 0.75, fine.w));
  float key = shadowAt(vPos, n) * cloudShade(vPos);
  vec3 lamps = lampsAt(vPos.xy * uWrap, 1.0);
  vec3 colour = body * (daylight(n, 0.8, key, 0.95) + lamps);
  if (gloss > 0.0) {
    vec3 up = reflect(look, n), half_ = normalize(uSun - look);
    colour += skyColour(vec3(up.xy, abs(up.z) + 0.02)) * (0.035 + 0.5 * pow(1.0 - max(dot(-look, n), 0.0), 5.0)) * smoothstep(-0.35, 0.35, up.z);
    colour += uSunLight * key * pow(max(dot(n, half_), 0.0), 120.0) * 0.55;
  }
  // it has a little light of its own, so that nobody walks past at night
  colour += body * (0.10 + 0.75 * uNight) * (vWhat < 0.5 ? 1.0 : 0.35);
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

type Point = [r: number, z: number];
const WHOLE: Point[] = [[0, 0.05], [0.055, 0.024], [0.105, 0.0], [0.165, 0.026], [0.218, 0.105], [0.247, 0.205], [0.251, 0.285], [0.236, 0.36], [0.193, 0.42], [0.133, 0.442], [0.072, 0.418], [0.024, 0.372], [0, 0.358]];
const CORE: Point[] = [[0, 0.05], [0.055, 0.024], [0.105, 0.0], [0.165, 0.026], [0.192, 0.066], [0.14, 0.098], [0.082, 0.15], [0.062, 0.215], [0.078, 0.285], [0.14, 0.345], [0.2, 0.385], [0.193, 0.42], [0.133, 0.442], [0.072, 0.418], [0.024, 0.372], [0, 0.358]];

/** A smooth line through the points, `n` pieces between two of them. */
function smooth(points: Point[], n: number): Point[] {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)];
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as Point);
    }
  }
  return [...out, points.at(-1)!].map(([r, z]) => [Math.max(r, 0), z]);
}

function shape(profile: Point[], eaten: boolean): { place: Float32Array; face: Float32Array; index: number[] } {
  const line = smooth(profile, 3);
  const [place, face, index]: [number[], number[], number[]] = [[], [], []];
  const ROUND = 28;
  line.forEach(([r, z], i) => {
    const [a, b] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]];
    // the line runs upwards on the outside: its right-hand side looks out
    let [nr, nz] = [b[1] - a[1], a[0] - b[0]];
    const long = Math.hypot(nr, nz) || 1;
    [nr, nz] = [nr / long, nz / long];
    const flesh = eaten && z > 0.075 && z < 0.372 && r < 0.185;
    for (let k = 0; k <= ROUND; k++) {
      const t = (k / ROUND) * 2 * Math.PI;
      // teeth
      const own = flesh ? r * (1 + 0.16 * Math.sin(t * 5 + z * 30) + 0.08 * Math.sin(t * 11)) : r;
      place.push(Math.cos(t) * own, Math.sin(t) * own, z - 0.22);
      face.push(Math.cos(t) * nr, Math.sin(t) * nr, nz, flesh ? FLESH : SKIN);
    }
  });
  const row = ROUND + 1;
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < ROUND; k++) {
    const a = i * row + k;
    index.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
  }
  // the stalk leans to one side
  let first = place.length / 3;
  const stalk: [number, number, number][] = [[0, 0, 0.12], [0.004, 0, 0.2], [0.018, 0, 0.27], [0.04, 0, 0.325]];
  stalk.forEach(([x, y, z], i) => {
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * 2 * Math.PI;
      const r = i === 3 ? 0.013 : 0.0085;
      place.push(x + Math.cos(t) * r, y + Math.sin(t) * r, z);
      face.push(Math.cos(t), Math.sin(t), 0, WOOD);
    }
  });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
    const [a, b] = [first + i * 6 + k, first + i * 6 + ((k + 1) % 6)];
    index.push(a, b, b + 6, a, b + 6, a + 6);
  }
  if (!eaten) {
    first = place.length / 3;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const wide = 0.052 * Math.sin(Math.PI * Math.min(t * 0.96 + 0.02, 1)) ** 0.8;
      for (const side of [-1, 0, 1]) {
        place.push(-0.21 * t + 0.01, side * wide, 0.235 + 0.075 * Math.sin(t * 2.4) + (side ? 0.012 : 0));
        face.push(0.1, side * -0.25, 0.96, LEAF);
      }
    }
    for (let i = 0; i < 6; i++) for (const k of [0, 1]) {
      const a = first + i * 3 + k;
      index.push(a, a + 1, a + 4, a, a + 4, a + 3);
    }
  }
  return { place: Float32Array.from(place), face: Float32Array.from(face), index };
}

interface Lot {
  mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  buffer: InstancedInterleavedBuffer;
}

export interface Way {
  room: (x: number, y: number) => number;
  ready: (x: number, y: number) => boolean;
}

const KEY = 'apples';

export class Apples {
  notes: Note[] = [];
  readonly eaten = new Set<string>();
  private placed = new Set<string>();
  private lots: Lot[];
  private anchor = new Vector4();
  private city: City;
  private way: Way;

  constructor(city: City, uniforms: Record<string, { value: unknown }>, way: Way, most = 40) {
    [this.city, this.way] = [city, way];
    const material = Object.assign(city.material(VERTEX, FRAGMENT, { ...uniforms, uBlock: { value: this.anchor } }), { side: DoubleSide });
    this.lots = [WHOLE, CORE].map((profile, n) => {
      const { place, face, index } = shape(profile, n === 1);
      const g = new InstancedBufferGeometry();
      g.setAttribute('aPlace', new BufferAttribute(place, 3));
      g.setAttribute('aFace', new BufferAttribute(face, 4));
      g.setIndex(index);
      const buffer = new InstancedInterleavedBuffer(new Float32Array(4 * most), 4);
      g.setAttribute('aSpot', new InterleavedBufferAttribute(buffer, 4, 0));
      g.instanceCount = 0;
      const mesh = new Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 0.42;
      city.scene.add(mesh);
      return { mesh, buffer };
    });
    try {
      for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]) this.eaten.add(id);
    } catch {} // storage is closed in some in-app browsers
  }

  /** The apples that are left, the nearest first. */
  left(x: number, y: number, reach = Infinity): { note: Note; d: number }[] {
    return this.notes
      .filter((n) => !this.eaten.has(n.id))
      .map((note) => ({ note, d: Math.hypot(note.x - x, note.y - y) }))
      .filter((n) => n.d < reach)
      .sort((a, b) => a.d - b.d);
  }

  /** The apple that somebody has reached, eaten or not. */
  at(x: number, y: number, reach: number): Note | null {
    let best: Note | null = null;
    let least = reach;
    for (const n of this.notes) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < least) [least, best] = [d, n];
    }
    return best;
  }

  /** True when it was still whole. */
  eat(note: Note): boolean {
    if (this.eaten.has(note.id)) return false;
    this.eaten.add(note.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.eaten]));
    } catch {}
    return true;
  }

  update(camera: PerspectiveCamera): void {
    const p = camera.position;
    this.anchor.set(Math.round(p.x / 100) * 100, Math.round(p.y / 100) * 100, Math.round(p.z / 10) * 10, 0);
    const { city, way } = this;
    const count = [0, 0];
    for (const [i, n] of this.notes.entries()) {
      if (Math.hypot(n.x - p.x, n.y - p.y) > 700) continue;
      if (!this.placed.has(n.id) && way.ready(n.x, n.y)) {
        // not in a hedge, not in a wall
        Object.assign(n, spot(way.room, n.x, n.y, 0.9, 1.1, 30));
        this.placed.add(n.id);
      }
      const lot = this.eaten.has(n.id) ? 1 : 0;
      const { buffer } = this.lots[lot];
      if ((count[lot] + 1) * 4 > buffer.array.length) continue;
      (buffer.array as Float32Array).set([n.x - this.anchor.x, n.y - this.anchor.y, city.height(n.x, n.y) + HIGH - this.anchor.z, (i * 0.618) % 1], 4 * count[lot]++);
    }
    this.lots.forEach(({ mesh, buffer }, n) => {
      mesh.geometry.instanceCount = count[n];
      mesh.visible = count[n] > 0;
      mesh.matrix.makeTranslation(this.anchor.x, this.anchor.y, this.anchor.z);
      mesh.matrixWorld.copy(mesh.matrix);
      buffer.needsUpdate = true;
    });
  }

  hide(): void {
    for (const { mesh } of this.lots) mesh.visible = false;
  }
}
