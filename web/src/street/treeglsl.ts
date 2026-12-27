/** Shaders of the trees near a walker. They stand on HEAD from city/glsl.ts and STREET from glsl.ts. */
import { STREET } from './glsl.ts';
import { STEEP } from './treebark.ts';
import { PART } from './treegrow.ts';
import { CARPET, COVERED, NEAR } from './treesprays.ts';

/** Shapes of all species together, see trees.ts. */
export const MODELS = 12;

const NAMES = /* glsl */ `
const int ELM = 0, POPLAR = 1, OAK = 2, BIRCH = 3, SPRUCE = 4, APPLE = 5;
const int TUBE = ${PART.tube}, STRIP = ${PART.strip}, CARD = ${PART.card}, BLOOM = ${PART.bloom}, FRUIT = ${PART.fruit};
`;

/** What the trees, their shadows and their pictures for far away have in common. */
const BOUGH = /* glsl */ `
uniform sampler2D uSprays;
uniform vec2 uPerMetre;   // of the picture with the twigs
const vec3 WHITE = vec3(0.70, 0.76, 0.86);

/** Seen from its edge a card is only a smear. Needles stand all around their twig, though: that stays a line. */
float turned(float edge, bool needles) { return needles ? smoothstep(0.01, 0.09, edge) : smoothstep(0.03, 0.20, edge); }

struct Card { float leaf, tone, order, twig, wood, snow, dome; };
/**
 * uv = place in the picture, below = the place that holds up the snow one sees here, pile = how much of it lies, metres;
 * g = metres of a pixel, shown = how many leaves are out, level = how flat the card lies.
 */
Card cardAt(vec2 uv, vec2 below, float pile, float g, float shown, float level) {
  vec4 t = texture(uSprays, uv, -0.75);
  Card c;
  float whole = max(t.r, 1e-3);
  c.tone = t.g / whole;
  c.order = t.b / whole;
  c.twig = t.a;
  c.leaf = t.r * smoothstep(c.order - 0.10, c.order + 0.10, shown);
  // close by a twig is a line, farther away a pixel holds several of them
  float many = smoothstep(0.004, 0.026, g), line = max(g, 0.002);
  c.wood = mix(clamp(0.62 - (1.0 - t.a) * ${NEAR.toFixed(3)} / line, 0.0, 1.0), t.a * 0.30, many);
  c.snow = c.dome = 0.0;
  // most of a card is air: only needles reach farther than the picture knows
  if (pile > 0.0 && (t.a > 0.004 || pile > 0.02)) {
    // it lies in lumps, on level twigs; from steep ones it slides
    vec2 m = uv / uPerMetre;
    float lump = 0.62 + 0.38 * sin(m.x * 83.0 + 2.5 * sin(m.y * 47.0)) * sin(m.y * 97.0 + 2.0 * sin(m.x * 31.0));
    // needles stick out of it
    float half_ = min(pile * (0.45 + lump) * (0.78 + 0.5 * c.tone * step(0.02, pile)), 0.027);
    float a = texture(uSprays, below).a;
    c.dome = clamp(1.0 - (1.0 - a) * ${NEAR.toFixed(3)} / half_, 0.0, 1.0);
    float holds = max(smoothstep(0.10, 0.65, (a - t.a) * ${NEAR.toFixed(3)} / pile), level);
    c.snow = mix(clamp(0.5 + (half_ - (1.0 - a) * ${NEAR.toFixed(3)}) / line, 0.0, 1.0) * holds, a * (0.34 + 0.30 * level) * (0.5 + 0.8 * lump), many);
  }
  return c;
}
`;

const PAINT = /* glsl */ `
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
/**
 * Four samples of a pixel know five steps of cover. Anything in between a graphics card makes of dots, so it gets
 * whole steps; only while a tree turns into its picture (or back) grain makes the ones in between.
 */
float soften(float cover, float share, float cut) { return floor(clamp(cover, 0.0, 1.0) * share * 4.0 + (share < 1.0 ? cut : 0.5)) * 0.25 + 0.004; }

vec3 barkOf(int species) {
  return species == ELM ? vec3(0.100, 0.088, 0.077) : species == POPLAR ? vec3(0.185, 0.178, 0.152) : species == OAK ? vec3(0.118, 0.106, 0.093) : species == BIRCH ? vec3(0.62, 0.60, 0.565) : species == SPRUCE ? vec3(0.112, 0.094, 0.080) : vec3(0.140, 0.116, 0.098);
}
/** Lamps know fewer colours than the sun, and eyes at night even fewer. */
vec3 byLamp(vec3 body) { return mix(body, vec3(dot(body, vec3(0.35, 0.50, 0.15))), 0.34) * 1.1; }
vec3 twigOf(int species) { return species == BIRCH ? vec3(0.085, 0.055, 0.048) : species == POPLAR ? vec3(0.150, 0.135, 0.105) : barkOf(species) * 0.95; }
vec3 leafOf(int species, float tone, float order) {
  if (species == SPRUCE) return mix(vec3(0.022, 0.040, 0.027), vec3(0.031, 0.052, 0.043), fract(tone * 7.7)) * 1.15;
  // poplars and birches turn yellow, the others red and brown as well
  float other = clamp(smoothstep(0.50, 0.74, fract(tone * 31.3)) + (order - 0.5) * 0.7, 0.0, 1.0) * (species == POPLAR || species == BIRCH ? 1.0 - 0.8 * uMeadow.w : 1.0);
  vec3 c = mix(uLeaf.rgb, uLeaf2.rgb, other);
  // not all of them turn in the same week, and some are lemon, some ochre
  c = mix(c, vec3(0.095, 0.105, 0.030), uMeadow.w * smoothstep(0.38, 0.92, fract(tone * 17.9) + (0.5 - order) * 0.5) * 0.75);
  c *= mix(vec3(1.0), mix(vec3(0.94, 1.10, 1.0), vec3(1.0, 0.86, 0.85), fract(tone * 23.7)), uMeadow.w);
  vec3 tint = species == POPLAR ? vec3(0.95, 1.0, 1.05) : species == OAK ? vec3(0.80, 0.85, 0.82) : species == BIRCH ? vec3(1.20, 1.14, 0.95) : species == APPLE ? vec3(1.02, 1.0, 1.15) : vec3(1.0);
  return c * tint * (0.86 + 0.28 * fract(tone * 11.3));
}
`;

/** Metres of light through a crown, taken for an egg with the radii r: from q, seen from its middle, towards d. */
const EGG = /* glsl */ `
float within(vec3 q, vec3 d, vec3 r) {
  q /= r; d /= r;
  float dd = dot(d, d), qd = dot(q, d), h = qd * qd - dd * (dot(q, q) - 1.0);
  return h > 0.0 ? (max(sqrt(h) - qd, 0.0) - max(-sqrt(h) - qd, 0.0)) / dd : 0.0;
}
`;

