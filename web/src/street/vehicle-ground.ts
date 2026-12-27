/**
 * What a vehicle does to the road: the dark beneath it, and while it drives the shadow it throws
 * and the light of its lamps. The shadow of a parked one is in the pictures of shadows.ts.
 */
import { AddEquation, BufferAttribute, CustomBlending, DstColorFactor, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, type RawShaderMaterial, ZeroFactor } from 'three';
import type { City } from '../city/city.ts';
import { THING } from './block.ts';
import { STREET } from './glsl.ts';
import { modelOf, VEHICLES } from './vehicles.ts';

/** x, y, z in metres of the map, turned clockwise from north, how the road rises along the way and to the right, index in VEHICLES, 0 = parked, 1 = lights on, 2 = braking */
export const UNDER = 8;

/** Up to how many metres parked cars get their dark from here; farther away it is a part of the model. */
const NEAR = 52;

/** Turns `to` to where the light of the street lamps comes from: there it gets brighter. They hang nine metres up. Reads `uv`, the place in the maps of the window. */
export const LAMPWARD = /* glsl */ `if (uNight > 0.01) {
      float step_ = 2.0 * uWrap;
      vec4 lit_ = vec4(dot(lampsAt(uv + vec2(step_, 0.0), 0.0), vec3(1.0)), dot(lampsAt(uv - vec2(step_, 0.0), 0.0), vec3(1.0)), dot(lampsAt(uv + vec2(0.0, step_), 0.0), vec3(1.0)), dot(lampsAt(uv - vec2(0.0, step_), 0.0), vec3(1.0)));
      vec2 rise_ = vec2(lit_.x - lit_.y, lit_.z - lit_.w) / max(lit_.x + lit_.y + lit_.z + lit_.w, 1e-4);
      to = normalize(vec3(rise_ * min(27.0, 12.0 / max(length(rise_), 1e-3)), 8.0));
    }`;

/**
 * The picture is multiplied by how much brighter or darker the ground becomes: so it keeps its
 * colour, and what lies in a shadow already gets no second one.
 */
export const LAID = /* glsl */ `
out vec4 fragColour;
${STREET}
/** What is left of the sun and of the sky, the light that comes on top, and what is mirrored in the wet. */
void lay(vec3 p, float sun, float open, vec3 light, vec3 mirror) {
  const vec3 up = vec3(0.0, 0.0, 1.0);
  float key = shadowAt(p, up) * cloudShade(p);
  vec3 lamps = lampsAt(p.xy * uWrap, 0.0);
  vec3 was = daylight(up, 0.9, key, 1.0) + lamps, now = daylight(up, 0.9, key * sun, open) + lamps * open + light;
  // the haze before it stays as it is; 0.12 is about what a road gives back
  vec3 haze = air(vec3(0.0), p), clear = max(air(vec3(1.0), p) - haze, 0.0);
  fragColour = vec4((haze + clear * (0.12 * now + mirror)) / max(haze + clear * 0.12 * was, 1e-6), 1.0);
}
/** Metres from the shadow of a box whose lower and upper side are thrown a and b metres away. */
float thrown(vec2 p, vec2 h, vec2 a, vec2 b) {
  vec2 v = 0.5 * (b - a), q = p - 0.5 * (a + b), e = abs(q) - h - abs(v);
  float l = max(length(v), 1e-4);
  return max(max(e.x, e.y), (abs(q.x * v.y - q.y * v.x) - h.x * abs(v.y) - h.y * abs(v.x)) / l);
}
`;
export const laid = (m: RawShaderMaterial): RawShaderMaterial =>
  Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });

