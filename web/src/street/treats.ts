/**
 * What comes down from the sky when somebody has earned it: baursaks, and fireworks over the city.
 * Of a spark nothing is remembered: the graphics card works out from its number where it is.
 */
import {
  AddEquation, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, type PerspectiveCamera, type RawShaderMaterial, Vector3, Vector4,
} from 'three';
import type { City } from '../city/city.ts';
import { STREET } from './glsl.ts';
import { LAID, laid } from './vehicle-ground.ts';

// ------------------------------------------------------------ baursaks

/** How far around somebody they come down, and up to where they are round without corners, metres. */
const [AROUND, CLOSE] = [15, 7];
/** Seconds of the jumps after the first touch, each lower than the one before. */
const JUMPS = [0.62, 0.36, 0.2];
/** Seconds that one lives, about. */
const LIFE = 8.4;
/** Where it touches the ground first and seconds it has lived; from there to its rest and its number; from how high, how fast, seconds until it is gone, half of its size; how the ground rises to the east and to the north */
const DOUGH = 16;

const FALLS = /* glsl */ `
in vec4 aLands;           // where it touches the ground first, from the anchor; seconds it has lived
in vec4 aRests;           // how far from there it comes to rest; its number, 0..1
in vec4 aHow;             // from how high it falls, metres a second, seconds until it is gone, half of its size
in vec4 aLies;            // how the ground rises to the east and to the north
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 uAnchor;
/** Height over the ground, and the share of the way from the first touch to its rest. */
vec2 fallen() {
  float t = aLands.w - aHow.x / aHow.y, far = 0.0;
  if (t < 0.0) return vec2(-t * aHow.y, 0.0);
${JUMPS.map((s, i) => `  if (t < ${s}) return vec2(4.9 * t * (${s} - t), far + ${[0.55, 0.25, 0.1][i]} * t / ${s});\n  t -= ${s};\n  far += ${[0.55, 0.25, 0.1][i]};`).join('\n')}
  t = min(t / 0.7, 1.0);
  return vec2(0.0, 0.90 + 0.10 * t * (2.0 - t));
}
/** It grows out of nothing up there, and dwindles when its time has come. */
float sized() { return aHow.w * smoothstep(0.0, 0.35, aLands.w) * smoothstep(0.0, 0.9, aHow.z - aLands.w); }
mat3 about(vec3 a, float w) {
  float s = sin(w), c = cos(w);
  vec3 k = a * (1.0 - c);
  return mat3(k * a.x + vec3(c, a.z * s, -a.y * s), k * a.y + vec3(-a.z * s, c, a.x * s), k * a.z + vec3(a.y * s, -a.x * s, c));
}
/** Flatter one way than the others, no two alike. */
vec3 axes() { return vec3(1.0, 0.90 + 0.10 * fract(aRests.w * 71.0), 0.80 + 0.12 * fract(aRests.w * 37.0)); }
/** It tumbles while it falls and rolls where it goes. */
mat3 turned(float gone) {
  vec3 dice = fract(aRests.w * vec3(91.7, 57.3, 133.1)) - 0.5;
  float far = length(aRests.xy);
  vec2 go = aRests.xy / max(far, 1e-3);
  return about(vec3(-go.y, go.x, 0.0), gone * far / max(aHow.w, 0.01) * 0.8) * about(dice / max(length(dice), 1e-2), min(aLands.w, aHow.x / aHow.y) * (2.6 + 3.0 * abs(dice.x)) + dice.y * 6.0);
}
/** How high its middle is when it lies on the ground, in halves of its size. */
float lying(mat3 turn) { return length(vec3(turn[0].z, turn[1].z, turn[2].z) * axes()) * 0.96; }
`;