/**
 * How much sun gets past houses and other trees, for a vertex: the wide picture of the shadows knows a tree as a board, and
 * that says nothing about its own branches. So this asks beyond the crown, and EGG tells about the rest.
 */
const PAST = /* glsl */ `
precision highp sampler2DShadow;
uniform sampler2DShadow uShadowFar;
uniform mat4 uShadowFarAt;
uniform vec4 uShadowBox;
float past(vec3 foot, vec3 p, vec3 egg) {
  if (uShadowBox.z < 0.5) return 1.0;
  p = foot + vec3(p.xy * 0.6, clamp(p.z, 0.5, egg.x + egg.z)) + uSun * (max(egg.y, egg.z * uSun.z) + 1.5);
  vec3 q = (uShadowFarAt * vec4(p, 1.0)).xyz;
  vec2 e = abs(q.xy - 0.5);
  float d = uShadowBox.w * 3.0;
  return max(e.x, e.y) > 0.49 || q.z > 1.0 ? 1.0 : (texture(uShadowFar, q) + texture(uShadowFar, vec3(q.xy + vec2(d, 0.0), q.z)) + texture(uShadowFar, vec3(q.xy - vec2(d, 0.0), q.z)) + texture(uShadowFar, vec3(q.xy + vec2(0.0, d), q.z))) * 0.25;
}
`;

const PLACE = /* glsl */ `
in vec3 aPlace;
in vec4 aFace;            // direction, part
in vec2 aRun;
in vec4 aMore;            // random, light from the sky, gives way to the wind, foot or tip
in vec4 aSpot;            // x, y, z from the anchor, turn
in vec4 aLook;            // size, tone, model, mirrored (-1) or not (1)
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uBlock;
${NAMES}
/** 0..1 for a tree and a question */
float ask(float n) { return fract(aLook.y * 37.7 + n * 0.618); }
/** How far the leaves of a card are out: in spring and autumn one twig comes after the other. */
float outOf(float full, float random) { return smoothstep(0.0, 0.32, full * 1.32 - random); }
`;

/** Where a tree turns into its picture. First the picture comes, then the tree goes: nobody sees through them. */
const LEVEL = /* glsl */ `
uniform vec4 uLevel;      // trees are whole up to x and gone from y on
float gone(vec3 foot) { return clamp((distance(uEye, foot + vec3(0.0, 0.0, 6.0 * aLook.x)) - uLevel.x) / max(uLevel.y - uLevel.x, 1e-3), 0.0, 1.0); }
`;

export const TREE_NEAR_VERTEX = /* glsl */ `
${PLACE}
${LEVEL}
${PAST}
uniform vec4 uEggs[${MODELS}];
uniform mat4 uShadowNearAt;
uniform float uWrap;
uniform float uPixel;
uniform sampler2D uGlow;
out vec3 vRel;            // from the anchor
out vec3 vRest;           // the same without wind, for shadows that do not tremble
out vec3 vNormal;
out vec2 vRun;
out vec4 vAir;
out vec4 vLit;            // light of the lamps, light from the sky
flat out ivec2 vPart;     // part, species
flat out vec4 vTree;      // tone, foot, snow, how much of the tree is there
flat out vec4 vCard;      // leaves out, random or how thick, sun behind clouds, lime
flat out vec4 vEgg;       // the middle of the crown, from the anchor; how wide it is
out vec2 vPast;           // sun that gets past others; how high the crown is
void main() {
  int part = int(aFace.w + 0.5), species = int(aLook.z) / 2;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vec3 foot = uBlock.xyz + aSpot.xyz;
  float size = aLook.x;
  float share = 1.0 - smoothstep(0.5, 1.0, gone(foot));
  if (share <= 0.0) return;
  float bloom = species == APPLE ? uLeaf2.a : 0.0;
  // small and green in summer, red in autumn
  float ripe = species == APPLE ? max(uMeadow.w * smoothstep(0.1, 0.5, uLeaf.a), 0.72 * smoothstep(0.86, 1.0, uLeaf.a)) * (1.0 - bloom) : 0.0;
  if (part == BLOOM && bloom * 1.1 < aMore.x + 0.02) return;
  if (part == FRUIT && ripe < 0.05) return;

  float s = sin(aSpot.w), c = cos(aSpot.w);
  mat2 turn = mat2(c, -s, s, c);
  float wide = 0.92 + 0.17 * ask(1.0);
  vec2 stretch = vec2(aLook.w, 1.0) * wide;
  vec3 p = vec3(turn * (aPlace.xy * stretch), aPlace.z) * size;
  vec3 d = vec3(turn * (aFace.xy * vec2(aLook.w, 1.0)), aFace.z) / 127.0;
  float r = abs(aRun.x) * size, across = aRun.x;
  if (part == STRIP) {
    // a round branch seen from anywhere: a strip that turns to the eye, with room for the pixels at its edges
    vec3 to = normalize(uEye - foot - p);
    vec3 side = cross(d, to);
    side /= max(length(side), 1e-3);
    across = sign(aRun.x) * (r + distance(uEye, foot + p) * uPixel * 0.75);
    p += side * across;
    d = side * sign(aRun.x) + normalize(cross(side, d)) * sign(dot(cross(side, d), to)) * 0.42;
  } else if (part == FRUIT) {
    float r = 0.038 * size * (0.6 + 0.4 * ripe) * (0.85 + 0.3 * aMore.x);
    p += (vec3(modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0]) * aRun.x + vec3(modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1]) * aRun.y) * r;
  }
  vRest = aSpot.xyz + p;
  vec3 egg = uEggs[int(aLook.z)].xyz * size;
  vEgg = vec4(aSpot.xy, aSpot.z + egg.x, egg.y);
  // the sharp picture of the shadows knows better, where there is one
  vec2 edge = abs((uShadowNearAt * vec4(foot + p, 1.0)).xy - 0.5);
  vPast = vec2(max(edge.x, edge.y) < 0.40 ? 1.0 : past(foot, p, egg), egg.z);
  // the whole tree leans with a gust, its twigs tremble
  float high = p.z / 14.0, t = uTime * 1.1 + aSpot.w * 3.0;
  float gust = (0.6 + 0.4 * sin(uTime * 0.37 + foot.x * 0.05 + foot.y * 0.03)) * (0.70 + 1.2 * uStorm.z);
  p.xy += (vec2(sin(t * 0.7), cos(t * 0.53)) * 0.045 * high * high + vec2(sin(t * 1.9 + aMore.x * 40.0 + p.z), sin(t * 2.3 + aMore.x * 70.0)) * 0.030 * aMore.z) * gust;
  p.z += sin(t * 2.1 + aMore.x * 55.0) * 0.022 * aMore.z * gust;
  vRel = aSpot.xyz + p;
  vNormal = d;
  vRun = vec2(across, aRun.y);
  vPart = ivec2(part, species);
  vec3 at = uBlock.xyz + vRel;
  float white = snowAt(foot.z, 0.5);
  vTree = vec4(aLook.y, aSpot.z, white, share);
  // whoever looks after the street has a brush and a bucket of lime
  float lime = species == SPRUCE || foot.z > 1200.0 || ask(3.0) > (species == BIRCH ? 0.4 : 0.86) ? 0.0 : (species == APPLE ? 0.85 : 1.22) + 0.22 * ask(4.0);
  vCard = vec4(species == SPRUCE ? 2.0 : outOf(uLeaf.a, aMore.x), part == STRIP ? r : aMore.x, cloudShade(at), lime);
  vLit = vec4(textureLod(uGlow, at.xy * uWrap, 0.0).rgb * exp(-max(vRel.z - aSpot.z - 5.0, 0.0) / 5.5) * uNight * uDim, aMore.y);
  vec3 none = air(vec3(0.0), at);
  vAir = vec4(none, air(vec3(1.0), at).g - none.g);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
}
`;