const ROWS = 5;
const VERTEX = /* glsl */ `
in vec2 aCorner;          // 0..1 to the right, 0..1 along
in vec4 aSpot;            // x, y from the anchor, sine and cosine of the turn
in vec4 aBox;             // left, rear, right, front edge of what it touches, metres
in vec4 aRise;            // height of the road at four places along it
in vec4 aWhat;            // at the fifth, how it rises to the right, model, state
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vPos;
out vec2 vOwn;            // metres to the right of its middle and before it
flat out vec4 vTurn;      // sine and cosine; how far a shadow falls for every metre of height
flat out vec2 vWhat;
void main() {
  vOwn = mix(aBox.xy, aBox.zw, aCorner);
  int row = int(aCorner.y * ${ROWS - 1}.0 + 0.5);
  float z = row < 4 ? aRise[row] : aWhat.x;
  vec3 p = vec3(aSpot.x + aSpot.w * vOwn.x + aSpot.z * vOwn.y, aSpot.y - aSpot.z * vOwn.x + aSpot.w * vOwn.y, z + aWhat.y * vOwn.x + 0.02);
  vec4 at = modelMatrix * vec4(p, 1.0);
  vPos = at.xyz;
  vec2 s = -uSun.xy / max(uSun.z, 0.10);
  vTurn = vec4(aSpot.zw, aSpot.w * s.x - aSpot.z * s.y, aSpot.z * s.x + aSpot.w * s.y);
  vWhat = aWhat.zw;
  gl_Position = projectionMatrix * (viewMatrix * at);
}
`;

