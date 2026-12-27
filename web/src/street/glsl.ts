/** Shaders for the neighbourhood of somebody who walks. They stand on HEAD from city/glsl.ts. */
import { LAND } from '../city/glsl.ts';
import { LAYER_CODE } from './bake.ts';
import { ARYK, SPAN, WALL_SPAN } from './block.ts';

/** What every surface of the street can ask for: materials, lamps, shadows. */
export const STREET = /* glsl */ `
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform sampler2DArray uStuff;  // colour, height
uniform sampler2DArray uRelief; // slope, hollows, height
uniform sampler2D uPlace;       // edge of the road, edge of the path, wall, green
uniform sampler2D uGlow;        // light of lamps and shop windows, square roots
uniform float uWrap;            // 1 / width of the window: the textures wrap around
uniform sampler2DShadow uShadowNear;
uniform sampler2DShadow uShadowFar;
uniform mat4 uShadowNearAt;
uniform mat4 uShadowFarAt;
uniform vec4 uShadowBox;        // size of a texel near and far (m), 1 = there are shadows, 1 / texels
${LAYER_CODE}

// How the place changes from pixel to pixel: worked out once, because inside of a branch nobody can.
vec2 gStepX, gStepY;
void steps(vec2 p) { gStepX = dFdx(p); gStepY = dFdy(p); }
vec3 stuff(float layer, float size, vec2 p) { return textureGrad(uStuff, vec3(p / size, layer), gStepX / size, gStepY / size).rgb * 2.0; }
/** Slope x, y, light in the hollows, height. */
vec4 relief(float layer, float size, vec2 p) { vec4 t = textureGrad(uRelief, vec3(p / size, layer), gStepX / size, gStepY / size); return vec4((t.xy - 0.5) * 2.0, t.zw); }

/** Taps of four texels each, weighed so that together they are one even tent (Castano, "Shadow mapping summary", 2013): 5 texels wide from nine taps, 3 from four where the map is coarse anyway. Noise instead of them draws hatches on snow. */
float shadowIn(sampler2DShadow map, vec3 q) {
  vec2 at = q.xy / uShadowBox.w + 0.5, base = floor(at), s = at - base;
  base -= 0.5;
#define TAP(x, y) texture(map, vec3((base + vec2(x, y)) * uShadowBox.w, q.z))
  if (uShadowBox.w > 0.0007) {
    vec2 a = 3.0 - 2.0 * s, b = 1.0 + 2.0 * s, u = (2.0 - s) / a - 1.0, v = s / b + 1.0;
    return (a.y * (a.x * TAP(u.x, u.y) + b.x * TAP(v.x, u.y)) + b.y * (a.x * TAP(u.x, v.y) + b.x * TAP(v.x, v.y))) / 16.0;
  }
  vec2 a = 4.0 - 3.0 * s, c = 1.0 + 3.0 * s, u = (3.0 - 2.0 * s) / a - 2.0, v = (3.0 + s) / 7.0, w = s / c + 2.0;
  return (a.y * (a.x * TAP(u.x, u.y) + 7.0 * TAP(v.x, u.y) + c.x * TAP(w.x, u.y))
    + 7.0 * (a.x * TAP(u.x, v.y) + 7.0 * TAP(v.x, v.y) + c.x * TAP(w.x, v.y))
    + c.y * (a.x * TAP(u.x, w.y) + 7.0 * TAP(v.x, w.y) + c.x * TAP(w.x, w.y))) / 144.0;
#undef TAP
}
/** How much of the sun reaches a point, 0..1. */
float shadowAt(vec3 p, vec3 n) {
  if (uShadowBox.z < 0.5) return 1.0;
  vec3 q = (uShadowNearAt * vec4(p + n * uShadowBox.x * 1.6, 1.0)).xyz;
  vec2 e = abs(q.xy - 0.5);
  float in_ = smoothstep(0.49, 0.42, max(e.x, e.y));
  float s = in_ > 0.0 && q.z < 1.0 ? shadowIn(uShadowNear, q) : 1.0;
  if (in_ < 1.0) {
    q = (uShadowFarAt * vec4(p + n * uShadowBox.y * 1.6, 1.0)).xyz;
    e = abs(q.xy - 0.5);
    float f = smoothstep(0.49, 0.44, max(e.x, e.y));
    s = mix(f > 0.0 && q.z < 1.0 ? mix(1.0, shadowIn(uShadowFar, q), f) : 1.0, s, in_);
  }
  return s;
}
/** Light of the street lamps on something \`up\` metres over the ground, at a place in the maps of the window. */
vec3 lampsAt(vec2 uv, float up) { return textureLod(uGlow, uv, 0.0).rgb * exp(-max(up, 0.0) / 6.0) * uNight * uDim; }
/** Dark where walls are near. */
float corner(float wall) { return mix(0.45, 1.0, smoothstep(0.0, 0.42, wall)); }
`;