export const TREE_NEAR_FRAGMENT = /* glsl */ `
in vec3 vRel;
in vec3 vRest;
in vec3 vNormal;
in vec2 vRun;
in vec4 vAir;
in vec4 vLit;
flat in ivec2 vPart;
flat in vec4 vTree;
flat in vec4 vCard;
flat in vec4 vEgg;
in vec2 vPast;
uniform vec4 uBlock;
uniform float uPixel;
out vec4 fragColour;
${STREET}
uniform sampler2DArray uBark; // slope around and up, height, brightness
${NAMES}
${BOUGH}
${PAINT}
${EGG}
/** The sun on a part of this tree; thick = how much of it a metre of the crown swallows. */
float sunOn(vec3 p, vec3 n, float thick) {
  if (uShadowBox.z < 0.5) return 1.0;
  vec3 q = (uShadowNearAt * vec4(uBlock.xyz + p + n * uShadowBox.x * 1.6, 1.0)).xyz;
  vec2 e = abs(q.xy - 0.5);
  float sharp = smoothstep(0.49, 0.42, max(e.x, e.y));
  float s = sharp > 0.0 && q.z < 1.0 ? shadowIn(uShadowNear, q) : 1.0;
  return sharp < 1.0 ? mix(vPast.x * exp(-within(p - vEgg.xyz, uSun, vec3(vEgg.ww, vPast.y)) * thick), s, sharp) : s;
}
void main() {
  int part = vPart.x, species = vPart.y;
  steps(vRun);
  vec2 wide = fwidth(vRun);
  vec3 pos = uBlock.xyz + vRel;
  vec3 way = pos - uEye;
  float far = length(way), white = vTree.z, up = vRel.z - vTree.y, thick_ = species == SPRUCE ? 0.36 : mix(0.10, 0.27, uLeaf.a);
  vec3 look = way / max(far, 1e-3);
  vec3 n = normalize(vNormal + vec3(0.0, 0.0, 1e-4));
  float cover = 1.0;
  vec3 colour;

  if (part == TUBE || part == STRIP) {
    // how thick the branch is: young wood is smooth
    float thick = part == TUBE ? vCard.y * 0.5 : vCard.y, old = smoothstep(0.02, 0.17, thick);
    vec2 k = species == SPRUCE ? vec2(part == TUBE ? 2.0 : 3.0, 1.3) : vec2(part == TUBE ? 1.0 : 3.0, 0.5), q = vRun * k + vTree.x * vec2(3.7, 5.3);
    float sort = species == BIRCH ? 1.0 : species == SPRUCE || species == APPLE ? 2.0 : 0.0;
    vec4 b = textureGrad(uBark, vec3(q, sort), gStepX * k, gStepY * k);
    vec3 body;
    if (species == BIRCH) {
      body = mix(vec3(0.034, 0.030, 0.028), vec3(0.70, 0.675, 0.63), b.a * 1.12);
      // the foot of an old one is black and rough
      float foot = part == TUBE ? smoothstep(1.5, 0.1, up + (texture(uNoise, vec2(vRun.x, vRun.y * 0.5) + vTree.x).z - 0.5) * 2.6) : 0.0;
      if (foot > 0.0) {
        vec4 rough = textureGrad(uBark, vec3(q, 0.0), gStepX * k, gStepY * k);
        foot = smoothstep(0.30, 0.62, foot + (rough.a - 0.5) * 0.5);
        body = mix(body, vec3(0.085, 0.078, 0.070) * (0.2 + 1.5 * rough.a), foot);
        b = mix(b, rough, foot);
      }
      body = mix(twigOf(BIRCH), body, part == TUBE ? 1.0 : smoothstep(0.012, 0.030, thick));
    } else {
      body = barkOf(species) * mix(1.0, 0.22 + 1.50 * b.a, 0.25 + 0.75 * old);
      // moss and dust on one side
      body = mix(body, body * vec3(0.90, 1.0, 0.80), smoothstep(0.50, 0.72, texture(uNoise, pos.xy * 0.13 + up * 0.1).z) * 0.8);
    }
    if (vCard.w > 0.0 && part == TUBE) {
      vec4 m = texture(uNoise, vec2(vRun.x * (species == BIRCH || species == APPLE ? 1.0 : 0.5), vRun.y * 0.31) + vTree.x * 5.0);
      float brush = smoothstep(0.03, -0.03, up - vCard.w - (m.w - 0.5) * 0.20 + (0.5 - b.z) * 0.10);
      // it stays on the ridges that the brush has met, and comes off in flakes
      float left = brush * smoothstep(0.10, 0.36, b.z + (m.z - 0.40) * 1.1) * (0.95 - 0.35 * smoothstep(0.30, 0.0, up));
      body = mix(body, vec3(0.62, 0.61, 0.575) * (0.62 + 0.45 * b.a), left);
    }
    body *= 1.0 - 0.35 * uAir.w;
    // the slope of the picture on the slope of the wood
    float detail = 1.0 - smoothstep(0.018, 0.042, far * uPixel);
    vec3 dx = dFdx(vRel), dy = dFdy(vRel), across = cross(dy, n), down = cross(n, dx);
    float det = dot(dx, across);
    vec2 slope = (b.xy - 0.5) * ${(2 * STEEP).toFixed(1)} * detail * (0.15 + 0.85 * old);
    vec2 metres = vec2(part == TUBE ? 1.0 : 3.0, 1.0);
    vec3 tilt = abs(det) > 1e-14 ? (across * dot(slope, gStepX * metres) + down * dot(slope, gStepY * metres)) / det : vec3(0.0);
    vec3 m = normalize(n - tilt * min(1.0, 1.6 / max(length(tilt), 1e-3)));
    float lies = white * smoothstep(0.24, 0.50, n.z + (b.z - 0.5) * 0.22 * detail);
    // and the wind has blown it against the foot: a heap that faces the sky like the ground around it
    float heap = part == TUBE && up < 0.3 ? white * smoothstep(0.03, -0.03, up - 0.03 - 0.20 * textureLod(uNoise, vec2(vRun.x, 0.7) + vTree.x, 2.0).z) : 0.0;
    lies = max(lies, heap);
    body = mix(body, WHITE * 0.97, lies);
    m = normalize(mix(mix(m, n, lies * 0.7), vec3(n.xy * 0.2, 1.0), heap));
    float key = sunOn(vRest, n, thick_) * vCard.z * mix(1.0, smoothstep(-0.05, 0.45, b.z), 0.55 * detail * old);
    float open = mix(vLit.a * mix(1.0, 0.25 + 0.75 * smoothstep(0.0, 0.6, b.z), detail * old * (1.0 - lies)) * mix(0.6, 1.0, smoothstep(0.0, 0.7, up)), 0.95, heap);
    colour = body * (daylight(m, 0.9, key, open) + vLit.rgb * 0.8);
    if (part == STRIP) {
      // how much of this pixel it covers: a thin line would break into dashes between the samples
      float half_ = max(length(vec2(gStepX.x, gStepY.x)) * 0.5, 1e-5), at = abs(vRun.x);
      cover = max(min(thick, at + half_) - max(-thick, at - half_), 0.0) / (2.0 * half_);
    }
  } else if (part == FRUIT) {
    float r = dot(vRun, vRun);
    if (r > 1.0) discard;
    vec3 right = normalize(cross(look, vec3(0.0, 0.0, 1.0)) + vec3(1e-5, 0.0, 0.0));
    vec3 m = right * vRun.x + cross(right, look) * vRun.y - look * sqrt(1.0 - r);
    vec3 body = mix(mix(vec3(0.20, 0.23, 0.05), vec3(0.42, 0.055, 0.030), 0.35 + 0.65 * uMeadow.w), vec3(0.45, 0.30, 0.06), smoothstep(0.55, 0.9, vCard.y) * 0.7);
    float key = sunOn(vRest, vec3(0.0), thick_) * vCard.z;
    colour = body * (daylight(m, 0.9, key, vLit.a) + vLit.rgb) + uSunLight * key * pow(max(dot(m, normalize(uSun - look)), 0.0), 40.0) * 0.12;
    cover = smoothstep(1.0, 0.86, r);
  } else {
    float g = max(max(wide.x / uPerMetre.x, wide.y / uPerMetre.y) * 0.75, 1e-4);
    // the side of the card that one sees
    vec3 along = dFdx(vRel), across = dFdy(vRel), face = cross(along, across);
    float big = max(dot(face, face), 1e-20);
    vec3 flat_ = face / sqrt(big);
    if (dot(flat_, look) > 0.0) flat_ = -flat_;
    float edge = -dot(flat_, look), whole = turned(edge, species == SPRUCE);
    if (whole <= 0.0) discard;
    // snow lies \`high\` metres over what holds it up; from above it hides the twig, from below the twig hides the snow
    float pile = white * (species == SPRUCE ? 0.024 : 0.0085), high = species == SPRUCE ? 0.045 : 0.0095;
    vec3 back = look * (high * flat_.z / -max(edge, 0.3)) - vec3(0.0, 0.0, high);
    vec2 below = vRun + gStepX * (dot(cross(back, across), face) / big) + gStepY * (dot(cross(along, back), face) / big);
    float level = smoothstep(0.30, 0.80, abs(flat_.z));
    Card c = cardAt(vRun, below, part == BLOOM ? 0.0 : pile, g, part == BLOOM ? 2.0 : vCard.x, level);
    // most of a card is air. What is below this gets no sample in the end, see soften
    if (max(c.leaf, max(c.wood, c.snow)) < (vTree.w < 1.0 ? 0.08 : 0.18)) discard;
    // farther off a pixel holds several leaves: handfuls of them take the part of the single ones
    float many = smoothstep(0.010, 0.032, g);
    vec2 zoom = 0.80 / uPerMetre;
    vec4 lump = c.leaf > 0.0 || many < 0.6 ? textureGrad(uNoise, vRun * zoom + vCard.y * 7.0, gStepX * zoom, gStepY * zoom) : vec4(0.5);
    c.leaf *= 1.0 - (species == SPRUCE ? 0.25 : 0.85) * many * smoothstep(0.47, 0.36, lump.w);
    cover = max(c.leaf, max(c.wood, c.snow));
    float key = sunOn(vRest, n * 0.4, thick_) * vCard.z;
    colour = vec3(0.0);
    if (c.leaf > 0.0) {
      // every leaf lies in its own way, otherwise a whole card looks like one huge leaf
      float spin = c.order * 19.0 + vCard.y * 6.3;
      vec3 leaf_ = normalize(flat_ * (flat_.z < 0.0 ? -0.6 : 0.6) * (1.0 - 0.45 * many) + n * 0.55 + mix(vec3(cos(spin), sin(spin), 0.5) * 0.8, vec3((lump.xy - 0.5) * 2.4, 0.35), many));
      float same = smoothstep(-0.12, 0.12, dot(leaf_, uSun) * dot(leaf_, -look));
      vec3 body = part == BLOOM ? mix(vec3(0.74, 0.60, 0.62), vec3(0.72, 0.42, 0.48), smoothstep(0.6, 1.0, fract(vTree.x * 9.1))) : leafOf(species, vTree.x, c.order);
      // spruces are dark between their twigs
      body *= (species == SPRUCE ? (0.12 + 2.5 * c.tone * c.tone) * (0.30 + 1.0 * smoothstep(0.10, 0.85, c.twig)) : 0.10 + 1.30 * c.tone) * (1.0 + 1.5 * many * (lump.w - 0.5));
      // what comes through a leaf is yellower than what it throws back
      vec3 sun = uSunLight * key * (0.62 + 0.38 * dot(n, uSun)) * (abs(dot(leaf_, uSun)) * 0.8 + 0.2) * mix(part == BLOOM ? vec3(0.75) : species == SPRUCE ? vec3(0.35) : vec3(0.92, 0.88, 0.42), vec3(1.0), same);
      vec3 seen = flat_.z < 0.0 ? -leaf_ : leaf_;
      float open = 0.16 + 0.84 * vLit.a;
      // light from the sky has been through other leaves before it comes here
      vec3 sky = uUp * open * (0.62 + 0.30 * seen.z) * (part == BLOOM ? vec3(1.0) : species == SPRUCE ? vec3(1.15, 1.05, 0.80) : mix(vec3(1.45, 1.22, 0.55), vec3(1.05, 1.02, 0.85), vLit.a)) + uDown * (0.42 - 0.30 * seen.z) * (0.4 + 0.6 * open) + uMoonLight * (0.45 + 0.35 * dot(n, uMoon)) * open;
      // and light of the sun that wanders from leaf to leaf
      sky += uSunLight * vCard.z * (part == BLOOM ? vec3(0.10) : species == SPRUCE ? vec3(0.05) : vec3(0.21, 0.20, 0.075)) * (0.35 + 0.65 * vLit.a);
      colour = body * (sun + sky) + byLamp(body) * vLit.rgb;
      // a sheen of the sky on leaves that look away; needles have a coat of wax
      float sheen = pow(clamp(1.0 + dot(seen, look), 0.0, 1.0), 3.0);
      colour += (uUp * open * 0.045 + uSunLight * key * pow(max(dot(seen, normalize(uSun - look)), 0.0), 18.0) * 0.045) * (species == SPRUCE ? 0.45 * c.tone * c.twig : 0.25 + sheen);
    }
    if (c.leaf < cover || c.snow > 0.0) {
      // light wanders about between snowy twigs
      vec3 around = daylight(normalize(n + vec3(0.0, 0.0, species == SPRUCE ? 1.1 : 0.5)), 0.8, key * 0.92, 0.42 + 0.58 * vLit.a) + uSunLight * key * 0.10 + vLit.rgb;
      vec3 wood = twigOf(species) * (1.0 - 0.35 * uAir.w) * around;
      colour = mix(wood, colour, smoothstep(0.0, 0.5, c.leaf / max(cover, 1e-3) - 0.25));
      float hides = smoothstep(-0.15, 0.35, flat_.z), own = max(c.leaf, c.wood);
      // round lumps: their edges lean away from the light
      vec3 powder = WHITE * mix(0.70 + 0.34 * smoothstep(0.0, 0.75, c.dome) + 0.16 * (lump.w - 0.5), 0.98, many);
      colour = mix(colour, powder * around, clamp(c.snow * mix((1.0 - own) * (species == SPRUCE ? 1.0 : 0.5), 1.0, hides) / max(max(own, c.snow), 1e-3), 0.0, 1.0));
    }
    // needles leave gaps where leaves do not
    float thin_ = species == SPRUCE ? 1.0 - many : 0.0;
    cover = smoothstep(0.08 + 0.20 * thin_, 0.60 + 0.36 * thin_, cover) * whole;
  }
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(colour * vAir.a + vAir.rgb, soften(cover, vTree.w, grain(gl_FragCoord.xy)));
}
`;

