/**
 * Aport apples with a note in each: they hang a metre over the pavement and wait for somebody
 * to come by. What has been read is an apple core.
 */
import { BufferAttribute, DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type PerspectiveCamera, type RawShaderMaterial, Vector4 } from 'three';
import { CORE, shape, WHOLE } from '../city/apple.ts';
import type { City } from '../city/city.ts';
import type { Eggs, Note } from '../eggs.ts';
import { STREET } from './glsl.ts';
import { spot } from './walk.ts';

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

interface Lot {
  mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  buffer: InstancedInterleavedBuffer;
}

export interface Way {
  /** of what one stands on there: the ice of Medeu is not where the map has the ground */
  height: (x: number, y: number) => number;
  room: (x: number, y: number) => number;
  ready: (x: number, y: number) => boolean;
}

export class Apples {
  private eggs: Eggs;
  private placed = new Set<string>();
  private lots: Lot[];
  private anchor = new Vector4();
  private way: Way;

  constructor(city: City, uniforms: Record<string, { value: unknown }>, way: Way, eggs: Eggs, most = 40) {
    [this.way, this.eggs] = [way, eggs];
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
  }

  get notes(): Note[] {
    return this.eggs.written.notes;
  }

  /** The apples that are left, the nearest first. */
  left(x: number, y: number, reach = Infinity): { note: Note; d: number }[] {
    return this.notes
      .filter((n) => !this.eggs.found.has(n.id))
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

  update(camera: PerspectiveCamera): void {
    const p = camera.position;
    this.anchor.set(Math.round(p.x / 100) * 100, Math.round(p.y / 100) * 100, Math.round(p.z / 10) * 10, 0);
    const { way } = this;
    const count = [0, 0];
    for (const [i, n] of this.notes.entries()) {
      if (Math.hypot(n.x - p.x, n.y - p.y) > 700) continue;
      if (!this.placed.has(n.id) && way.ready(n.x, n.y)) {
        // not in a hedge, not in a wall
        Object.assign(n, spot(way.room, n.x, n.y, 0.9, 1.1, 30));
        this.placed.add(n.id);
      }
      const lot = this.eggs.found.has(n.id) ? 1 : 0;
      const { buffer } = this.lots[lot];
      if ((count[lot] + 1) * 4 > buffer.array.length) continue;
      (buffer.array as Float32Array).set([n.x - this.anchor.x, n.y - this.anchor.y, way.height(n.x, n.y) + HIGH - this.anchor.z, (i * 0.618) % 1], 4 * count[lot]++);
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