const DOUGH_VERTEX = /* glsl */ `
in vec3 aPlace;           // on a ball of one metre
${FALLS}
out vec3 vPos;
out vec3 vNormal;         // this and the next one turn with it
out vec3 vOwn;
flat out mat3 vTurn;
flat out vec2 vWhich;     // its number, how high over the ground
void main() {
  vec2 way = fallen();
  vTurn = turned(way.y);
  float size = sized();
  // three soft waves make it uneven, their slopes bend the normal
  vec3 d = aPlace, k1 = vec3(2.3, -1.7, 1.1), k2 = vec3(-2.9, 2.1, 3.7), k3 = vec3(4.9, 5.3, -4.1), a = vec3(0.070, 0.042, 0.020);
  vec3 at = vec3(dot(d, k1), dot(d, k2), dot(d, k3)) + aRests.w * vec3(37.0, 71.0, 113.0), c = a * cos(at);
  float r = 1.0 + dot(sin(at), a);
  vec3 slope = c.x * k1 + c.y * k2 + c.z * k3;
  vNormal = (d * r - slope + d * dot(d, slope)) / axes();
  vOwn = d;
  float up = way.x + lying(vTurn) * size;
  vec3 p = aLands.xyz + aRests.xyz * way.y + vTurn * (d * r * axes()) * size;
  p.z += up;
  vWhich = vec2(aRests.w, up);
  vPos = uAnchor + p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
const DOUGH_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
in vec3 vOwn;
flat in mat3 vTurn;
flat in vec2 vWhich;
out vec4 fragColour;
${STREET}
void main() {
  vec3 way = vPos - uEye, d = vOwn / max(length(vOwn), 1e-4);
  float far = length(way), dice = vWhich.x;
  vec3 look = way / max(far, 1e-3);
  // the noise lies on an octahedron, so that it is stretched nowhere, twisted so that its halves are no mirror
  vec2 q = d.xy / (abs(d.x) + abs(d.y) + abs(d.z));
  q = (q + 0.5 * d.z * vec2(-q.y, q.x)) * 0.27 + dice * vec2(17.0, 29.0);
  vec4 a = texture(uNoise, q), b = texture(uNoise, q * 3.1);
  // it swims in the oil on one half and then on the other: brown on both, paler where it has not been turned well
  float high = d.z + (a.w - 0.5) * 0.75 + (b.y - 0.5) * 0.16 + 0.25 * (fract(dice * 53.0) - 0.5);
  float cooked = smoothstep(0.02, 0.62, abs(high) + (a.z - 0.5) * 0.5 + (b.w - 0.5) * 0.18);
  float seam = smoothstep(0.26, 0.0, abs(high)) * smoothstep(0.36, 0.60, a.y) * (0.25 + 0.75 * fract(dice * 83.0)), blister = smoothstep(0.60, 0.72, b.z) * (1.0 - seam);
  vec3 body = mix(vec3(0.59, 0.305, 0.078), vec3(0.345, 0.122, 0.022), cooked * (0.62 + 0.5 * fract(dice * 19.0)));
  body = mix(mix(body, vec3(0.78, 0.525, 0.200), seam * 0.8) * (0.86 + 0.28 * b.w), vec3(0.30, 0.092, 0.014), blister * 0.35);
  float close = smoothstep(9.0, 3.0, far);
  vec3 n = vNormal / max(length(vNormal), 1e-4);
  // the crust is wrinkled, and drawn in along the seam
  n += (vec3(a.xy - 0.5, 0.0) * 0.5 + vec3(b.y, b.x, b.y) * 0.45 - 0.225) * close - vec3(0.0, 0.0, 2.0 * high * exp(-high * high * 40.0) * seam);
  n = vTurn * (n / max(length(n), 1e-4));
  float key = shadowAt(vPos, n) * cloudShade(vPos), open = 0.72 + 0.28 * n.z, edge = pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 5.0);
  vec3 lamps = lampsAt(vPos.xy * uWrap, vWhich.y), back = reflect(look, n), half_ = uSun - look;
  // dough lets some of the light through
  vec3 light = daylight(n, 0.9, 0.0, open) + uSunLight * key * clamp((dot(n, uSun) + 0.22) / 1.22, 0.0, 1.0) + lamps * (0.62 + 0.38 * n.z);
  // and has a little of its own, so that nobody misses them at night
  vec3 colour = body * (light + vec3(0.050, 0.040, 0.030) * uNight);
  // a film of oil
  colour += uSunLight * key * (0.08 + 0.6 * edge) * pow(max(dot(n, half_) / max(length(half_), 1e-3), 0.0), 38.0);
  colour += skyColour(vec3(back.xy, abs(back.z))) * (0.022 + 0.25 * edge) * open + lamps * 0.35 * pow(max(back.z, 0.0), 9.0);
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

/** Its shadow comes to meet it, and the ground gets dark beneath it. */
const SHADE_VERTEX = /* glsl */ `
in vec2 aCorner;
${FALLS}
out vec3 vPos;
out vec2 vAt;             // metres from beneath it, along the light and across
flat out vec4 vBall;      // half of its size, how high its middle is, where its shadow falls, how much longer than wide that is
void main() {
  vec2 way = fallen();
  float size = sized(), up = way.x + lying(turned(way.y)) * size, low = max(uSun.z, 0.16), far = length(uSun.xy) / low;
  vec2 along = -uSun.xy / max(length(uSun.xy), 1e-3);
  if (uSun.z < 0.0) far = 0.0;
  vBall = vec4(size, up, far * up, uSun.z < 0.0 ? 1.0 : 1.0 / low);
  float wide = size * 1.9 + 0.006 * up / low, long_ = wide * vBall.w;
  vAt = vec2(mix(up < 0.6 ? min(vBall.z - long_, -wide) : vBall.z - long_, vBall.z + long_, 0.5 + 0.5 * aCorner.x), aCorner.y * wide);
  vec2 off = along * vAt.x + vec2(-along.y, along.x) * vAt.y;
  vec3 p = aLands.xyz + aRests.xyz * way.y + vec3(off, dot(off, aLies.xy) + 0.012);
  vPos = uAnchor + p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
const SHADE_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec2 vAt;
flat in vec4 vBall;
${LAID}
void main() {
  float size = max(vBall.x, 1e-3), blur = 0.25 * size + 0.0047 * vBall.y * vBall.w, x = length(vAt) / size;
  float dark = smoothstep(size + blur, size - blur, length(vec2((vAt.x - vBall.z) / vBall.w, vAt.y))) * size * size / ((size + blur) * (size + blur)) * 1.5;
  float beneath = exp(-1.6 * x * x) / (1.0 + pow(max(vBall.y / size - 1.0, 0.0), 2.0) * 3.0);
  lay(vPos, 1.0 - min(dark, 1.0), 1.0 - 0.72 * beneath, vec3(0.0), vec3(0.0));
}
`;

/** A ball out of a cube with n squares along every edge. */
function ball(n: number): InstancedBufferGeometry {
  const place: number[] = [];
  const index: number[] = [];
  for (let side = 0; side < 6; side++) {
    const [first, axis, sign] = [place.length / 3, side >> 1, side % 2 ? 1 : -1];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const p = [0, 0, 0];
      p[axis] = sign;
      p[(axis + 1) % 3] = Math.tan((((2 * i) / n - 1) * Math.PI) / 4) * sign;
      p[(axis + 2) % 3] = Math.tan((((2 * j) / n - 1) * Math.PI) / 4);
      const long = Math.hypot(...p);
      place.push(...p.map((v) => v / long));
      const a = first + j * (n + 1) + i;
      if (i < n && j < n) index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('aPlace', new BufferAttribute(Float32Array.from(place), 3));
  g.setIndex(index);
  return g;
}

// ------------------------------------------------------------ fireworks

/** Shells in the air at once. Every one of them has the same share of the sparks. */
const SHELLS = 8;
/** Sparks that a rocket leaves behind it, puffs of smoke of one shell. */
const [TRAIL, PUFFS] = [84, 12];
const KIND = { peony: 0, willow: 1, sun: 2, crackle: 3 } as const;
/** Into how many pieces the tail of a star is cut, and how long it burns, seconds. */
const STARS: Record<keyof typeof KIND, [pieces: number, burns: number]> = { peony: [2, 2.3], willow: [9, 5.2], sun: [4, 2.7], crackle: [2, 2.9] };
/** sky blue and gold first: the colours of the flag */
const COLOURS = [[0.07, 0.50, 1.0], [1.0, 0.56, 0.11], [1.0, 0.075, 0.05], [0.16, 1.0, 0.22], [1.0, 0.86, 0.66], [0.60, 0.16, 1.0]];

const SHELL = /* glsl */ `
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uPixel;
uniform float uFlashes;   // 0 for whoever has asked for less movement
uniform vec4 uBurst[${SHELLS}]; // where it bursts; seconds since then, less than nothing while it climbs
uniform vec4 uShell[${SHELLS}]; // kind, how far its stars fly (0 = there is none), its number, seconds of the climb
uniform vec4 uStart[${SHELLS}]; // from where it climbs; both of its colours: first + 8 * second
const vec3 COLOURS[${COLOURS.length}] = vec3[${COLOURS.length}](${COLOURS.map((c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`).join(', ')});
vec3 dice(float a, float b) { return vec3(hash(vec2(a, b)), hash(vec2(a, b + 101.0)), hash(vec2(a, b + 211.0))); }
/** An even direction out of two numbers. */
vec3 ball(float a, float b) { float z = 2.0 * a - 1.0, r = sqrt(max(1.0 - z * z, 0.0)); return vec3(cos(b * 6.2831853) * r, sin(b * 6.2831853) * r, z); }
`;

const SPARK_VERTEX = /* glsl */ `
${SHELL}
uniform float uShare;     // stars and sparks of one shell
out vec3 vAt;             // across, along, half of the length, all in halves of the width; the last one less than nothing: the flash
out vec3 vColour;
vec3 rocket(vec3 a, vec3 b, float s) { return mix(a, b, 1.0 - pow(1.0 - clamp(s, 0.0, 1.0), 1.7)) + vec3(sin(s * 9.0), cos(s * 7.0), 0.0) * 0.8 * s * (1.0 - s); }
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vAt = vec3(0.0);
  vColour = vec3(0.0);
  int which = gl_InstanceID % ${SHELLS}, own = gl_InstanceID / ${SHELLS};
  vec4 burst = uBurst[which], what = uShell[which], start = uStart[which];
  if (what.y <= 0.0) return;
  float age = burst.w, id = float(own), wide, bright;
  int kind = int(what.x + 0.5);
  vec3 r = dice(id, what.z), a, b, tint, first = COLOURS[int(start.w) % 8], second = COLOURS[int(start.w) / 8], gold = COLOURS[1];
  if (own < ${TRAIL}) {
    // the rocket: a bright head with a tail, and sparks that it loses on its way
    float now = age + what.w;
    if (own < 8) {
      if (age > 0.0) return;
      a = rocket(start.xyz, burst.xyz, (now - id * 0.035) / what.w);
      b = rocket(start.xyz, burst.xyz, (now - id * 0.035 - 0.037) / what.w);
      bright = 5.0 * exp(-id * 0.42);
      wide = 0.34 - 0.025 * id;
    } else {
      float born = what.w * (id - 8.0 + r.x) / ${TRAIL - 8}.0, t = now - born, life = 0.45 + 0.75 * r.y;
      if (t < 0.0 || t > life) return;
      vec3 v = ball(r.z, r.x) * 5.0 - vec3(0.0, 0.0, 6.0);
      a = rocket(start.xyz, burst.xyz, born / what.w) + v * t;
      b = a - v * 0.06;
      bright = 2.4 * (1.0 - t / life) * (0.4 + 0.6 * hash(vec2(id, floor(now * 24.0))));
      wide = 0.17;
    }
    tint = gold;
  } else if (own == ${TRAIL}) {
    // the flash
    if (age < 0.0 || age > 0.5) return;
    a = b = burst.xyz;
    wide = what.y * 0.85;
    bright = 1.1 * exp(-age / 0.080) * uFlashes;
    tint = mix(first, vec3(1.0), 0.6);
  } else {
    if (age < 0.0) return;
    int pieces = kind == 1 ? ${STARS.willow[0]} : kind == 2 ? ${STARS.sun[0]} : 2, star = (own - ${TRAIL + 1}) / pieces, piece = (own - ${TRAIL + 1}) % pieces;
    float many = floor((uShare - ${TRAIL + 1}.0) / float(pieces)), i = float(star), p = float(piece), drag = 1.75, speed = 1.0, step_ = 0.075, fall = 5.2;
    if (i >= many) return;
    r = dice(i, what.z + 7.0);
    vec3 to = ball((i + 0.5) / many, i * 0.61803399 + what.z * 0.37) + (r - 0.5) * 0.16;
    float burns = ${STARS.peony[1]}, inner = 0.0;
    if (kind == 0) {
      // a ball, and a smaller one of the other colour in it
      inner = step(0.70, r.y);
      speed = mix(0.96 + 0.08 * r.z, 0.42 + 0.05 * r.z, inner);
    } else if (kind == 1) {
      drag = 1.15; step_ = 0.09 + 0.11 * min(age, 2.0); fall = 6.6; burns = ${STARS.willow[1].toFixed(1)};
      speed = 0.80 + 0.24 * r.z;
    } else if (kind == 2) {
      // the sun of the flag with its 32 rays, turned to whoever looks, and a ring of sky around it
      burns = ${STARS.sun[1].toFixed(1)}; step_ = 0.075; fall = 3.4;
      vec3 back = uEye - burst.xyz;
      back = normalize(back / max(length(back), 1.0) + (dice(what.z, 5.0) - 0.5) * 0.5 + vec3(0.0, 0.0, 1e-3));
      vec3 east = normalize(cross(vec3(0.0, 0.0, 1.0), back) + vec3(1e-4, 0.0, 0.0)), up = cross(back, east);
      inner = step(many * 0.46, i);
      float turn = inner > 0.5 ? floor(r.x * 32.0) / 32.0 : i / max(floor(many * 0.46), 1.0);
      to = east * cos(turn * 6.2831853) + up * sin(turn * 6.2831853) + (r - 0.5) * 0.03;
      speed = inner > 0.5 ? 0.22 + 0.46 * r.y : 1.0 + 0.02 * r.z;
    } else {
      burns = ${STARS.crackle[1].toFixed(1)};
      speed = 0.55 + 0.5 * sqrt(r.y);
    }
    burns *= 0.86 + 0.28 * r.x;
    float t = age - p * step_, u = max(t - step_, 0.0);
    if (t <= 0.0 || age > burns) return;
    // drag stops it soon, then it sinks
    vec2 went = (1.0 - exp(-drag * vec2(t, u))) / drag, sank = (vec2(t, u) - went) * fall / drag * 1.3;
    a = burst.xyz + to * went.x * drag * what.y * speed - vec3(0.0, 0.0, sank.x);
    b = burst.xyz + to * went.y * drag * what.y * speed - vec3(0.0, 0.0, sank.y);
    float s = age / burns, twinkle = hash(vec2(i + what.z, floor(age * 17.0 + r.y * 5.0)));
    tint = mix(first, second, kind == 0 || kind == 2 ? inner : smoothstep(0.35, 0.6, s) * step(0.5, r.z));
    wide = 0.48;
    bright = 5.0 * (1.0 - smoothstep(0.62, 1.0, s)) * exp(-p * 0.9);
    if (kind == 1) {
      // gold that burns down to embers
      tint = mix(gold, vec3(1.0, 0.27, 0.03), clamp(p * 0.10 + s * 0.45, 0.0, 1.0));
      wide = 0.32;
      bright = 4.0 * exp(-p * 0.26) * (1.0 - smoothstep(0.35, 1.0, s)) * (0.45 + 0.75 * twinkle);
    } else if (kind == 3 && s > 0.42) {
      // every star breaks into sparks that jump
      vec3 j = dice(id, floor(age * 15.0 + r.x * 9.0)) - 0.5;
      a += j * 7.0;
      b = a + j.zxy * 1.2;
      tint = vec3(1.0, 0.80, 0.52);
      wide = 0.26;
      bright = 9.0 * step(0.58, j.x + 0.5) * (1.0 - smoothstep(0.8, 1.0, s)) * mix(0.35, 1.0, uFlashes);
    }
    // white-hot at first, but all of them in one place would be a hard white ball
    tint = mix(tint, vec3(1.0, 0.93, 0.80), 0.85 * exp(-age / 0.10));
    bright *= (1.0 + 1.6 * exp(-age / 0.14)) * (0.12 + 0.88 * smoothstep(0.02, 0.38, age));
  }
  if (bright < 0.004) return;
  vec3 v1 = mat3(viewMatrix) * (a - uEye), v2 = mat3(viewMatrix) * (b - uEye);
  if (max(v1.z, v2.z) > -1.0) return;
  float far = -0.5 * (v1.z + v2.z);
  vec2 s1 = v1.xy / -v1.z, s2 = v2.xy / -v2.z;
  float reach = length(s2 - s1);
  vec2 along = reach > 1e-6 ? (s2 - s1) / reach : vec2(0.0, 1.0);
  // halves of the width as angles: how wide it is, and how wide it has to be to be seen without flicker
  float angle = wide / far, drawn = max(angle, uPixel * 0.85);
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec2 at = (s1 + s2) * 0.5 + along * c.y * (0.5 * reach + drawn) + vec2(-along.y, along.x) * c.x * drawn;
  gl_Position = projectionMatrix * vec4(at * far, -far, 1.0);
  gl_Position.z = max(gl_Position.z, -0.9999 * gl_Position.w);
  vAt = vec3(c.x, c.y * (0.5 * reach / drawn + 1.0), own == ${TRAIL} ? -1.0 : 0.5 * reach / drawn);
  // only what comes through the air: the haze itself has been drawn already
  vec3 light = tint * bright * mix(2.6, 1.0, uNight) * (own == ${TRAIL} ? 1.0 : mix(angle / drawn, 1.0, 0.25));
  vColour = max(air(light, a) - air(vec3(0.0), a), 0.0);
}
`;
const SPARK_FRAGMENT = /* glsl */ `
in vec3 vAt;
in vec3 vColour;
out vec4 fragColour;
void main() {
  float d = length(vec2(vAt.x, max(abs(vAt.y) - max(vAt.z, 0.0), 0.0))), a = max(1.0 - d, 0.0);
  if (vAt.z < 0.0) a *= a;
  fragColour = vec4(vColour * a * a * (1.0 + 1.6 * a), 0.0);
}
`;

const SMOKE_VERTEX = /* glsl */ `
${SHELL}
out vec3 vPos;
out vec4 vAt;             // place in the quad, place in the noise
flat out vec4 vLit;       // light on it, how thick it is
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vPos = vec3(0.0);
  vAt = vLit = vec4(0.0);
  int which = gl_InstanceID % ${SHELLS};
  vec4 burst = uBurst[which], what = uShell[which];
  float t = burst.w, id = float(gl_InstanceID / ${SHELLS});
  if (what.y <= 0.0 || t < 0.0 || t > 6.5) return;
  vec3 r = dice(id, what.z + 31.0);
  float out_ = 1.0 - exp(-2.4 * t), size = what.y * (0.20 + 0.34 * (1.0 - exp(-0.8 * t))) * (0.7 + 0.6 * r.x);
  vec3 p = burst.xyz + ball(r.y, r.z) * what.y * (0.25 + 0.45 * r.x) * out_ + vec3(1.6, -0.6, -0.7) * t;
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec3 v = mat3(viewMatrix) * (p - uEye);
  if (v.z > -1.0) return;
  vPos = p;
  vAt = vec4(c, c * 0.16 + r.xy * 7.0 + t * 0.006);
  vec3 tint = mix(COLOURS[int(uStart[which].w) % 8], vec3(1.0), 0.35);
  vLit = vec4(tint * ((1.3 * exp(-t / 0.09) * uFlashes + 0.26 * exp(-t / 1.0)) * mix(2.0, 1.0, uNight)) + uUp * 0.55 + LAMP * 0.010 * uNight * uDim, 0.42 * smoothstep(0.0, 0.20, t) * pow(1.0 - t / 6.5, 1.5));
  gl_Position = projectionMatrix * vec4(v.xy + c * size, v.z, 1.0);
  gl_Position.z = max(gl_Position.z, -0.9999 * gl_Position.w);
}
`;
const SMOKE_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec4 vAt;
flat in vec4 vLit;
out vec4 fragColour;
void main() {
  float d = length(vAt.xy), a = max(1.0 - d * d, 0.0);
  vec4 n = texture(uNoise, vAt.zw);
  a *= a * vLit.a * smoothstep(0.22, 0.72, n.z * 0.7 + n.w * 0.3);
  fragColour = vec4(air(vLit.rgb, vPos) * a, a);
}
`;

/** Quads without corners of their own: the shaders know everything from two numbers. */
function quads(many: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('none', new BufferAttribute(new Float32Array(4), 1));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.instanceCount = many;
  return g;
}

interface Shell {
  kind: keyof typeof KIND;
  /** seconds since it burst, less than nothing while it climbs */
  age: number;
}

export class Treats {
  /** A shell has burst: for the sound. */
  onBurst = (_x: number, _y: number, _z: number) => {};
  /** For whoever wants them compiled before the first treat. */
  readonly materials: RawShaderMaterial[];
  private city: City;
  private anchor = new Vector3();
  private seed = 20151031;

  private piles: { buffer: InstancedInterleavedBuffer; shapes: InstancedBufferGeometry[]; meshes: Mesh[] }[];
  /** Everything about each baursak, DOUGH numbers in the order of the shaders, but in metres of the map. */
  private dough: Float64Array;
  private next = 0;
  private lying = 0;
  /** seconds that they have been falling, and that are left */
  private rains = [0, 0];
  private due = 0;
  /** where somebody was in the picture before */
  private eye = new Vector3();

  private shells: (Shell | null)[] = Array.from({ length: SHELLS }, () => null);
  private sky: Mesh[];
  private burst = Array.from({ length: SHELLS }, () => new Vector4());
  private shell = Array.from({ length: SHELLS }, () => new Vector4());
  private start = Array.from({ length: SHELLS }, () => new Vector4());
  private flashes = { value: 1 };
  /** over which place, seconds that are left, until the next one starts and until the last one bursts, how many there have been */
  private show = { x: 0, y: 0, left: 0, wait: 0, burst: 0, many: 0 };

  /** `most` = sparks in the air at once; there are an eighth as many baursaks. */
  constructor(city: City, uniforms: Record<string, { value: unknown }>, most = 6000) {
    this.city = city;
    const uAnchor = { value: this.anchor };
    const dough = city.material(DOUGH_VERTEX, DOUGH_FRAGMENT, { ...uniforms, uAnchor });
    const shade = laid(city.material(SHADE_VERTEX, SHADE_FRAGMENT, { ...uniforms, uAnchor }));
    this.dough = new Float64Array(Math.floor(most / 8) * DOUGH);
    this.piles = [5, 3].map((n) => {
      const buffer = new InstancedInterleavedBuffer(new Float32Array(this.dough.length), DOUGH).setUsage(DynamicDrawUsage);
      const flat = new InstancedBufferGeometry();
      flat.setAttribute('aCorner', new BufferAttribute(Float32Array.of(-1, -1, 1, -1, -1, 1, 1, 1), 2));
      flat.setIndex([0, 1, 2, 2, 1, 3]);
      const shapes = [ball(n), flat];
      const meshes = shapes.map((g, i) => {
        ['aLands', 'aRests', 'aHow', 'aLies'].forEach((name, k) => g.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, 4 * k)));
        return this.add(new Mesh(g, [dough, shade][i]), [0.4, 1.6][i]);
      });
      return { buffer, shapes, meshes };
    });

    const over = { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
    const share = Math.floor(most / SHELLS);
    const own = { uPixel: city.uniforms.uPixel, uFlashes: this.flashes, uBurst: { value: this.burst }, uShell: { value: this.shell }, uStart: { value: this.start }, uShare: { value: share } };
    const smoke = Object.assign(city.material(SMOKE_VERTEX, SMOKE_FRAGMENT, own), over);
    const spark = Object.assign(city.material(SPARK_VERTEX, SPARK_FRAGMENT, own), over);
    this.sky = [this.add(new Mesh(quads(SHELLS * PUFFS), smoke), 8), this.add(new Mesh(quads(SHELLS * share), spark), 8.1)];
    this.materials = [dough, shade, smoke, spark];
  }

  private add(mesh: Mesh, order: number): Mesh {
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.renderOrder = order;
    this.city.scene.add(mesh);
    return mesh;
  }

  /** The same treat every time: a film is drawn twice alike. */
  private dice(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** For so many seconds baursaks fall from the sky around whoever looks. */
  baursaks(seconds: number): void {
    this.rains = [this.rains[1] > 0 ? this.rains[0] : 0, Math.max(seconds, this.rains[1])];
  }

  /** Fireworks over this place for so many seconds. */
  salute(x: number, y: number, seconds: number): void {
    Object.assign(this.show, { x, y, left: seconds, wait: 0, many: 0 });
  }

  /** Ends everything at once, for somebody who leaves. */
  clear(): void {
    this.rains = [0, 0];
    this.due = this.lying = this.show.left = 0;
    this.dough.fill(0);
    this.shells.fill(null);
    for (const s of this.shell) s.y = 0;
    for (const m of [...this.sky, ...this.piles.flatMap((p) => p.meshes)]) m.visible = false;
  }

  get busy(): boolean {
    return this.rains[1] > 0 || this.lying > 0 || this.show.left > 0 || this.shells.some(Boolean);
  }

  update(camera: PerspectiveCamera, dt: number): void {
    if (!this.busy) return;
    this.fall(camera, dt);
    this.shoot(dt);
  }

  // ---- baursaks

  private fall(camera: PerspectiveCamera, dt: number): void {
    const { position: eye, matrixWorld: { elements: e }, fov, aspect } = camera;
    const [d, all] = [this.dough, this.dough.length / DOUGH];
    if (this.rains[1] > 0) {
      const [been, left] = this.rains;
      this.due += dt * (all / LIFE) * Math.min(1, been / 1.5 + 0.1, left / 1.5);
      this.rains = [been + dt, left - dt];
      if (!been) this.eye.copy(eye);
      // whoever walks or drives finds them where he will be when they come down
      const go = dt > 0 ? Math.min(2 / dt, 40 / Math.max(Math.hypot(eye.x - this.eye.x, eye.y - this.eye.y), 1e-6)) : 0;
      // most of them where he looks, and closer when there are fewer: the narrow picture of a phone shows little of what lies around
      const [ahead, wide] = [Math.atan2(-e[8], -e[9]), 2.9 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect)];
      const reach = AROUND * Math.min(Math.sqrt(all / 750), 1);
      for (; this.due > 1; this.due--) {
        const way = this.dice() < 0.72 ? ahead + (this.dice() - 0.5) * wide : this.dice() * 2 * Math.PI;
        const far = 1.1 + (reach - 1.1) * this.dice() ** 0.75;
        const [x, y] = [eye.x + (eye.x - this.eye.x) * go + Math.sin(way) * far, eye.y + (eye.y - this.eye.y) * go + Math.cos(way) * far];
        const [roll, long] = [this.dice() * 2 * Math.PI, 0.35 + 0.8 * this.dice()];
        const [dx, dy] = [Math.sin(roll) * long, Math.cos(roll) * long];
        const [z, high, speed] = [this.city.height(x, y), 7.5 + 4.5 * this.dice(), 4.6 + 1.5 * this.dice()];
        const rest = this.city.height(x + dx, y + dy);
        d.set([x, y, z, 0, dx, dy, rest - z, this.dice(), high, speed, high / speed + 1.2 + 3.4 + 3.4 * this.dice(), 0.045 + 0.025 * this.dice(), this.city.height(x + 1, y) - z, this.city.height(x, y + 1) - z, 0, 0], this.next * DOUGH);
        this.next = (this.next + 1) % all;
      }
    }
    this.eye.copy(eye);

    this.anchor.set(Math.round(eye.x), Math.round(eye.y), Math.round(eye.z));
    const many = [0, 0];
    for (let o = 0; o < d.length; o += DOUGH) {
      if (d[o + 3] >= d[o + 10]) continue;
      d[o + 3] += dt;
      const which = Math.hypot(d[o] - eye.x, d[o + 1] - eye.y) < CLOSE ? 0 : 1;
      const [to, at] = [this.piles[which].buffer.array, many[which]++ * DOUGH];
      for (let k = 0; k < DOUGH; k++) to[at + k] = d[o + k] - (k < 3 ? this.anchor.getComponent(k) : 0);
    }
    this.lying = many[0] + many[1];
    this.piles.forEach(({ buffer, shapes, meshes }, i) => {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, many[i] * DOUGH);
      buffer.needsUpdate = true;
      shapes.forEach((g) => (g.instanceCount = many[i]));
      for (const m of meshes) {
        m.visible = many[i] > 0;
        m.position.copy(this.anchor);
        m.updateMatrix();
      }
    });
  }

  // ---- fireworks

  private shoot(dt: number): void {
    const show = this.show;
    show.burst -= dt;
    if (show.left > 0) {
      show.left -= dt;
      show.wait -= dt;
      const free = this.shells.indexOf(null);
      if (show.wait <= 0 && show.left > 0 && free >= 0) this.launch(free);
    }
    // whoever has asked for less movement sees no flashes
    this.flashes.value = this.city.calm ? 0 : 1;
    this.shells.forEach((s, i) => {
      if (!s) return;
      const was = s.age;
      s.age += dt;
      const { x, y, z } = this.burst[i];
      this.burst[i].w = s.age;
      if (was < 0 && s.age >= 0) this.onBurst(x, y, z);
      if (s.age < Math.max(STARS[s.kind][1] * 1.15, 6.5)) return;
      this.shells[i] = null;
      this.shell[i].y = 0;
    });
    for (const m of this.sky) m.visible = this.shells.some(Boolean);
  }

  private launch(slot: number): void {
    const show = this.show;
    const no = show.many++;
    const [first, last] = [!no, show.left < 3.2];
    // the flag opens it right in the middle, golden willows close it
    const kind = last ? 'willow' : (['sun', 'peony', 'willow', 'crackle', 'peony'] as const)[no % 5];
    const colours = kind === 'sun' ? [0, 1] : kind === 'willow' ? [1, 1] : [[0, 1], [1, 0], [2, 4], [3, 1], [5, 0], [0, 4]][Math.floor(this.dice() * 6)];
    // whoever is led there has landed by then; and never more than two flashes in a second
    const climb = Math.max(first ? 2.4 : 1.5 + 0.7 * this.dice(), show.burst + 0.55);
    show.burst = climb;
    const wide = first ? 58 : kind === 'willow' ? 52 + 18 * this.dice() : 34 + 26 * this.dice();
    const [way, far] = [this.dice() * 2 * Math.PI, first ? 0 : 65 * Math.sqrt(this.dice())];
    const [x, y] = [show.x + Math.sin(way) * far, show.y + Math.cos(way) * far];
    const z = this.city.height(x, y);
    const [fx, fy] = [x + 16 * (this.dice() - 0.5), y + 16 * (this.dice() - 0.5)];
    this.burst[slot].set(x, y, z + 122 + (first ? 8 : 42 * this.dice()), -climb);
    this.shell[slot].set(KIND[kind], wide, 1 + (no % 900), climb);
    this.start[slot].set(fx, fy, this.city.height(fx, fy) + 1, colours[0] + 8 * colours[1]);
    this.shells[slot] = { kind, age: -climb };
    // the flag has a second for itself
    show.wait = first ? 1.9 : last ? 0.55 : 0.75 + 0.5 * this.dice();
  }
}