/** What the sun sees of a tree nearby. */
export const TREE_SHADE_VERTEX = /* glsl */ `
${PLACE}
out vec2 vRun;
flat out vec3 vCard;      // part, leaves out, snow
void main() {
  int part = int(aFace.w + 0.5), species = int(aLook.z) / 2;
  float s = sin(aSpot.w), c = cos(aSpot.w);
  mat2 turn = mat2(c, -s, s, c);
  float wide = 0.92 + 0.17 * ask(1.0);
  vec3 p = vec3(turn * (aPlace.xy * vec2(aLook.w, 1.0) * wide), aPlace.z) * aLook.x + aSpot.xyz;
  if (part == STRIP) {
    vec3 d = vec3(turn * (aFace.xy * vec2(aLook.w, 1.0)), aFace.z) / 127.0;
    vec3 side = cross(d, vec3(modelViewMatrix[0][2], modelViewMatrix[1][2], modelViewMatrix[2][2]));
    p += side / max(length(side), 1e-3) * aRun.x * aLook.x;
  }
  vRun = aRun;
  vCard = vec3(float(part), species == SPRUCE ? 2.0 : outOf(uLeaf.a, aMore.x), snowAt(uBlock.z + aSpot.z, 0.5));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const TREE_SHADE_FRAGMENT = /* glsl */ `