export const YARD_VERTEX = /* glsl */ `
in vec4 aHeight;          // height over the corner of the block, slope east, slope north, how much higher the map draws it
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uBlock;      // corner x, y, z; side of a square
uniform float uRow;       // nodes in a row
uniform float uWrap;
uniform vec4 uSlot;
out vec3 vPos;
out vec2 vSlope;
out vec4 vAt;             // place in the maps of the window, place in the materials
void main() {
  float i = float(gl_VertexID);
  vec3 p = vec3(mod(i, uRow) * uBlock.w, floor(i / uRow) * uBlock.w, aHeight.x);
  vPos = uBlock.xyz + p;
  // the last metres before the rim of the window climb to the coarser ground of the map, else one could look through between the two
  vec2 rim = min(vPos.xy - uWindow.xy, uWindow.zw - vPos.xy);
  p.z += (aHeight.w + 0.15 * min(abs(aHeight.w), 2.0)) * (1.0 - smoothstep(0.0, 34.0, min(rim.x, rim.y)));
  vPos.z = uBlock.z + p.z;
  vSlope = aHeight.yz;
  vAt = vec4(uSlot.xy + p.xy * uWrap, uSlot.zw + p.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const YARD_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec2 vSlope;
in vec4 vAt;
uniform sampler2D uKind;  // bare earth, paving stones, aryk, flowers
uniform sampler2D uTint;  // paint on the ground and how much of it
out vec4 fragColour;
${LAND}
${STREET}

void main() {
  vec2 p = vPos.xy;       // on the map, for everything broad
  vec2 m = vAt.zw;        // from a corner nearby, for everything fine
  vec2 uv = vAt.xy;
  steps(m);
  vec4 s = texture(uPlace, uv);
  vec4 k = texture(uKind, uv);
  vec4 t = texture(uTint, uv);
  float road = (s.r * 2.0 - 1.0) * ${SPAN.toFixed(1)};
  float walk = (s.g * 2.0 - 1.0) * ${SPAN.toFixed(1)};
  float wall = s.b * ${WALL_SPAN.toFixed(1)};
  // across the tracks of a ski run: an angle, and how many metres of them lie in a pixel
  vec2 comb_ = t.rg * 2.0 - 1.0;
  vec4 turned = vec4(dFdx(t.rg), dFdy(t.rg)) * 2.0;
  float combed = (abs(comb_.y * turned.x - comb_.x * turned.y) + abs(comb_.y * turned.z - comb_.x * turned.w)) / max(dot(comb_, comb_), 0.1) * 0.7958;
  float softRoad = max(fwidth(road), 0.012), softWalk = max(fwidth(walk), 0.012), softWall = max(fwidth(wall), 0.012);
  // open water, or an aryk beside the road
  if (k.b > 0.75 || (k.b < 0.25 && road < -${ARYK[0].toFixed(2)} && road > -${ARYK[1].toFixed(2)})) discard;

  vec3 way = vPos - uEye;
  float far = length(way);
  vec3 look = way / max(far, 1e-3);
  vec4 n1 = texture(uNoise, p / 31.0);
  vec4 n2 = texture(uNoise, p / 7.3 + 0.4);
  // in the mountains nobody mows
  float tame = 1.0 - smoothstep(1120.0, 1300.0, vPos.z) * (1.0 - smoothstep(-1.0, 0.4, max(road, walk)));
  float beyond = smoothstep(140.0, 290.0, far);
  Land l = Land(vec3(0.1), normalize(vec3(-vSlope, 1.0)), 0.0, 0.0, n1);
  if (beyond > 0.0 || tame < 1.0) {
    vec4 land = mapAt(p);
    if (land.b > 0.1) land.b *= beyond; // the water of the map is painted wider than it is
    l = landAt(vPos, vSlope, land);
  }
  float close = 1.0 - smoothstep(14.0, 60.0, far);

  // ---- what grows here
  float lush = smoothstep(0.34, 0.60, s.a + (n1.z - 0.5) * 0.75 + (n2.w - 0.5) * 0.35);
  vec3 green = lawnGreen();
  vec3 grass = mix(uGrass.rgb * 0.95, green, uLeaf.a * (0.45 + 0.55 * s.a) * (1.0 - uMeadow.w * 0.15)) * (0.80 + 0.45 * n1.w);
  vec3 soil = vec3(0.150, 0.122, 0.092) * (0.8 + 0.45 * n2.z);
  vec4 g1 = relief(GRASS, GRASS_M, m), e1 = relief(SOIL, SOIL_M, m);
  vec3 earth = stuff(SOIL, SOIL_M, m), turf = stuff(GRASS, GRASS_M, m);
  float blades = smoothstep(-0.25, 0.25, lush - 0.5 + (g1.w - e1.w) * 0.8 * close);
  vec3 body = mix(soil * earth, grass * mix(vec3(1.0), turf, 0.45 + 0.55 * close), blades);
  vec4 bump = mix(e1, g1 * vec4(1.3, 1.3, 1.0, 1.0), blades);
  // flowers: tulips in spring, petunias in summer
  if (k.a > 0.02) {
    vec4 f = textureGrad(uNoise, m / 0.55172, gStepX / 0.55172, gStepY / 0.55172);
    vec3 petals = mix(mix(vec3(0.62, 0.045, 0.035), vec3(0.72, 0.42, 0.03), step(0.5, n2.z)), vec3(0.60, 0.10, 0.28), step(0.62, n1.w));
    body = mix(body, mix(green * 0.8, petals, smoothstep(0.42, 0.62, f.w) * uLeaf.a * (1.0 - uMeadow.w * 0.7)), smoothstep(0.3, 0.6, k.a));
  }
  // leaves lie where trees stand
  if (uMeadow.w > 0.01) {
    float fallen = uMeadow.w * smoothstep(0.46, 0.86, s.a * 0.75 + n2.w * 0.5) * smoothstep(0.25, 0.55, relief(LITTER, LITTER_M, m + 0.7).w + n1.z * 0.4);
    body = mix(body, mix(uLeaf.rgb, uLeaf2.rgb, step(0.55, n2.z)) * 1.1 * stuff(LITTER, LITTER_M, m + 0.7), fallen);
  }
  if (tame < 1.0) body = mix(l.body * mix(vec3(1.0), mix(turf, vec3(1.0), l.snow) * 1.05, close), body, tame);
  float gloss = 0.0;

  // ---- the strip of concrete along a house
  vec4 c1 = relief(CONCRETE, CONCRETE_M, m);
  vec3 cement = stuff(CONCRETE, CONCRETE_M, m);
  float strip = (1.0 - smoothstep(0.85 - softWall, 0.85 + softWall, wall)) * step(0.02, wall) * tame * step(s.b, 0.98);
  body = mix(body, vec3(0.255, 0.245, 0.228) * cement, strip);
  bump = mix(bump, c1, strip);

  // ---- courts and playgrounds; a ski run is written into the same texture without any paint, see block.ts
  float run = t.b * step(t.a, 0.01);
  if (t.a > 0.01) {
    body = mix(body, t.rgb * t.rgb * (0.82 + 0.3 * n2.w) * cement, t.a);
    bump = mix(bump, c1 * vec4(0.5, 0.5, 1.0, 1.0), t.a);
  }

  // ---- paths
  float rough = k.r * ((n2.w - 0.5) * 0.9 + (g1.w - 0.4) * 0.35 * close);
  float path = smoothstep(-softWalk, softWalk, walk + rough);
  if (path > 0.0) {
    float laid = step(0.5, k.g);
    vec4 pr = laid > 0.5 ? relief(PAVERS, PAVERS_M, m) : relief(ASPHALT, ASPHALT_M, m);
    float red = step(0.5, fract(floor(p.x / 250.0) * 0.37 + floor(p.y / 250.0) * 0.61));
    vec3 top = laid > 0.5 ? mix(vec3(0.300, 0.285, 0.262), vec3(0.330, 0.215, 0.170), red * 0.75) * stuff(PAVERS, PAVERS_M, m) : vec3(0.205, 0.198, 0.190) * stuff(ASPHALT, ASPHALT_M, m);
    top = mix(top, soil * 1.15 * earth, k.r) * (0.84 + 0.30 * n1.w);
    // the border stone
    float rim = (1.0 - k.r) * (1.0 - smoothstep(0.075, 0.075 + softWalk, walk)) * smoothstep(-softWalk, softWalk, walk);
    top = mix(top, vec3(0.33, 0.32, 0.30), rim * (1.0 - smoothstep(40.0, 90.0, far)));
    body = mix(body, top, path);
    bump = mix(bump, mix(pr, e1, k.r), path);
  }

  // ---- the road
  float tar = smoothstep(-softRoad, softRoad, road + rough * 0.6);
  if (tar > 0.0) {
    vec3 top = vec3(0.112, 0.112, 0.116) * mix(stuff(ASPHALT, ASPHALT_M, m), vec3(0.9), smoothstep(30.0, 120.0, far));
    // patches of newer tar, dust along the kerb
    vec4 q = textureLod(uNoise, p / 57.0 + 0.2, 0.0);
    top *= 1.0 - 0.32 * smoothstep(0.60, 0.62, q.z) * step(0.5, n1.w) + 0.25 * (n1.z - 0.5);
    top = mix(top, vec3(0.185, 0.172, 0.150), (1.0 - smoothstep(0.1, 0.9, road + n2.w * 0.5)) * 0.55);
    body = mix(body, mix(top, soil * 1.25 * earth, k.r), tar);
    bump = mix(bump, mix(relief(ASPHALT, ASPHALT_M, m), e1, k.r), tar);
    gloss = 0.05 * tar;
  }

  // ---- snow: whole on the lawns, trodden on the paths, heaps along the kerb
  float white = mix(l.snow, snowAt(vPos.z, 0.42 + 0.3 * n1.z), tame);
  // the wind bares the slopes here and there, but never a run
  white = max(white, run * snowAt(vPos.z, 0.72));
  if (white > 0.0) {
    vec4 sr = relief(POWDER, POWDER_M, m);
    // a path that crosses a run lies under it
    float swept = max(path * 0.52, tar * smoothstep(0.35, 1.5, road + (n2.z - 0.5) * 0.9)) * (1.0 - run);
    float lies = white * smoothstep(-0.12, 0.12, 0.80 - swept * 1.25 + (sr.w - 0.5) * 0.35 + (n2.w - 0.5) * 0.55);
    vec3 snow = mix(vec3(0.70, 0.76, 0.85), vec3(0.40, 0.40, 0.41), clamp(max(path * 0.55, tar * 0.85) + (n1.w - 0.5) * 0.3, 0.0, 1.0)) * stuff(POWDER, POWDER_M, m) * 1.02;
    if (run > 0.01) {
      // rolled every night and combed lengthwise; by noon skis have scraped it down to something bluish here and there
      float over = atan(comb_.x, abs(comb_.y) < 1e-4 ? 1e-4 : comb_.y) * 0.7958;
      float worn = smoothstep(0.46, 0.66, n1.z * 0.55 + n2.w * 0.45);
      float comb = sin(over * 57.0) * (1.0 - smoothstep(0.012, 0.045, combed)) * (1.0 - worn);
      float seam = smoothstep(2.26, 2.40, abs(over)) * (1.0 - smoothstep(0.25, 1.1, combed));
      vec3 firm = mix(vec3(0.74, 0.80, 0.89), vec3(0.60, 0.70, 0.84), worn * 0.7) * (1.0 + 0.13 * comb + 0.14 * seam);
      snow = mix(snow, firm, run * 0.85);
      sr = mix(sr, vec4(0.0, 0.0, 1.0, 0.5), run * 0.8);
    }
    body = mix(body, snow, lies);
    bump = mix(bump, sr * vec4(0.7, 0.7, 1.0, 1.0), lies);
    gloss *= 1.0 - lies;
  }

  // ---- rain
  float hard = max(tar, path);
  float wet = uAir.w * (1.0 - 0.5 * white);
  float pool = wet * smoothstep(0.52, 0.66, n1.z * 0.6 + n2.z * 0.4 + 0.12 * hard - 0.18 * (1.0 - hard));
  body *= 1.0 - 0.42 * wet;

  // ---- light
  float detail = 1.0 - smoothstep(20.0, 90.0, far);
  vec3 n = normalize(mix(l.n, normalize(vec3(-vSlope, 1.0)), tame) + vec3(bump.xy * detail * (1.0 - pool) * 0.85, 0.0));
  float open = corner(s.b) * mix(1.0, 0.55 + 0.45 * bump.z, detail) * (1.0 - 0.18 * l.dense);
  float key = shadowAt(vPos, vec3(0.0, 0.0, 1.0)) * cloudShade(vPos);
  // far away the ground of the map takes over, so that nobody sees where the window ends
  body = mix(body, mix(l.body, body, 0.35 + 0.65 * hard), beyond * tame);
  vec3 lamps = lampsAt(uv, 0.0);
  vec3 colour = body * daylight(n, 0.9, key, open) + body * lamps;
  vec3 half_ = normalize(uSun - look);
  float facing = max(dot(n, half_), 0.0);
  colour += uSunLight * key * (pow(facing, 40.0) * gloss + wet * pow(facing, 160.0) * 0.5);
  if (wet > 0.0) {
    vec2 ripple = (textureLod(uNoise, m / 1.71429 + uTime * vec2(0.13, 0.09), 0.0).xy - 0.5) * 0.05 * uAir.w;
    // where drops have fallen: a spark at first, then a ring that grows
    float falls = uStorm.x * (1.0 - smoothstep(7.0, 22.0, far)) * hard;
    vec3 spark = vec3(0.0);
    if (falls > 0.0) {
      for (int i = 0; i < 2; i++) {
        vec2 q = m * (i == 0 ? 4.3 : 6.1) + float(i) * 9.7, cell = floor(q);
        float r0 = hash(cell + float(i) * 311.0), r1 = hash(cell.yx + 77.0 + float(i) * 13.0);
        float beat = uTime * (1.1 + 0.7 * r1) + r0 * 7.0, age = fract(beat), turn = hash(cell + floor(beat) * 7.0);
        vec2 d = q - cell - 0.5 - (vec2(r1, turn) - 0.5) * 0.5;
        float away = length(d), ring = away - age * 0.42;
        ripple += d / max(away, 1e-3) * sin(ring * 48.0) * exp(-abs(ring) * 17.0) * (1.0 - age) * (1.0 - age) * 0.55 * falls * pool;
        spark += (1.0 - smoothstep(0.02, 0.10, away)) * (1.0 - smoothstep(0.0, 0.16, age)) * step(turn, uStorm.x);
      }
    }
    vec3 up = reflect(look, normalize(vec3(bump.xy * 0.12 * (1.0 - pool) + ripple, 1.0)));
    float f = 0.02 + 0.98 * pow(clamp(1.0 + look.z, 0.0, 1.0), 5.0);
    float mirror = mix(0.45 * hard * wet, 1.0, pool);
    // the lamps hang 8 m over the street: a wet road shows them where the mirrored look meets them, as long bright lanes
    vec3 lane = lampsAt(uv + up.xy / max(abs(up.z), 0.12) * 8.0 * uWrap, 0.0);
    lane *= lane / (lane + 0.45) * 1.9 * (1.0 - smoothstep(60.0, 160.0, far));
    colour = mix(colour, skyColour(vec3(up.xy, abs(up.z))) + lane, f * mirror);
    colour += spark * falls * (uUp * 0.30 + lamps * 0.12);
  }
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

/** One lamp in the map of street light: x, y, reach in metres; colour. The map wraps around, so every lamp is painted nine times. */
export const GLOW_VERTEX = /* glsl */ `
precision highp float;
in vec4 aLamp;            // x, y, reach, power
in vec3 aColour;
uniform float uWrap;
out vec2 vAt;
out vec3 vColour;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  int copy = gl_InstanceID % 9;
  vec2 shift = vec2(float(copy % 3), float(copy / 3)) - 1.0;
  vec2 at = fract(aLamp.xy * uWrap) + shift + c * aLamp.z * uWrap;
  vAt = c;
  vColour = aColour * aLamp.w;
  gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}
`;
export const GLOW_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vAt;
in vec3 vColour;
out vec4 fragColour;
void main() {
  float d = length(vAt);
  float f = max(1.0 - d, 0.0);
  // a lamp nine metres up: bright under it, then with the third power of the distance
  float e = f * f * (0.35 + 0.65 * pow(1.0 + d * d * 6.0, -1.5));
  fragColour = vec4(vColour * e, 1.0);
}
`;