const vec4 = (...v: number[]) => `vec4(${v.map((n) => n.toFixed(3)).join(', ')})`;
const FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec2 vOwn;
flat in vec4 vTurn;
flat in vec2 vWhat;
${LAID}
const vec4 BODY[${VEHICLES.length}] = vec4[${VEHICLES.length}](${VEHICLES.map((v) => vec4(v.wide / 2, v.length / 2, v.shade[0], v.tall)).join(', ')});
const vec4 CABIN[${VEHICLES.length}] = vec4[${VEHICLES.length}](${VEHICLES.map((v) => vec4((v.shade[1] + v.shade[2]) / 2, (v.shade[2] - v.shade[1]) / 2, v.shade[3], v.lamps)).join(', ')});
/** Metres from the shadow of a stick between two points: x, y, height. */
float stick(vec2 p, vec2 s, vec3 a, vec3 b, float r) {
  vec2 u = a.xy + s * a.z, v = b.xy + s * b.z - u;
  return length(p - u - v * clamp(dot(p - u, v) / max(dot(v, v), 1e-5), 0.0, 1.0)) - r;
}
/** Somebody on two wheels. c = middle of the hips, how much farther ahead the neck is; b.z = how high its wheels are. */
float rider(vec2 p, vec2 s, vec4 b, vec4 c) {
  bool rides = b.z > 0.5; // a bicycle, not a scooter
  float hips = c.x - c.y, neck = c.x + c.y, seat = b.w - 0.82;
  // two hoops: where on them the ray through this place would pass
  float z = p.x / (abs(s.x) < 0.05 ? 0.05 : s.x), r = 0.5 * b.z, hoop = length(vec2(abs(p.y - s.y * z) - b.y + r + 0.01, z - r));
  float d = max(rides ? abs(hoop - r + 0.02) * clamp(abs(s.x), 0.1, 1.0) - 0.02 : 9.0, 0.03 - abs(s.x));
  d = min(d, stick(p, s, vec3(0.0, 0.1 - b.y, 0.02), vec3(0.0, b.y - 0.1, 0.02), 0.03));
  d = min(d, stick(p, s, vec3(0.0, b.y - 0.17, 0.2), vec3(0.0, b.y - 0.28, b.w - 0.75), 0.022));
  d = min(d, rides ? min(stick(p, s, vec3(0.0, -0.06, 0.29), vec3(0.0, 0.37, 0.8), 0.03), stick(p, s, vec3(0.0, -0.06, 0.29), vec3(0.0, hips, seat), 0.025)) : 9.0);
  for (float k = -1.0; k < 2.0; k += 2.0) {
    d = min(d, stick(p, s, vec3(k * 0.09, hips, seat), vec3(k * 0.08, hips + 0.05 + (rides ? 0.0 : 0.13 * k), rides ? 0.34 - 0.16 * k : 0.2), 0.055));
    d = min(d, stick(p, s, vec3(k * 0.22, neck - 0.02, b.w - 0.36), vec3(k * 0.24, b.y - 0.35, b.w - 0.72), 0.042));
  }
  d = min(d, thrown(p - vec2(0.0, c.x), vec2(c.z, 0.11), s * seat, s * (b.w - 0.32)) - 0.02);
  d = min(d, thrown(p - vec2(0.0, neck + 0.03), vec2(0.04, 0.05), s * (b.w - 0.32), s * (b.w - 0.04)) - 0.045);
  return rides ? min(d, thrown(p - vec2(0.0, hips - 0.18), vec2(0.20, 0.18), s * 1.02, s * 1.5) - 0.02) : d;
}
/** The streak of a lamp on a wet road: how far beside it and how far above it the mirrored eye looks. */
float streak(vec2 p, vec2 lamp, vec3 look) {
  vec2 to = lamp - p, flat_ = look.xy / max(length(look.xy), 1e-3);
  float ahead = dot(to, flat_), beside = to.x * flat_.y - to.y * flat_.x;
  float wide = 0.06 + 0.009 * max(ahead, 0.0), high = 0.66 / max(ahead, 0.3) + look.z / max(length(look.xy), 1e-3);
  return step(0.0, ahead) * exp(-beside * beside / (wide * wide) - high * high * 26.0);
}
void main() {
  int model = int(vWhat.x + 0.5);
  vec4 b = BODY[model], c = CABIN[model];
  vec2 p = vOwn, s = vTurn.zw;
  float soft = max(max(fwidth(p.x), fwidth(p.y)), 0.05);
  bool two = b.x < 0.35;
  if (two) soft = max(max(fwidth(p.x), fwidth(p.y)), 0.022);
  float d = two ? rider(p, s, b, c) : min(thrown(p, b.xy - 0.06, vec2(0.0), s * b.z), thrown(p - vec2(0.0, c.x), c.zy, s * b.z, s * b.w) + 0.02);
  // less than nothing = parked: the sun has been asked already
  float sun = vWhat.y < -0.5 ? 1.0 : smoothstep(-soft, soft, d), open;
  if (two) {
    vec2 e = abs(p) - vec2(0.03, b.y - 0.1);
    open = 1.0 - 0.30 * exp(-7.0 * length(max(e, 0.0)));
  } else {
    // next to it a wall hides half of the sky; beneath it what is left comes through a gap as high as a hand
    vec2 e = abs(p) - b.xy + 0.3;
    float x = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.3;
    open = 0.5 + 0.5 * x / sqrt(x * x + (x > 0.0 ? 0.5 * b.w * b.w : 0.045));
    open = mix(open, 1.0, smoothstep(0.45, 1.05, x));
    if (vWhat.y < -0.5) open = mix(open, 1.0, smoothstep(${NEAR - 8}.0, ${NEAR}.0, distance(vPos, uEye)));
  }
  vec3 light = vec3(0.0), mirror = vec3(0.0);
  if (vWhat.y > 0.5 && uNight > 0.01) {
    float brake = step(1.5, vWhat.y), ahead = p.y - b.y, behind = -b.y - p.y;
    vec3 glare = mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.83, 0.56), step(c.w, 0.0)), red = vec3(1.0, 0.045, 0.03);
    vec3 way = vPos - uEye, look = way / max(length(way), 1e-3);
    look.xy = vec2(vTurn.y * look.x - vTurn.x * look.y, vTurn.x * look.x + vTurn.y * look.y);
    float eye = p.y - look.y * length(way); // how far before its middle we stand
    // grass and earth drink the rain, only what is paved shines
    vec2 paved = textureLod(uPlace, vPos.xy * uWrap, 0.0).xy;
    float broken = uAir.w * (0.45 + 1.1 * texture(uNoise, vPos.xy / 1.7).w) * smoothstep(0.49, 0.51, max(paved.x, paved.y));
    for (float side = -1.0; side < 2.0; side += 2.0) {
      vec2 lamp = vec2(side * abs(c.w), b.y);
      float x = p.x - lamp.x;
      if (ahead > 0.0) {
        // dipped: bright some metres ahead, nothing beyond the edge of the beam
        float fan = (x - 0.05 * ahead) / (0.45 + 0.30 * ahead);
        light += glare * exp(-fan * fan * 1.6) * smoothstep(0.1, 3.2, ahead) * exp(-ahead / 8.0) * smoothstep(25.0, 13.0, ahead) * mix(0.85, 0.30, uAir.w);
        mirror += glare * streak(p, lamp, look) * broken * smoothstep(b.y, b.y + 6.0, eye) * 0.42;
      }
      if (behind > 0.0) {
        light += red * exp(-x * x / (0.35 + behind)) * exp(-behind / 1.3) * smoothstep(-0.1, 0.5, behind) * mix(0.035, 0.17, brake) * (1.0 - 0.6 * uAir.w);
        mirror += red * streak(p, -lamp, look) * broken * smoothstep(-b.y, -b.y - 6.0, eye) * mix(0.07, 0.24, brake);
      }
    }
    // a bicycle has one small lamp
    light *= uNight * uDim * (two ? 0.13 : 1.0);
    mirror *= uNight * uDim * (two ? 0.22 : 1.0);
  }
  lay(vPos, sun, open, light, mirror);
}
`;

/** One mesh for all vehicles: the parked ones nearby first, then those that move. */
export class Underneath {
  private city: City;
  private mesh: Mesh;
  private geometry = new InstancedBufferGeometry();
  private buffer!: InstancedInterleavedBuffer;
  private parked = new Map<string, Float32Array>();
  /** how many of the rows belong to parked ones, and from where they were chosen */
  private still = 0;
  private seen = [1e9, 0];
  private stale = false;
  private anchor: readonly number[] = [0, 0, 0];

  constructor(city: City, uniforms: Record<string, { value: unknown }>) {
    this.city = city;
    const corners: number[] = [];
    const index: number[] = [];
    for (let j = 0; j < ROWS; j++) {
      corners.push(0, j / (ROWS - 1), 1, j / (ROWS - 1));
      if (j) index.push(2 * j - 2, 2 * j - 1, 2 * j + 1, 2 * j - 2, 2 * j + 1, 2 * j);
    }
    this.geometry.setAttribute('aCorner', new BufferAttribute(Float32Array.from(corners), 2));
    this.geometry.setIndex(index);
    this.room(32);
    this.mesh = new Mesh(this.geometry, laid(city.material(VERTEX, FRAGMENT, uniforms)));
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1.6;
    this.mesh.visible = false;
    city.scene.add(this.mesh);
  }

  private room(n: number): void {
    // the buffer on the card cannot grow
    const old = this.buffer?.array;
    this.geometry.dispose();
    this.buffer = new InstancedInterleavedBuffer(new Float32Array(n * 16), 16);
    this.buffer.setUsage(DynamicDrawUsage);
    if (old) this.buffer.array.set(old);
    ['aSpot', 'aBox', 'aRise', 'aWhat'].forEach((name, i) => this.geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, 4 * i)));
  }

  /** The parked cars of a block, THING numbers each. */
  add(key: string, cars: Float32Array = new Float32Array(0)): void {
    if (cars.length) this.parked.set(key, cars);
    this.stale = true;
  }

  remove(key: string): void {
    this.parked.delete(key);
    this.stale = true;
  }

  /** The parked ones around the eye. */
  private choose(x: number, y: number, z: number): void {
    this.seen = [x, y];
    this.stale = false;
    this.anchor = [Math.round(x), Math.round(y), Math.round(z)];
    this.still = 0;
    for (const cars of this.parked.values()) {
      for (let k = 0; k < cars.length; k += THING) {
        if (Math.hypot(cars[k] - x, cars[k + 1] - y) > NEAR + 3) continue;
        const v = VEHICLES[modelOf(cars[k + 6])];
        const [hw, hl] = [v.wide / 2 + 1.05, v.length / 2 + 1.05];
        const [s, c] = [Math.sin(cars[k + 3]), Math.cos(cars[k + 3])];
        const right = (this.city.height(cars[k] + c, cars[k + 1] - s) - this.city.height(cars[k] - c, cars[k + 1] + s)) / 2;
        this.put(this.still++, cars[k], cars[k + 1], cars[k + 2], s, c, right, v.model, -1, -hw, -hl, hw, hl);
      }
    }
  }

  /** One row: where it is, and how far from its middle the ground changes. */
  private put(row: number, x: number, y: number, z: number, sin: number, cos: number, right: number, model: number, state: number, x0: number, y0: number, x1: number, y1: number): void {
    if (this.buffer.array.length < (row + 1) * 16) this.room(Math.ceil((row + 1) * 1.5));
    const { city, anchor } = this;
    const to = this.buffer.array;
    const o = row * 16;
    to[o] = x - anchor[0];
    to[o + 1] = y - anchor[1];
    to[o + 2] = sin;
    to[o + 3] = cos;
    to[o + 4] = x0;
    to[o + 5] = y0;
    to[o + 6] = x1;
    to[o + 7] = y1;
    // the road bends up and down on its way; a vehicle on a bridge stays above the ground
    const above = z - city.height(x, y) - anchor[2];
    for (let j = 0; j < ROWS; j++) {
      const at = y0 + ((y1 - y0) * j) / (ROWS - 1);
      to[o + 8 + j] = city.height(x + sin * at, y + cos * at) + above;
    }
    to[o + 13] = right;
    to[o + 14] = model;
    to[o + 15] = state;
  }

  /** Every frame: the vehicles that move, `n` times UNDER numbers. */
  draw(list: Float32Array, n: number): void {
    const { uEye, uSun, uSunLight, uNight, uAir } = this.city.uniforms;
    const eye = uEye.value;
    const fresh = this.stale || Math.hypot(eye.x - this.seen[0], eye.y - this.seen[1]) > 3;
    if (fresh) this.choose(eye.x, eye.y, eye.z);
    const all = this.still + n;
    this.mesh.visible = all > 0;
    if (!all) return;
    const [sun, dark, wet] = [uSun.value, uNight.value > 0.01, uAir.value.w > 0.05];
    const sunny = sun.z > 0.02 && uSunLight.value.x > 0.005;
    const fall = 1 / Math.max(sun.z, 0.1);
    for (let i = 0, k = 0; i < n; i++, k += UNDER) {
      const v = VEHICLES[list[k + 6]] ?? VEHICLES[0];
      const [sin, cos] = [Math.sin(list[k + 3]), Math.cos(list[k + 3])];
      const [hw, hl] = [v.wide / 2, v.length / 2];
      let [x0, y0, x1, y1] = [-hw - 1.3, -hl - 1.3, hw + 1.3, hl + 1.3];
      if (sunny) {
        const [ex, ey] = [-sun.x * fall * v.tall, -sun.y * fall * v.tall];
        const [sx, sy] = [cos * ex - sin * ey, sin * ex + cos * ey];
        [x0, y0, x1, y1] = [Math.min(x0, sx - hw), Math.min(y0, sy - hl), Math.max(x1, sx + hw), Math.max(y1, sy + hl)];
      }
      if (dark && list[k + 7] > 0.5) [x0, y0, x1, y1] = [Math.min(x0, -6), Math.min(y0, wet ? -hl - 14 : -hl - 5), Math.max(x1, 7), Math.max(y1, hl + 25)];
      this.put(this.still + i, list[k], list[k + 1], list[k + 2], sin, cos, list[k + 5], v.model, list[k + 7], x0, y0, x1, y1);
    }
    if (n || fresh) {
      const from = fresh ? 0 : this.still;
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(from * 16, (all - from) * 16);
      this.buffer.needsUpdate = true;
    }
    this.geometry.instanceCount = all;
    this.mesh.matrix.makeTranslation(this.anchor[0], this.anchor[1], this.anchor[2]);
    this.mesh.matrixWorld.copy(this.mesh.matrix);
  }
}