in vec2 vRun;
flat in vec3 vCard;
out vec4 fragColour;
${BOUGH}
void main() {
  if (vCard.x > 1.5) {
    // as sharp as a texel of the shadow, 4.5 cm: smaller holes would flicker
    vec4 t = textureLod(uSprays, vRun, 4.0);
    if (max(t.r * smoothstep(0.0, 1.0, vCard.y), t.a * (0.52 + 0.20 * vCard.z)) < 0.34) discard;
  }
  fragColour = vec4(1.0);
}
`;

/** A tree from one of its sides, as masks; with LEAVES the second picture. */
export const TREE_BAKE_VERTEX = /* glsl */ `
precision highp float;
precision highp int;
in vec3 aPlace;
in vec4 aFace;
in vec2 aRun;
in vec4 aMore;
in vec4 aTile;            // the foot in the picture, how large a metre is there
in float aWay;            // which side this is
uniform float uPixel;     // metres
out vec3 vAt;             // to the right, up, towards the eye
out vec3 vNormal;         // the same way round
out vec2 vRun;
flat out vec3 vCard;      // part, light from the sky, cover
${NAMES}
void main() {
  int part = int(aFace.w + 0.5);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (part == BLOOM || part == FRUIT) return;
  vec3 eye = vec3(sin(aWay), cos(aWay), 0.0), right = vec3(-eye.y, eye.x, 0.0);
  vec3 p = aPlace, d = aFace.xyz / 127.0;
  float cover = 1.0;
  if (part == STRIP) {
    vec3 side = cross(d, eye);
    side *= sign(aRun.x) / max(length(side), 1e-3);
    float r = abs(aRun.x), least = uPixel * 0.5;
    cover = min(r / least, 1.0);
    p += side * max(r, least);
    d = normalize(side + eye * 0.42);
  }
  vAt = vec3(dot(p, right), p.z, dot(p, eye));
  vNormal = vec3(dot(d, right), d.z, dot(d, eye));
  vRun = aRun;
  vCard = vec3(float(part), aMore.y, cover);
  gl_Position = vec4(aTile.xy + vAt.xy * aTile.zw, -vAt.z / 20.0, 1.0);
}
`;

export const TREE_BAKE_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
in vec3 vAt;
in vec3 vNormal;
in vec2 vRun;
flat in vec3 vCard;
uniform int uSpecies;
out vec4 fragColour;
${NAMES}
${BOUGH}
void main() {
  if (vAt.y < -0.22) discard; // roots, they would reach into the picture under this one
  float cut = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  int part = int(vCard.x + 0.5);
  vec3 n = normalize(vNormal + vec3(0.0, 0.0, 1e-4));
  if (part != CARD) {
    if (cut > vCard.z) discard;
#ifdef LEAVES
    fragColour = vec4(0.0); // wood that hides the leaves behind it
#else
    float lies = smoothstep(0.24, 0.50, n.y);
    fragColour = vec4(1.0 - lies, lies, n.x * 0.5 + 0.5, vCard.y);
#endif
    return;
  }
  vec3 along = dFdx(vAt), across = dFdy(vAt), face = cross(along, across);
  vec2 stepX = dFdx(vRun), stepY = dFdy(vRun), wide = fwidth(vRun);
  float big = max(dot(face, face), 1e-20), g = max(max(wide.x / uPerMetre.x, wide.y / uPerMetre.y) * 0.75, 1e-4);
  vec3 flat_ = face / sqrt(big);
  if (flat_.z < 0.0) flat_ = -flat_;
  bool green = uSpecies == SPRUCE;
  float pile = green ? 0.017 : 0.0085, high = green ? 0.045 : 0.0095;
  vec3 back = vec3(0.0, -high, high * flat_.y / max(flat_.z, 0.3));
  vec2 below = vRun + stepX * (dot(cross(back, across), face) / big) + stepY * (dot(cross(along, back), face) / big);
#ifdef LEAVES
  Card c = cardAt(vRun, below, 0.0, g, 2.0, 0.0);
  float cover = c.leaf;
#else
  Card c = cardAt(vRun, below, pile, g, green ? 2.0 : 0.0, smoothstep(0.30, 0.80, abs(flat_.y)));
  float cover = max(c.leaf, max(c.wood, c.snow));
#endif
  if (smoothstep(0.08, 0.60, cover) * turned(flat_.z, green) <= cut) discard;
  // every card catches the light in its own way
  n = normalize(n + flat_ * 0.55);
#ifdef LEAVES
  fragColour = vec4(1.0, c.tone, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5);
#else
  float own = max(c.leaf, c.wood);
  float lies = clamp(c.snow * mix((1.0 - own) * (green ? 1.0 : 0.5), 1.0, smoothstep(-0.15, 0.35, flat_.y)) / max(max(own, c.snow), 1e-3), 0.0, 1.0);
  fragColour = vec4(1.0 - lies, lies, n.x * 0.5 + 0.5, vCard.y);
#endif
}
`;

/** Stands the picture of a tree up in front of an eye, or of the sun. */
const BOARD = /* glsl */ `
in vec4 aSpot;            // x, y, z from the anchor, turn
in vec4 aLook;            // size, tone, model, mirrored (-1) or not (1)
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uBlock;
uniform vec4 uTiles[${MODELS}];
uniform vec4 uSizes[${MODELS}];
uniform vec4 uEggs[${MODELS}];
uniform vec2 uTexel;
${NAMES}
float ask(float n) { return fract(aLook.y * 37.7 + n * 0.618); }

struct Board {
  vec3 p;                 // from the foot, metres
  vec2 at;                // what is painted there: to the right, up, metres of the model
  vec4 uv;                // the same in the pictures of the two nearest sides
  float turn;             // from the first to the second of them
};
/** eye = where it is seen from, on the ground; sine and cosine of how high from. */
Board board(vec2 eye, float sine, float cosine) {
  int model = int(aLook.z), row = gl_VertexID >> 1;
  vec4 tile = uTiles[model], size = uSizes[model], egg = uEggs[model];
  // from above a crown is as round as from the side, and a trunk gets shorter
  float q = sqrt(egg.z * egg.z * cosine * cosine + egg.y * egg.y * sine * sine), low = max(egg.x - egg.z, 0.2);
  Board b;
  b.at = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, 0.0) * size.x;
  b.at.y = row == 0 ? -size.w : row == 1 ? low : row == 2 ? min(egg.x + egg.z, size.y) : size.y;
  float y = row == 0 ? -size.w * cosine : egg.x * cosine + q * (b.at.y - egg.x) / egg.z;
  b.p = vec3(vec2(-eye.y, eye.x) * b.at.x * (0.92 + 0.17 * ask(1.0)), y / max(cosine, 0.35)) * aLook.x;
  float s = sin(aSpot.w), c = cos(aSpot.w);
  vec2 own = vec2((c * eye.x - s * eye.y) * aLook.w, s * eye.x + c * eye.y);
  float way = fract(atan(own.x, own.y) / 6.2831853) * 8.0, first = floor(way);
  b.turn = smoothstep(0.25, 0.75, way - first);
  vec2 across = tile.x + (vec2(first, mod(first + 1.0, 8.0)) + 0.5) * tile.z + b.at.x * aLook.w * size.z * uTexel.x;
  float up = tile.y + b.at.y * size.z * uTexel.y;
  b.uv = vec4(across.x, up, across.y, up);
  return b;
}
`;

export const TREE_FAR_VERTEX = /* glsl */ `
${BOARD}
${LEVEL}
${PAST}
uniform float uWrap;
uniform float uPixel;
uniform sampler2D uGlow;
out vec4 vUv;
out vec2 vAt;             // to the right of the axis, over the foot, metres
out vec4 vAir;
out vec4 vLit;            // lamps; how much sun gets past houses and other trees
flat out vec4 vTree;      // tone, lime, snow, how much of the picture is there
flat out vec4 vEgg;       // the crown in metres; level of the picture
flat out vec4 vEye;       // where it is seen from, on the ground; turn from side to side; species
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vec3 foot = uBlock.xyz + aSpot.xyz;
  float size = aLook.x;
  int model = int(aLook.z), species = model / 2;
  float share = smoothstep(0.0, 0.5, gone(foot));
  if (share <= 0.0 || !inWindow(foot.xy)) return;
  vec3 egg = uEggs[model].xyz * size;
  vec2 to = uEye.xy - foot.xy;
  float away = max(length(to), 1e-2), over = uEye.z - foot.z - egg.x, l = length(vec2(away, over));
  Board b = board(to / away, over / l, away / l);
  vec4 mid = modelViewMatrix * vec4(aSpot.xyz + vec3(0.0, 0.0, egg.x), 1.0);
  if (mid.z > 12.0) return;
  vec3 at = foot + b.p;
  vUv = b.uv;
  vAt = b.at * size;
  float lime = species == SPRUCE || foot.z > 1200.0 || ask(3.0) > (species == BIRCH ? 0.4 : 0.86) ? 0.0 : (species == APPLE ? 0.85 : 1.22) + 0.22 * ask(4.0);
  vTree = vec4(aLook.y, lime, snowAt(foot.z, 0.5), share);
  vEgg = vec4(egg, max(log2(l * uPixel * uSizes[model].z / size) - 0.5, 0.0));
  vEye = vec4(to / away, b.turn, float(species));
  vLit = vec4(textureLod(uGlow, foot.xy * uWrap, 0.0).rgb * exp(-max(b.at.y * size - 5.0, 0.0) / 5.5) * uNight * uDim, past(foot, vec3(b.p.xy, b.at.y * size), egg) * cloudShade(foot));
  vec3 none = air(vec3(0.0), at);
  vAir = vec4(none, air(vec3(1.0), at).g - none.g);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aSpot.xyz + b.p, 1.0);
}
`;

export const TREE_FAR_FRAGMENT = /* glsl */ `
in vec4 vUv;
in vec2 vAt;
in vec4 vAir;
in vec4 vLit;
flat in vec4 vTree;
flat in vec4 vEgg;
flat in vec4 vEye;
uniform sampler2D uWood;
uniform sampler2D uLeaves;
precision highp sampler2DArray;
uniform sampler2DArray uCarpets; // leaves and twigs of each species, see CARPETS in treesprays.ts
out vec4 fragColour;
${NAMES}
const vec3 WHITE = vec3(0.70, 0.76, 0.86);
${PAINT}
${EGG}
vec4 from(sampler2D t) {
  if (vEye.z <= 0.01) return textureLod(t, vUv.xy, vEgg.w);
  if (vEye.z >= 0.99) return textureLod(t, vUv.zw, vEgg.w);
  return mix(textureLod(t, vUv.xy, vEgg.w), textureLod(t, vUv.zw, vEgg.w), vEye.z);
}
void main() {
  int species = int(vEye.w + 0.5);
  float full = species == SPRUCE ? 1.0 : uLeaf.a, white = vTree.z;
  vec4 a = from(uWood), b = full > 0.004 ? from(uLeaves) : vec4(0.0);
  float leaf = full > 0.995 ? b.r : 1.0 - pow(max(1.0 - b.r, 1e-3), full);
  float snow = a.g * white * (species == SPRUCE ? 0.80 : 0.96), wood = a.r + a.g * (1.0 - white) * 0.35, bare = wood + snow;
  // the trunk: all wood under the crown, and what stands in the middle of one whose trunk goes up to the top; and thick limbs
  float half_ = max(a.r + a.g, 1e-3), up = (vAt.y - vEgg.x) / vEgg.z, bole = smoothstep(-0.70, -0.98, up) * smoothstep(0.65, 0.45, abs(vAt.x));
  if (species == POPLAR || species == BIRCH) bole = max(bole, smoothstep(0.85, 0.30, up) * smoothstep(1.5, 0.8, abs(vAt.x) / ((species == BIRCH ? 0.10 : 0.16) * (1.1 - up) + 0.04)));
  // on a sharp screen one sees single leaves and twigs, and the pictures are too small for them
  vec2 stepX = dFdx(vAt), stepY = dFdy(vAt);
  float g = max(length(stepX), length(stepY)), seen = smoothstep(0.042, 0.020, g), edge = fwidth(bare);
  // half a cover is mostly blur: back to twigs and gaps
  float speck = texture(uNoise, vAt * 0.80 + vTree.x * 5.0).w - 0.5;
  float gaps = species == SPRUCE ? 0.15 : species == BIRCH ? 0.45 : 0.26;
  float crisp = smoothstep(0.06, 0.94, bare + speck * 2.2 * bare * (1.0 - min(bare, 1.0)));
  float leaves = smoothstep(0.04, 0.90, leaf * (1.0 - gaps * smoothstep(-0.03, -0.14, speck)) + speck * 1.3 * leaf * (1.0 - leaf));
  float order = 0.5, lit = 1.0 + 1.1 * speck, spark = 1.0, deep = 1.0;
  if (seen > 0.0 && leaf + bare > 0.02) {
    const float SCALE = ${(1 / CARPET).toFixed(5)};
    vec3 at = vec3(vAt * SCALE + vTree.x * 7.0, float(species));
    vec4 t = textureGrad(uCarpets, at, stepX * SCALE, stepY * SCALE);
    float own = max(t.r, 1e-3), late = t.b / own, soft = 0.5 * g / ${NEAR.toFixed(3)};
    // where half of the leaves are left, every other one is there and whole; deeper ones close the gaps
    const float COVERED = ${COVERED.toFixed(2)};
    float one = t.r * smoothstep(-0.08, 0.08, leaves / COVERED - late);
    leaves = mix(leaves, max(one, (leaves - COVERED) / (1.0 - COVERED)), seen);
    order = mix(order, late, seen * t.r);
    lit *= mix(1.0, 1.10 * mix(0.45, 0.5 + t.g / own, one), seen);
    spark = mix(1.0, 0.45 + 1.1 * fract(late * 19.0), seen * one);
    // twigs get thicker until they touch; trunks only need a sharp edge
    float line = smoothstep(-soft, soft, t.a - 1.0 + (0.20 + 0.62 * crisp) * crisp) * smoothstep(0.0, 0.12, crisp);
    crisp = mix(crisp, mix(max(line, smoothstep(0.7, 1.0, crisp)), clamp((bare - 0.5) / max(edge, 0.02) + 0.5, 0.0, 1.0), bole), seen);
    // snow lies where the twig is lower than this, dark wood is seen where it is higher
    if (white > 0.0) speck = mix(speck, clamp((t.a - textureGrad(uCarpets, at + vec3(0.0, 0.016 * SCALE, 0.0), stepX * SCALE, stepY * SCALE).a) * 1.2, -0.4, 0.4), seen);
    deep = mix(1.0, 0.52 + 0.70 * t.a, seen * (1.0 - bole));
  }
  leaf = leaves;
  crisp /= max(bare, 1e-3);
  snow *= crisp; wood *= crisp; bare = min(bare * crisp, 1.0);
  float cover = 1.0 - (1.0 - leaf) * (1.0 - bare);
  if (cover < (vTree.w < 1.0 ? 0.03 : 0.124)) discard;

  // which way it looks: to the right, up, to the eye
  bole *= smoothstep(0.7, 0.3, leaf);
  float limb = max(bole, smoothstep(0.60, 0.95, half_) * smoothstep(0.40, 0.75, a.r / half_) * smoothstep(0.7, 0.3, leaf));
  vec2 side = vec2(a.b / half_ * 2.0 - 1.0, clamp(up, -0.8, 0.9) * 0.7 * (1.0 - bole));
  if (b.r > 0.02) side = mix(side, b.ba / b.r * 2.0 - 1.0, smoothstep(0.05, 0.40, leaf));
  side *= min(1.0, 0.98 / max(length(side), 1e-3));
  vec3 eye = vec3(vEye.xy, 0.0), right = vec3(-vEye.y, vEye.x, 0.0);
  // through a thin crown one sees its far side as well, that one looks away
  float through = mix(species == SPRUCE ? 0.32 : mix(species == BIRCH ? 0.12 : 0.22, 0.65, leaf), 1.0, bole);
  vec3 n = right * side.x + vec3(0.0, 0.0, side.y) + eye * sqrt(max(1.0 - dot(side, side), 0.0)) * through;

  // leaves are seen in the front half of the crown, bare twigs deeper in it
  vec3 q = vec3(vAt.x, 0.0, vAt.y - vEgg.x);
  q.y = vEgg.y * sqrt(max(1.0 - dot(q.xz / vEgg.yz, q.xz / vEgg.yz), 0.0)) * mix(0.35, 0.75, leaf) * (1.0 - bole);
  float inside = within(q, vec3(dot(uSun, right), dot(uSun, eye), uSun.z), vEgg.yyz);
  float ao = a.a / half_;
  // from high above the sun finds more gaps
  float key = vLit.a * exp(-inside * (species == SPRUCE ? 0.36 : mix(0.10, 0.27 - 0.12 * smoothstep(0.6, 0.95, uSun.z), full))) * mix(0.62, 1.05, ao) * (species == SPRUCE ? 0.62 : 1.0);
  // the sun meets a crown in patches: handfuls of leaves stand in the shade of others
  key *= mix(1.0, 0.40 + 1.25 * smoothstep(0.18, 0.72, texture(uNoise, vAt * (species == POPLAR ? vec2(0.55, 0.24) : species == SPRUCE ? vec2(0.30, 0.60) : vec2(0.40, 0.36)) + vTree.x * 3.0).z), mix(0.5 - 0.5 * bole, 1.0, full));

  vec3 colour = vec3(0.0), white_ = vec3(0.0);
  if (bare > 0.0) {
    vec3 body = twigOf(species), around = daylight(normalize(n + vec3(0.0, 0.0, species == SPRUCE ? 1.1 : 0.5)), 0.8, key, 0.42 + 0.58 * ao) + uSunLight * key * 0.10 + vLit.rgb;
    white_ = around * WHITE * (species == SPRUCE ? 1.02 : 0.96) * deep;
    if (limb > 0.0) {
      // furrows, and the black scars of a birch
      vec2 k = species == BIRCH ? vec2(0.4, 0.5) : vec2(1.1, 0.15);
      vec4 rough = textureGrad(uNoise, vAt * k + vec2(vTree.x * 7.0, 0.0), stepX * k, stepY * k);
      float dark = rough.w;
      vec3 old = barkOf(species) * (0.40 + 1.10 * dark);
      if (species == BIRCH) {
        old = mix(barkOf(BIRCH), vec3(0.060, 0.054, 0.050), 0.85 * smoothstep(0.66, 0.78, dark));
        old = mix(old, vec3(0.070, 0.064, 0.057), smoothstep(0.30, 0.62, smoothstep(1.5, 0.1, vAt.y + (textureLod(uNoise, vec2(vAt.x * 0.5, 0.3) + vTree.x, 2.0).z - 0.5) * 2.6)));
      }
      // lime comes off in flakes
      if (vTree.y > 0.0) old = mix(old, vec3(0.54, 0.53, 0.495), bole * smoothstep(0.06, -0.06, vAt.y - vTree.y - (dark - 0.5) * 0.3) * smoothstep(0.08, 0.34, dark + (rough.z - 0.40) * 0.9));
      body = mix(body, old, species == BIRCH ? bole : limb);
      // it has its own shade, twigs are lit from everywhere
      around = mix(around, daylight(normalize(n), 0.9, key, 0.05 + 0.90 * ao) + vLit.rgb * 0.8, limb);
    }
    float lies = max(snow / bare * (species == ELM ? 0.88 : species == BIRCH ? 0.93 : 1.0), white * bole * smoothstep(0.18, 0.06, vAt.y));
    colour = mix(around * body * (1.0 - 0.35 * uAir.w), white_, clamp(lies + speck * 4.4 * lies * (1.0 - lies) * white * (1.0 - limb), 0.0, 1.0));
  }
  if (leaf > 0.0) {
    float tone = b.g / max(b.r, 1e-3) * lit;
    vec3 body = leafOf(species, vTree.x, order) * (0.10 + 1.30 * tone) * (species == OAK ? 1.24 : species == SPRUCE ? 0.60 : species == APPLE ? 1.0 : 1.17);
    // half of the leaves show their lit side, more of them when the sun stands behind the eye
    float same = 0.5 + 0.5 * dot(uSun, eye);
    vec3 sun = uSunLight * key * spark * (0.62 + 0.38 * dot(n, uSun)) * 0.76 * mix(species == SPRUCE ? vec3(0.35) : vec3(0.92, 0.88, 0.42), vec3(1.0), same);
    float open = 0.16 + 0.84 * ao;
    vec3 sky = uUp * open * (0.62 + 0.20 * n.z) * (species == SPRUCE ? vec3(1.15, 1.05, 0.80) : mix(vec3(1.45, 1.22, 0.55), vec3(1.05, 1.02, 0.85), ao)) + uDown * (0.42 - 0.20 * n.z) * (0.4 + 0.6 * open) + uMoonLight * (0.45 + 0.35 * dot(n, uMoon)) * open;
    sky += uSunLight * vLit.a * (species == SPRUCE ? vec3(0.05) : vec3(0.21, 0.20, 0.075)) * (0.35 + 0.65 * ao);
    if (species == APPLE) body = mix(body, vec3(0.70, 0.54, 0.57) * (0.4 + 0.8 * tone), uLeaf2.a * 0.22);
    // the sheen of the sky on some of them, as nearby
    vec3 green = body * (sun + sky) + byLamp(body) * vLit.rgb + (uUp * open * 0.018 + uSunLight * key * 0.0022) * float(species != SPRUCE);
    // leaves hide the wood behind them, snow lies on the needles
    colour = species == SPRUCE ? mix(green, white_, clamp(snow / max(cover, 1e-3), 0.0, 1.0)) : mix(colour, green, leaf / cover);
  }
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(colour * vAir.a + vAir.rgb, soften(cover, vTree.w, grain(gl_FragCoord.xy)));
}
`;

/** The same boards turned to the sun: shadows of trees that stand farther off. */
export const TREE_BOARD_VERTEX = /* glsl */ `
${BOARD}
out vec2 vUv;
flat out vec2 vKind;      // evergreen, level of the picture
void main() {
  float l = max(length(uSun.xy), 1e-3);
  Board b = board(uSun.xy / l, uSun.z, l);
  vUv = b.turn < 0.5 ? b.uv.xy : b.uv.zw;
  int model = int(aLook.z);
  // texels of the picture on one of the shadow
  vKind = vec2(float(model / 2 == SPRUCE), max(log2(abs(2.0 / (projectionMatrix[0][0] * 2048.0)) * uSizes[model].z), 0.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aSpot.xyz + b.p, 1.0);
}
`;
export const TREE_BOARD_FRAGMENT = /* glsl */ `
in vec2 vUv;
flat in vec2 vKind;
uniform sampler2D uWood;
uniform sampler2D uLeaves;
out vec4 fragColour;
void main() {
  vec4 a = textureLod(uWood, vUv, vKind.y);
  float full = vKind.x > 0.5 ? 1.0 : uLeaf.a;
  float cover = max(a.r + a.g, full > 0.004 ? textureLod(uLeaves, vUv, vKind.y).r * min(full * 1.2, 1.0) : 0.0);
  // more leaves than one picture shows stand in the way, and few gaps go right through
  if (cover * 1.25 < 0.15 + 0.7 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
  fragColour = vec4(1.0);
}
`;
