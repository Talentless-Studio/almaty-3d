/** Shader code shared by everything that is drawn: air, smog, sky, light, noise. */

export const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;

uniform vec3 uEye;
uniform float uTime;
uniform float uNight;     // 1 night, 0 day
uniform vec2 uSmog;       // amount, how far north the wind has pushed its edge (m)
uniform float uDim;       // 1 = everything as usual, near 0 = only the chosen house is lit
uniform vec3 uMoon;
uniform vec3 uSun;
uniform sampler2D uMap;   // painted from above: green, shadows of the buildings, water, street light
uniform vec4 uMapBox;     // west, south, 1 / width
uniform sampler2D uNear;  // the same for the neighbourhood of the camera, sharper
uniform vec4 uNearBox;
uniform sampler2D uNoise; // tileable: gradient x, gradient y, value, fine value

const vec3 LAMP = vec3(1.0, 0.53, 0.20);
const vec3 LAMP_WHITE = vec3(1.0, 0.71, 0.41);

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n * 2246822519u >> 8) / 16777215.0;
}

vec4 mapAt(vec2 p) {
  vec2 q = (p - uNearBox.xy) * uNearBox.z;
  vec4 far = texture(uMap, (p - uMapBox.xy) * uMapBox.z);
  vec2 e = abs(q - 0.5);
  float inside = 1.0 - smoothstep(0.42, 0.49, max(e.x, e.y));
  return inside > 0.0 && uNearBox.z > 0.0 ? mix(far, texture(uNear, q), inside) : far;
}

vec3 skyColour(vec3 d) {
  float h = clamp(d.z, 0.0, 1.0);
  vec3 night = mix(vec3(0.0011, 0.0022, 0.0082), vec3(0.0042, 0.0092, 0.0280), exp(-h * 4.2));
  night = mix(night, vec3(0.0110, 0.0180, 0.0385), exp(-h * 13.0));
  // the last of the dusk behind the western ridges
  float west = max(dot(d.xy, vec2(-0.94, -0.34)), 0.0);
  night += vec3(0.034, 0.013, 0.014) * west * west * west * exp(-h * 9.0);

  float toSun = max(dot(d, uSun), 0.0);
  vec3 day = mix(vec3(0.085, 0.215, 0.56), vec3(0.34, 0.55, 0.88), exp(-h * 3.0));
  day = mix(day, vec3(0.80, 0.88, 0.98), exp(-h * 9.0));
  day += vec3(1.0, 0.66, 0.36) * (pow(toSun, 5.0) * 0.30 + pow(toSun, 60.0) * 0.55) * (0.30 + exp(-h * 5.0));
  return mix(day, night, uNight);
}

/** Integral of exp(-z / size) between two heights, per metre of the way. */
float thin(float a, float b, float size) {
  float d = b - a;
  return abs(d) < 0.5 ? exp(-a / size) : (exp(-a / size) - exp(-b / size)) * size / d;
}

const float SMOG_SOFT = 38.0;
float smogUnder(float z) { return z < 0.0 ? z : SMOG_SOFT * (1.0 - exp(-z / SMOG_SOFT)); }

/** What the air leaves of a colour seen from the eye. */
vec3 air(vec3 colour, vec3 p) {
  vec3 way = p - uEye;
  float len = length(way);
  vec3 dir = way / max(len, 1e-3);
  float clean = mix(2.1e-5, 2.5e-5, uNight);
  float depth = len * clean * thin(uEye.z - 650.0, p.z - 650.0, 900.0);
  vec3 haze = skyColour(vec3(dir.xy, 0.012));
  haze += LAMP * textureLod(uMap, (p.xy - uMapBox.xy) * uMapBox.z, 6.0).a * 0.050 * uNight * uDim;
  colour = mix(haze, colour, exp(-depth));

  if (uSmog.x > 0.001) {
    // the lid of the inversion, about 100 m above Republic Square, gently waving
    float down = uEye.z > 1000.0 && p.z < 990.0 ? (uEye.z - 985.0) / (uEye.z - p.z) : 0.0;
    vec2 at = uEye.xy + way.xy * down;
    vec4 n = texture(uNoise, at / 5200.0 + vec2(uTime * 0.0011, uTime * 0.0004));
    vec4 m = texture(uNoise, at / 1500.0 - vec2(uTime * 0.0021, 0.0));
    float lid = 975.0 + (n.z - 0.5) * 95.0 + (m.z - 0.5) * 34.0;
    float a = uEye.z - lid;
    float b = p.z - lid;
    float mean = abs(b - a) < 0.5 ? (a < 0.0 ? 1.0 : exp(-a / SMOG_SOFT)) : (smogUnder(b) - smogUnder(a)) / (b - a);
    // the wind comes down from the mountains and pushes the smog north
    float here = smoothstep(uSmog.y - 2600.0, uSmog.y + 1200.0, at.y + (n.w - 0.5) * 3000.0);
    float thick = 1.0 - exp(-len * mean * 0.0046 * uSmog.x * here * (0.72 + 0.56 * m.z));
    float glow = textureLod(uMap, (at - uMapBox.xy) * uMapBox.z, 5.0).a;
    vec3 dark = vec3(0.021, 0.021, 0.027) + LAMP * glow * 0.20 * (0.55 + 0.9 * n.z);
    vec3 light = mix(vec3(0.46, 0.41, 0.35), vec3(0.70, 0.60, 0.47), clamp(0.5 + 0.5 * dot(dir, uSun), 0.0, 1.0)) * (0.80 + 0.35 * n.z);
    colour = mix(colour, mix(light, dark, uNight) * mix(1.0, uDim, uNight * 0.75), thick);
  }
  return colour;
}

/** Trampled snow, cars, bare trees: the city floor is darker than the fields. */
vec3 cityFloor() { return mix(vec3(0.50, 0.52, 0.55), vec3(0.185, 0.190, 0.215), uNight); }
float cityAt(vec2 p, float street) { return smoothstep(0.03, 0.42, textureLod(uMap, (p - uMapBox.xy) * uMapBox.z, 2.5).g + street * 0.8) * 0.88; }

/** Light of the sky, the moon and the sun on a plain surface. */
vec3 daylight(vec3 n, float moonShade, float sunShade, float open) {
  float up = 0.5 + 0.5 * n.z;
  vec3 night = vec3(0.082, 0.122, 0.232) * max(dot(n, uMoon), 0.0) * moonShade + vec3(0.0052, 0.0084, 0.0190) * up * open;
  vec3 day = vec3(4.10, 3.42, 2.62) * max(dot(n, uSun), 0.0) * sunShade + vec3(0.30, 0.44, 0.74) * up * open + vec3(0.26, 0.24, 0.23) * (1.0 - up);
  return mix(day, night, uNight);
}
`;

export const GROUND_VERTEX = /* glsl */ `
in vec4 aNode;
uniform vec4 uGrid;       // west, south, step
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
out vec3 vPos;
out float vOpen;
void main() {
  vPos = vec3(uGrid.xy + aNode.xy * uGrid.z, aNode.z * 0.5);
  vOpen = aNode.w / 65535.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

export const GROUND_FRAGMENT = /* glsl */ `
in vec3 vPos;
in float vOpen;
uniform sampler2D uLight;
uniform vec4 uGrid;
uniform float uReach;
out vec4 fragColour;

void main() {
  vec2 uv = ((vPos.xy - uGrid.xy) / uGrid.z + 0.5) / uGrid.w;
  vec4 light = texture(uLight, uv);
  vec2 slope = light.xy * 2.0 - 1.0;
  slope = slope * abs(slope) * 4.0;
  vec4 broad = texture(uNoise, vPos.xy / 1700.0);
  vec4 mid = texture(uNoise, vPos.xy / 430.0 + 0.37);
  vec4 fine = texture(uNoise, vPos.xy / 120.0 + 0.71);
  float steep = length(slope);
  // the grid is 64 m wide; ribs and gullies smaller than that are made up
  float rough = smoothstep(0.10, 0.65, steep);
  vec2 ribs = (broad.xy - 0.5) * 0.95 + (mid.xy - 0.5) * 0.85 + (fine.xy - 0.5) * 0.45;
  vec3 n = normalize(vec3(-slope - ribs * rough, 1.0));

  vec4 land = mapAt(vPos.xy);
  float height = vPos.z + (broad.z - 0.5) * 420.0 + (mid.z - 0.5) * 160.0;

  float rock = smoothstep(0.62, 0.86, steep + (mid.z - 0.5) * 0.75 + (fine.z - 0.5) * 0.35);
  vec3 snow = mix(vec3(0.66, 0.73, 0.84), vec3(0.80, 0.85, 0.92), broad.w);
  vec3 body = mix(snow, vec3(0.115, 0.115, 0.130), rock * 0.92);
  // spruce: where the map says wood, and on the slopes between 1500 and 2800 m that nobody has mapped yet
  float belt = smoothstep(1330.0, 1700.0, height) * (1.0 - smoothstep(2450.0, 2820.0, height)) * smoothstep(-0.10, 0.34, -slope.y + (mid.z - 0.5) * 0.7);
  float wood = max(land.r, belt * step(1200.0, vPos.z)) * smoothstep(0.30, 0.55, fine.w * 0.6 + mid.w * 0.4 + land.r * 0.22);
  float trees = smoothstep(uReach, uReach * 0.6, distance(vPos.xy, uEye.xy));
  float litter = (0.35 + 0.45 * fine.z) * smoothstep(0.1, 0.6, land.r);
  body = mix(body, vec3(0.022, 0.034, 0.036), mix(wood * mix(0.78, 0.90, uNight), litter * 0.55, trees));
  float dense = textureLod(uMap, (vPos.xy - uMapBox.xy) * uMapBox.z, 2.5).g;
  body = mix(body, cityFloor() * (0.75 + 0.5 * fine.w), cityAt(vPos.xy, land.a) * (1.0 - land.r * 0.7));
  body = mix(body, vec3(0.055, 0.085, 0.115), land.b);

  float open = vOpen * (1.0 - 0.22 * land.g - 0.20 * dense);
  vec3 colour = body * daylight(n, light.z * (1.0 - land.g), light.w * (1.0 - land.g), open);
  // street light lying on the snow
  float street = land.a * land.a * 0.55 + land.a * 0.10;
  colour += body * LAMP * street * 1.55 * uNight * uDim;
  // yards are lit by the windows around them
  float yard = textureLod(uMap, (vPos.xy - uMapBox.xy) * uMapBox.z, 1.6).g;
  colour += body * vec3(1.0, 0.60, 0.29) * smoothstep(0.05, 0.6, yard) * (0.5 + fine.z) * 0.030 * uNight * mix(0.35, 1.0, uDim);
  if (land.b > 0.01) {
    vec3 look = normalize(vPos - uEye);
    vec3 up = reflect(look, normalize(vec3((fine.xy - 0.5) * 0.05, 1.0)));
    float f = 0.03 + 0.97 * pow(clamp(1.0 + look.z, 0.0, 1.0), 5.0);
    colour = mix(colour, skyColour(up) * mix(1.0, 1.5, uNight), land.b * f * 0.8);
  }
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  // the model ends somewhere; before that it turns into sky
  vec2 e = abs(uv - 0.5);
  float edge = smoothstep(0.435, 0.495, max(e.x, e.y));
  colour = mix(colour, skyColour(vec3(normalize(vPos.xy - uEye.xy), 0.0)), edge);
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

/** Windows, walls and roofs. The two vertex shaders below fill the same varyings. */
const HOUSE_VARYINGS = (io: 'in' | 'out') => `
${io} vec3 vPos;
flat ${io} vec4 vFace;    // normal x, y, z and the length of the wall (0 on roofs)
flat ${io} vec4 vWall;    // where the wall starts (x, y), its foot and its height
flat ${io} vec4 vWho;     // kind, random 0..1, 1 when this is the chosen house, slot
`;

const HOUSE_COMMON = /* glsl */ `
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uTile;       // number of this tile, how far its houses have grown (0..1)
uniform vec2 uPick;       // tile and slot of the chosen house, -1 when there is none
${HOUSE_VARYINGS('out')}
#ifdef MAP
uniform vec2 uShade;      // where the shadow of a point one metre up falls
#endif
uniform vec4 uFocus;      // the chosen house: x, y, foot, radius
uniform float uDuck;      // how far the houses in front of it have ducked, 0..1

/** Height of a house, lowered if it stands between the eye and the chosen one. */
float duck(vec2 p, float base, float height) {
#ifndef MAP
  if (uDuck > 0.0 && vWho.z < 0.5) {
    vec2 way = uFocus.xy - uEye.xy;
    float len = max(length(way), 1.0);
    vec2 dir = way / len;
    vec2 d = p - uEye.xy;
    float t = dot(d, dir) / len;
    float off = abs(d.x * dir.y - d.y * dir.x);
    float need = uFocus.w * 1.05 * clamp(t, 0.0, 1.0) + 4.0;
    float amount = (1.0 - smoothstep(need, need + 14.0, off)) * step(0.0, t) * (1.0 - smoothstep(1.0 - (uFocus.w * 0.5 + 6.0) / len, 1.0, t));
    float sight = mix(uEye.z, uFocus.z + 2.0, t) - base;
    height = mix(height, min(height, max(sight, 2.2)), amount * uDuck);
  }
#endif
  return height;
}
void who(float look, float slot) {
  float l = look < 0.0 ? look + 65536.0 : look;
  float kind = mod(l, 16.0);
  vWho = vec4(kind, floor(l / 256.0) / 255.0, uTile.x == uPick.x && slot == uPick.y ? 1.0 : 0.0, slot);
}
`;

export const BOX_VERTEX = /* glsl */ `
in vec4 aNear;            // corners 0 and 1
in vec4 aFar;             // corners 2 and 3
in vec4 aBody;            // base, height, look, slot
${HOUSE_COMMON}
vec2 corner(int i) { return (i == 0 ? aNear.xy : i == 1 ? aNear.zw : i == 2 ? aFar.xy : aFar.zw) * 0.1; }

void main() {
  who(aBody.z, aBody.w);
  float l = aBody.z < 0.0 ? aBody.z + 65536.0 : aBody.z;
  bool pitched = mod(floor(l / 16.0), 4.0) == 1.0;
  float base = (aBody.x < 0.0 ? aBody.x + 65536.0 : aBody.x) * 0.1;
  float grow = uTile.y;
  vec2 c0 = corner(0), c1 = corner(1), c2 = corner(2), c3 = corner(3);
  float height = duck(modelMatrix[3].xy + 0.25 * (c0 + c1 + c2 + c3), modelMatrix[3].z + base, aBody.y * 0.1 * grow);
  float across = 0.5 * (distance(c1, c2) + distance(c3, c0));
  float along = max(0.5 * (distance(c0, c1) + distance(c2, c3)), 0.1);
  // the height counts to the ridge
  float rise = pitched ? min(across * 0.30, 3.2) * grow : 0.0;
  float eaves = base + max(height - rise * 0.55, 2.3 * grow);
  // a gable, a hip or something in between
  float hip = pitched ? (vWho.y < 0.45 ? 0.0 : 0.5 * across / along) : 0.25;

  int id = gl_VertexID;
  vec3 p;
  if (id < 8) p = vec3(corner(id & 3), id < 4 ? base - 3.0 : eaves);
  else {
    vec2 a = mix(c3, c0, 0.5), b = mix(c2, c1, 0.5);
    p = vec3(id == 8 ? mix(a, b, hip) : mix(b, a, hip), eaves + rise);
  }
  vFace = vec4(0.0, 0.0, 1.0, 0.0);
  vWall = vec4(0.0);
  if (id < 4) {
    vec2 a = corner(id), b = corner((id + 1) & 3);
    vec2 d = b - a;
    float len = max(length(d), 0.01);
    vFace = vec4(d.y / len, -d.x / len, 0.0, len);
    vWall = vec4(modelMatrix[3].xy + a, modelMatrix[3].z + base, eaves - base);
  } else if (id < 8 && pitched) {
    // the slope above wall id - 4
    int i = id - 4;
    vec2 a = corner(i), b = corner((i + 1) & 3);
    vec2 d = (b - a) / max(distance(a, b), 0.01);
    float run = (i & 1) == 0 ? 0.5 * across : max(hip * along, 0.02);
    vFace = vec4(normalize(vec3(vec2(d.y, -d.x) * rise, run)), 0.0);
  }
  vPos = modelMatrix[3].xyz + p;
#ifdef MAP
  vPos.xy += uShade * max(p.z - base, 0.0);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

/** Corner numbers of the little house, the owner of the flat varyings first. */
export const BOX_INDEX = [
  [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  [4, 5, 9], [4, 9, 8], [6, 7, 8], [6, 8, 9], [5, 6, 9], [7, 4, 8],
];

export const WALL_VERTEX = /* glsl */ `
in vec4 aPoint;           // x, y, z, wall length
in vec4 aBody;            // height, look, slot, direction of the wall
${HOUSE_COMMON}
void main() {
  who(aBody.y, aBody.z);
  float l = aBody.y < 0.0 ? aBody.y + 65536.0 : aBody.y;
  bool roof = mod(floor(l / 16.0), 4.0) >= 2.0;
  float full = aBody.x * 0.1;
  float z = (aPoint.z < 0.0 ? aPoint.z + 65536.0 : aPoint.z) * 0.1;
  float foot = roof ? z - full : z + 3.0;
  float height = duck(modelMatrix[3].xy + aPoint.xy * 0.1, modelMatrix[3].z + foot, full * uTile.y);
  if (roof) z = foot + height;
  vPos = modelMatrix[3].xyz + vec3(aPoint.xy * 0.1, z);
  float turn = aBody.w / 65536.0 * 6.283185307;
  vFace = roof ? vec4(0.0, 0.0, 1.0, 0.0) : vec4(cos(turn), sin(turn), 0.0, max(aPoint.w * 0.1, 0.01));
  vWall = vec4(vPos.xy, vPos.z + 3.0, height);
#ifdef MAP
  if (roof) vPos.xy += uShade * height;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

export const HOUSE_FRAGMENT = /* glsl */ `
${HOUSE_VARYINGS('in')}
out vec4 fragColour;

const float HOUSE = 0.0, FLATS = 1.0, SHOP = 2.0, OFFICE = 3.0, INDUSTRY = 4.0, SCHOOL = 5.0, HEALTH = 6.0, OTHER = 11.0;

vec3 paint(float kind, float r) {
  float q = fract(r * 7.31);
  if (kind == FLATS) return q < 0.28 ? vec3(0.60, 0.50, 0.34) : q < 0.48 ? vec3(0.62, 0.60, 0.56) : q < 0.68 ? vec3(0.58, 0.40, 0.27) : q < 0.82 ? vec3(0.40, 0.45, 0.50) : q < 0.92 ? vec3(0.62, 0.41, 0.35) : vec3(0.45, 0.53, 0.47);
  if (kind == SHOP || kind == OFFICE) return q < 0.5 ? vec3(0.36, 0.41, 0.46) : q < 0.8 ? vec3(0.60, 0.60, 0.60) : vec3(0.46, 0.38, 0.32);
  if (kind == SCHOOL || kind == HEALTH) return q < 0.5 ? vec3(0.64, 0.58, 0.46) : vec3(0.64, 0.63, 0.60);
  if (kind == INDUSTRY) return vec3(0.46, 0.47, 0.49);
  return q < 0.3 ? vec3(0.62, 0.54, 0.40) : q < 0.55 ? vec3(0.50, 0.29, 0.20) : q < 0.8 ? vec3(0.62, 0.61, 0.59) : vec3(0.40, 0.45, 0.40);
}

/** Colour of a lit window. Almaty glows warm, with some cold kitchens and the odd plant lamp. */
vec3 lampOf(float r) {
  if (r < 0.62) return mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.64, 0.30), r / 0.62);
  if (r < 0.86) return vec3(1.0, 0.80, 0.55);
  if (r < 0.987) return vec3(0.78, 0.90, 1.0);
  return vec3(1.0, 0.30, 0.80);
}

void main() {
  float kind = vWho.x;
  float r = vWho.y;
  float chosen = vWho.z;
  vec3 n = vFace.xyz;
  bool wall = vFace.w > 0.0;
  vec3 colour;
  vec3 glow = vec3(0.0);
  vec4 around = mapAt(vPos.xy + n.xy * 9.0);
  float street = around.a * around.a * 0.55 + around.a * 0.12;

  if (wall) {
    vec2 dir = vec2(-n.y, n.x);
    float u = dot(vPos.xy - vWall.xy, dir);
    float v = vPos.z - vWall.z;
    float height = max(vWall.w, 0.1);
    float len = vFace.w;
    float side = hash(floor(vWall.xy * 3.0));

    float want = kind == SHOP ? 4.6 : kind == INDUSTRY ? 6.5 : kind == OFFICE ? 2.7 : kind == SCHOOL ? 3.6 : 3.1;
    float floors = max(floor((height - 0.9) / 3.0 + 0.06), 1.0);
    float tall = (height - min(0.9, height * 0.2)) / floors;
    float columns = max(floor((len - 0.6) / want + 0.45), 1.0);
    float wide = len / columns;
    vec2 cell = vec2(u / wide, (v - 0.25) / tall);
    vec2 px = max(fwidth(cell), 1e-4);
    vec2 id = floor(cell);
    vec2 f = fract(cell);
    float dice = hash(id * vec2(1.0, 7.0) + floor(vWall.xy * 2.0) + r * 811.0);
    float dice2 = hash(id.yx * vec2(3.0, 1.0) + floor(vWall.yx * 2.0) + r * 419.0 + 17.0);

    vec2 half_ = kind == OFFICE ? vec2(0.42, 0.34) : kind == SHOP ? vec2(0.38, 0.32) : kind == INDUSTRY ? vec2(0.34, 0.16) : vec2(0.23 + 0.06 * r, 0.25);
    vec2 q = abs(f - vec2(0.5, 0.52)) - half_;
    vec2 cover = clamp(0.5 - q / px, 0.0, 1.0);
    float glass = cover.x * cover.y;
    // blind end walls of slab blocks, blind walls of sheds
    float blind = (kind == FLATS && len < 15.0 && len > 7.0 && side < 0.62) || (kind == INDUSTRY && side < 0.5) || len < 1.7 ? 1.0 : 0.0;
    bool body = id.y >= 0.0 && id.y < floors;
    glass *= body ? 1.0 - blind : 0.0;

    // how many windows are lit at eight in the evening
    float often = kind == FLATS ? 0.46 : kind == OFFICE ? 0.30 : kind == SHOP ? 0.42 : kind == INDUSTRY ? 0.10 : kind == SCHOOL ? 0.10 : kind == HEALTH ? 0.42 : 0.34;
    often *= 0.55 + 0.9 * fract(r * 3.77);
    if (kind == OFFICE) often *= hash(vec2(id.y, r * 97.0)) < 0.45 ? 2.2 : 0.35;
    float on = step(dice, often);
    vec3 tint = lampOf(dice2);
    float power = 0.55 + 2.6 * dice2 * dice2 * fract(dice * 19.7);
    // television
    if (dice2 > 0.90 && dice2 < 0.94) { tint = vec3(0.45, 0.62, 1.0); power = 0.7 + 0.5 * sin(uTime * 3.0 + dice * 60.0) * sin(uTime * 7.3 + dice * 31.0); }
    // the stairs of a panel block are lit on every floor, one column in five
    float stairs = 0.0;
    if (kind == FLATS && len > 18.0 && floors > 2.0) {
      float s = mod(id.x + floor(r * 5.0), 5.0);
      stairs = s == 2.0 && side > 0.40 ? 1.0 : 0.0;
      if (stairs > 0.0) { on = 1.0; tint = vec3(1.0, 0.86, 0.62); power = 0.40; }
    }
    // ground floors on the busy streets are shops
    float shop = smoothstep(0.45, 0.75, around.a) * step(fract(r * 5.9), kind == FLATS || kind == SHOP ? 0.62 : 0.20) * step(9.0, len);
    if (shop > 0.0 && id.y == 0.0) { on = step(dice, 0.8); tint = mix(vec3(1.0, 0.88, 0.70), dice2 > 0.80 ? vec3(0.25, 1.0, 0.55) : dice2 > 0.62 ? vec3(1.0, 0.25, 0.22) : vec3(1.0, 0.92, 0.80), 0.75); power = 1.9; }

    vec3 near = tint * on * power * glass * (0.72 + 0.45 * f.y);
    // from afar a wall shows only the average of its windows, uneven from wall to wall
    float share = 4.0 * half_.x * half_.y * often * (1.0 - blind) * (body ? 1.0 : 0.0);
    // groups of windows about two pixels wide, each with its own brightness: the wall keeps glittering
    float level = max(log2(max(px.x, px.y) * 1.7), 0.0);
    float size = exp2(floor(level));
    vec2 salt = floor(vWall.xy * 2.0) + r * 173.0;
    float g0 = hash(floor(cell / size) + salt);
    float g1 = hash(floor(cell / (size * 2.0)) + salt);
    float group = mix(g0 * g0 * g0, g1 * g1 * g1, fract(level)) * 4.0;
    vec3 far = mix(vec3(1.0, 0.50, 0.19), vec3(1.0, 0.74, 0.46), fract(g1 * 7.3)) * share * group * (0.45 + 1.1 * side + 0.5 * r);
    if (stairs + shop > 0.0) far *= 1.15;
    float blur = smoothstep(0.38, 1.05, max(px.x, px.y));
    vec3 windows = mix(near, far * 1.35, blur) * 1.55;

    vec3 base = paint(kind, r) * mix(0.82, 1.04, side);
    base *= mix(0.70, 1.0, smoothstep(-0.5, 7.0, v)); // the foot of a wall is darker
    float seam = kind == FLATS ? (1.0 - 0.10 * (1.0 - blur) * step(f.y, 0.045)) : 1.0;
    vec3 pane = mix(vec3(0.055, 0.070, 0.090), skyColour(reflect(normalize(vPos - uEye), n)) * 0.75, 0.55);
    float share2 = mix(glass, 4.0 * half_.x * half_.y * (1.0 - blind) * (body ? 1.0 : 0.0), blur);
    float shade = 1.0 - around.g * smoothstep(13.0, 3.0, v);
    colour = base * seam * daylight(n, shade, shade, 0.85);
    colour = mix(colour, pane, share2 * mix(0.80, 0.45, uNight));
    colour += base * LAMP * street * 1.25 * exp(-max(v, 0.0) / 9.0) * uNight * uDim;
    glow = windows * uNight;
    if (chosen > 0.5) {
      // the house that was looked for: every window lit
      vec3 all_ = vec3(1.0, 0.66, 0.30) * mix(glass * (0.8 + 0.5 * dice), share2 * 0.9, blur) * 3.4;
      glow = mix(all_, glow, uDim) + vec3(1.0, 0.58, 0.24) * 0.10 * (1.0 - uDim) * uNight;
      colour += base * vec3(1.0, 0.62, 0.30) * (1.0 - uDim) * mix(0.35, 0.30, uNight);
    }
  } else {
    // snow on the roof, sheet metal showing through on the steep ones
    float q = fract(r * 11.3);
    vec3 metal = q < 0.38 ? vec3(0.26, 0.095, 0.065) : q < 0.58 ? vec3(0.070, 0.150, 0.105) : q < 0.75 ? vec3(0.085, 0.125, 0.22) : vec3(0.23, 0.22, 0.22);
    float bare = smoothstep(0.985, 0.90, n.z) * (0.30 + 0.5 * fract(r * 23.9));
    vec3 snow = mix(vec3(0.30, 0.33, 0.38), vec3(0.62, 0.68, 0.77), fract(r * 5.17)) * mix(1.0, 0.72, uNight);
    vec3 base = mix(snow, metal, bare);
    colour = base * daylight(n, 1.0, 1.0, 1.0);
    colour += base * LAMP * street * 0.16 * uNight * uDim;
    if (chosen > 0.5) colour += base * vec3(1.0, 0.66, 0.36) * 0.20 * (1.0 - uDim);
  }
  float dim = mix(uDim, 1.0, chosen);
  colour *= mix(1.0, mix(0.55, 1.0, dim), uNight) * mix(mix(0.80, 1.0, dim), 1.0, uNight);
  colour += glow * dim;
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

/** Roads. With MAP defined the same strips are painted into the light map from above. */
export const STRIP_VERTEX = /* glsl */ `
in vec2 aPlace;
in vec2 aRun;             // height in dm, metres along
in vec4 aSide;            // side x, side y (1/79), half width (dm), look
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uPixel;     // width of a pixel at one metre
uniform float uAbove;     // the eye over the ground under it, metres
uniform float uRough;     // how much higher than the real ground its mesh may be, metres
out vec3 vPos;
out vec3 vRoad;           // across -1..1, along (m), half width drawn (m)
flat out vec4 vLook;      // class, one way, bridge, true half width
flat out vec2 vDir;
void main() {
  float look = aSide.w;
  float left = mod(floor(look / 64.0), 2.0) * 2.0 - 1.0;
  vLook = vec4(mod(look, 16.0), mod(floor(look / 16.0), 2.0), mod(floor(look / 32.0), 2.0), aSide.z * 0.1);
  vec2 side = aSide.xy / 79.0;
  vDir = vec2(side.y, -side.x) * left / max(length(side), 1e-3);
  vec3 p = vec3(aPlace, aRun.x * 0.1);
#ifdef MAP
  // a lamp throws its light some 35 m to both sides
  float wide = vLook.x > 9.5 ? vLook.w : vLook.w + uPixel;
#ifdef KERB
  wide = vLook.w + 6.0;
#endif
#ifdef BED
  wide = vLook.w + 1.0;
#endif
  p.xy += side * wide;
  vRoad = vec3(left, aRun.y, wide);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
#else
  float far = distance(p, uEye);
  float wide = max(vLook.w, far * uPixel * 0.75);
  p.xy += side * wide;
  vRoad = vec3(left, aRun.y, wide);
  vec4 q = viewMatrix * vec4(p, 1.0);
  // The mesh of the ground is coarser than the road and stands above it in places. Pulled towards the eye by this share
  // of the way the road clears it, from any distance. Houses still hide it: a road is drawn only on pixels that show
  // the ground, see the stencil in city.ts. The factor is the one of the mesh in worker.ts.
  float ridges = min(1.0 + length(max(max(vec2(-17000.0, -9000.0) - p.xy, p.xy - vec2(17000.0, 19000.0)), 0.0)) / 900.0, 14.0);
  float share = vLook.x > 8.5 && vLook.x < 9.5 ? 0.0 : min(uRough * ridges / uAbove, 0.08);
  q.xyz *= 1.0 - max(share, min((1.6 + far * 0.0013) / far, 0.02));
  gl_Position = projectionMatrix * q;
#endif
  vPos = p;
}
`;

export const STRIP_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vRoad;
flat in vec4 vLook;
flat in vec2 vDir;
out vec4 fragColour;
#ifdef MAP
void main() {
  float kind = vLook.x;
#ifdef KERB
  // where the trees along the streets stand
  float out_ = abs(vRoad.x) * vRoad.z - vLook.w;
  if (kind < 1.5 || kind > 5.5 || vLook.z > 0.5 || out_ < 1.0 || out_ > 5.2) discard;
  fragColour = vec4(0.56, 0.0, 0.0, 0.0);
  return;
#endif
#ifdef BED
  if (kind > 8.5 && kind < 9.5) discard;
  fragColour = vec4(1.0, 0.0, 0.0, 0.0);
  return;
#endif
  if (kind > 9.5) { fragColour = vec4(0.0, 0.0, 1.0, 0.0); return; }
  if (kind > 7.5) { fragColour = vec4(0.0); return; }
  float power = kind < 2.5 ? 0.85 : kind < 3.5 ? 0.70 : kind < 4.5 ? 0.55 : kind < 5.5 ? 0.30 : kind < 6.5 ? 0.10 : 0.40;
  float d = abs(vRoad.x) * vRoad.z;
  float soft = d - vLook.w;
  float light = soft < 0.0 ? 1.0 : exp(-soft * soft / 420.0) * (1.0 - smoothstep(0.75, 1.0, abs(vRoad.x)));
  fragColour = vec4(0.0, 0.0, 0.0, light * power);
}
#else
void main() {
  float kind = vLook.x;
  float across = vRoad.x;
  float px = max(fwidth(across), 1e-4);
  float edge = clamp((1.0 - abs(across)) / px, 0.0, 1.0);
  // a strip that had to be widened to stay visible gets as much weaker
  float thin_ = min(vLook.w / vRoad.z, 1.0);
  vec3 colour = vec3(0.0);
  float cover = edge * thin_;

  if (kind > 9.5) {                        // rivers under ice
    vec3 ice = vec3(0.16, 0.21, 0.27) * daylight(vec3(0.0, 0.0, 1.0), 1.0, 1.0, 0.8);
    fragColour = vec4(air(ice, vPos) * cover, cover);
    return;
  }
  if (kind > 8.5) {                        // cable cars: a string of small lights
    float bead = smoothstep(0.16, 0.0, abs(fract(vRoad.y / 45.0 - uTime * 0.02) - 0.5));
    vec3 c = vec3(0.10, 0.11, 0.13) * (1.0 - uNight) + vec3(0.9, 0.95, 1.0) * bead * 1.6 * uNight * uDim;
    fragColour = vec4(air(c, vPos) * edge * max(thin_, 0.35), edge * max(thin_, 0.35) * (1.0 - uNight * 0.9));
    return;
  }

  bool rail = kind > 7.5;
  float rank = kind < 2.5 ? 1.0 : kind < 3.5 ? 0.86 : kind < 4.5 ? 0.70 : kind < 5.5 ? 0.42 : kind < 6.5 ? 0.13 : 0.55;
  // pools of light under the lamps, 34 m apart, melting together far away
  float step_ = kind < 4.5 ? 34.0 : 40.0;
  float lamps = vRoad.y / step_;
  float pool = abs(fract(lamps) - 0.5) * 2.0;
  float lampBlur = smoothstep(0.25, 0.9, fwidth(lamps));
  float metre = fwidth(across) * vRoad.z;
  float light = mix(0.20 + 0.62 * smoothstep(1.0, 0.0, pool), 0.46, lampBlur) * (0.80 + 0.35 * abs(across));
  vec3 lamp = kind < 3.5 ? LAMP_WHITE : LAMP;
  // the lamps themselves, at both kerbs; on small streets only on one side
  float sideOfLamp = kind < 4.5 ? sign(across) : 1.0;
  vec2 head = vec2((fract(lamps + (sideOfLamp < 0.0 && kind > 2.5 ? 0.5 : 0.0)) - 0.5) * step_, (across * sideOfLamp - 0.90) * vRoad.z);
  float headSize = max(metre * 0.85, 0.55);
  float headLight = exp(-dot(head, head) / (headSize * headSize)) * min(1.0, 1.1 / headSize);
  float headBlur = smoothstep(0.10, 0.45, fwidth(lamps));
  light += mix(headLight * 5.5, 0.62, headBlur) * (rank > 0.2 ? 1.0 : 0.0);

  vec3 asphalt = mix(vec3(0.115, 0.118, 0.128), vec3(0.30, 0.31, 0.34), kind > 4.5 ? 0.55 : 0.12);
  // snow at the kerb, a dashed line in the middle, only from close by
  float close = 1.0 - smoothstep(0.25, 1.1, metre);
  asphalt = mix(asphalt, vec3(0.62, 0.66, 0.74), smoothstep(0.86, 0.97, abs(across)) * 0.6 * close);
  if (kind < 4.5 && close > 0.0) asphalt = mix(asphalt, vec3(0.70), (1.0 - smoothstep(0.10, 0.22, abs(across) * vRoad.z)) * step(0.45, fract(vRoad.y / 9.0)) * 0.55 * close);
  if (rail) { asphalt = vec3(0.16, 0.15, 0.15); rank = 0.05; }

  colour = asphalt * daylight(vec3(0.0, 0.0, 1.0), 1.0, 1.0, 0.8);
  colour += lamp * light * rank * 0.92 * uNight * uDim;

  // cars: red going away, white coming closer
  if (kind < 4.5 && uNight > 0.0) {
    float lane = across > 0.0 ? 1.0 : -1.0;
    float way = vLook.y > 0.5 ? 1.0 : -lane;
    float tracks = vLook.y > 0.5 ? 2.0 : 1.0;
    float row = floor((across * 0.5 + 0.5) * tracks * 2.0);
    float mid = fract((across * 0.5 + 0.5) * tracks * 2.0) - 0.5;
    float speed = kind < 2.5 ? 15.0 : 11.0;
    float gap = kind < 2.5 ? 26.0 : kind < 3.5 ? 38.0 : 62.0;
    float s = (vRoad.y - way * speed * uTime * (0.85 + 0.3 * hash(vec2(row, 3.0)))) / gap;
    float id = floor(s);
    float there = step(hash(vec2(id, row + kind * 11.0)), kind < 2.5 ? 0.62 : 0.45);
    vec2 d = vec2((fract(s) - 0.5) * gap, mid * vLook.w / tracks);
    vec3 look = normalize(vPos - uEye);
    float away = smoothstep(-0.25, 0.25, dot(look.xy, vDir * way));
    float size = max(metre * 1.1, 1.3);
    float spot = there * exp(-dot(d, d) / (size * size * 2.2));
    float carBlur = smoothstep(0.12, 0.5, fwidth(vRoad.y / gap));
    vec3 lampCar = mix(vec3(1.0, 0.93, 0.82) * 2.6, vec3(1.0, 0.09, 0.05) * 1.7, away);
    colour += lampCar * mix(spot * min(1.0, 3.2 / size), 0.10, carBlur) * uNight * uDim;
  }
  float seen = mix(cover, cover * mix(1.0, 0.72, uNight), 1.0);
  fragColour = vec4(air(colour, vPos) * cover, seen);
}
#endif
`;

export const LAND_VERTEX = /* glsl */ `
in vec3 aPoint;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
flat out float vKind;
void main() {
  vKind = aPoint.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPoint.xy, 0.0, 1.0);
}
`;

export const LAND_FRAGMENT = /* glsl */ `
precision highp float;
flat in float vKind;
out vec4 fragColour;
void main() {
  // water, park, wood, grass, cemetery
  fragColour = vKind < 0.5 ? vec4(0.0, 0.0, 1.0, 0.0) : vec4(vKind < 1.5 ? 0.62 : vKind < 2.5 ? 1.0 : vKind < 3.5 ? 0.18 : 0.50, 0.0, 0.0, 0.0);
}
`;

/** Buildings painted into the map, flattened along the light: their footprint and their shadow. */
export const FOOTPRINT_FRAGMENT = /* glsl */ `
precision highp float;
out vec4 fragColour;
#ifdef HOLE
void main() { fragColour = vec4(1.0, 0.0, 0.0, 0.0); } // nothing grows inside a house
#else
void main() { fragColour = vec4(0.0, 1.0, 0.0, 0.0); }
#endif
`;

/**
 * Trees. There is no list of them: a grid of trees lies around the camera, each looks up the
 * painted map under its feet and appears only if something green is there.
 */
export const TREE_VERTEX = /* glsl */ `
in vec3 aRing;            // angle (turns), ring 0..4, 1 for the trunk
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uField;      // corner of the grid (cells), size of a cell, trees in a row
uniform float uReach;     // how far from the eye trees are drawn
uniform highp sampler2D uHeight;
uniform vec4 uGrid;       // of the ground: west, south, step, nodes
out vec3 vPos;
out vec3 vNormal;
flat out vec3 vTree;      // random, spruce, light of the street
float groundAt(vec2 p) {
  vec2 q = clamp((p - uGrid.xy) / uGrid.z, vec2(0.0), vec2(uGrid.w - 1.001));
  ivec2 i = ivec2(q);
  vec2 t = q - vec2(i);
  vec2 a = vec2(texelFetch(uHeight, i, 0).r, texelFetch(uHeight, i + ivec2(1, 0), 0).r);
  vec2 b = vec2(texelFetch(uHeight, i + ivec2(0, 1), 0).r, texelFetch(uHeight, i + ivec2(1, 1), 0).r);
  vec2 c = mix(a, b, t.y);
  return mix(c.x, c.y, t.x);
}
void main() {
  int row = int(uField.w);
  vec2 cell = uField.xy + vec2(float(gl_InstanceID % row), float(gl_InstanceID / row));
  float r = hash(cell), r2 = hash(cell + 51.0), r3 = hash(cell.yx + 173.0);
  vec2 foot = (cell + 0.12 + 0.76 * vec2(r2, r3)) * uField.z;
  vec2 q = (foot - uNearBox.xy) * uNearBox.z;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vPos = vNormal = vTree = vec3(0.0);
  float away = distance(vec3(foot, uEye.z), vec3(uEye.xy, uEye.z));
  if (away > uReach || min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) return;
  vec4 land = textureLod(uNear, q, 0.0);
  float z = groundAt(foot);
  // woods that nobody has mapped yet cover the slopes between 1500 and 2800 m
  float wild = smoothstep(1350.0, 1650.0, z) * (1.0 - smoothstep(2500.0, 2800.0, z)) * 0.55 * (1.0 - land.a) * step(land.g, 0.3);
  // apple trees in the yards of small houses: OpenStreetMap does not know them, but Almaty is full of them
  float dense = textureLod(uMap, (foot - uMapBox.xy) * uMapBox.z, 1.5).g;
  float yard = smoothstep(0.03, 0.12, dense) * (1.0 - smoothstep(0.30, 0.50, dense)) * step(land.g, 0.3) * step(land.a, 0.2) * step(land.r, 0.1) * step(z, 1400.0) * 0.26;
  // woods are dense, parks and streets are not
  float chance = max(max(land.r > 0.8 ? 0.80 : land.r > 0.57 ? 0.40 : land.r > 0.5 ? 0.70 : land.r * 0.8, wild), yard);
  if (r > chance || land.b > 0.1) return;
  bool spruce = z > 1250.0 ? r2 < 0.86 : land.r > 0.58 && r3 < 0.24;
  float size = (spruce ? 8.0 + 9.0 * r3 : land.r > 0.1 ? 7.5 + 7.0 * r3 : 3.6 + 2.6 * r3) * smoothstep(uReach, uReach * 0.72, away);
  float wide = size * (spruce ? 0.19 : land.r > 0.1 ? 0.235 : 0.34) * (0.80 + 0.45 * r2);
  float ring = aRing.y;
  vec2 round_ = vec2(cos((aRing.x + r) * 6.2831853), sin((aRing.x + r) * 6.2831853));
  vec2 shape; // radius, height
  if (aRing.z > 0.5) shape = vec2(0.09, ring < 0.5 ? -0.10 : 0.45);
  else if (spruce) shape = ring < 0.5 ? vec2(1.0, 0.08) : ring < 1.5 ? vec2(0.74, 0.34) : ring < 2.5 ? vec2(0.36, 0.68) : vec2(0.0, 1.0);
  else shape = ring < 0.5 ? vec2(0.42, 0.26) : ring < 1.5 ? vec2(1.0, 0.50) : ring < 2.5 ? vec2(0.78, 0.80) : vec2(0.12, 1.0);
  // no two crowns alike, no corner where the neighbour has it
  float b1 = hash(vec2(aRing.x * 6.0 + ring * 7.0, r * 997.0)), b2 = hash(vec2(aRing.x * 6.0 + ring * 13.0, r2 * 991.0));
  float bump = aRing.z > 0.5 ? 1.0 : spruce ? 0.82 + 0.36 * b1 : 0.62 + 0.72 * b1;
  float lift = aRing.z > 0.5 || spruce ? 0.0 : (b2 - 0.5) * 0.20;
  vPos = vec3(foot + round_ * shape.x * wide * bump, z + (shape.y + lift) * size);
  vNormal = vec3(round_, shape.y);
  vTree = vec3(aRing.z > 0.5 ? -1.0 : r2, spruce ? 1.0 : 0.0, land.a);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

export const TREE_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
flat in vec3 vTree;
out vec4 fragColour;
void main() {
  // flat faces, like the houses
  vec3 n = cross(dFdx(vPos), dFdy(vPos));
  n /= max(length(n), 1e-9);
  bool trunk = vTree.x < 0.0;
  float r = fract(vTree.x * 7.7);
  // after a snowfall: bare crowns full of snow, twigs showing through from below; spruces keep their green
  vec3 bark = mix(vec3(0.120, 0.090, 0.072), vec3(0.190, 0.155, 0.130), r);
  vec3 crown = vTree.y > 0.5 ? mix(vec3(0.020, 0.050, 0.040), vec3(0.030, 0.070, 0.066), r) : bark;
  float snow = trunk ? 0.0 : vTree.y > 0.5 ? smoothstep(0.10, 0.90, n.z) * (0.5 + 0.6 * r) : smoothstep(-0.55, 0.45, n.z + (vNormal.z - 0.5) * 0.9) * (0.62 + 0.38 * r);
  crown *= 0.60 + 0.5 * vNormal.z; // light comes from above
  vec3 base = trunk ? vec3(0.060, 0.050, 0.045) : mix(crown, vec3(0.64, 0.70, 0.79), snow * 0.92);
  // light goes through a crown, so its dark side is never quite dark
  vec3 colour = base * (daylight(n, 1.0, 1.0, 0.80) * 0.72 + daylight(vec3(0.0, 0.0, 1.0), 1.0, 1.0, 0.8) * 0.28);
  float street = vTree.z * vTree.z * 0.55 + vTree.z * 0.12;
  colour += (base * 0.6 + 0.03) * LAMP * street * 1.9 * (0.65 - 0.35 * n.z) * uNight * uDim;
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  fragColour = vec4(air(colour, vPos), 1.0);
}
`;

/** A thread of light over the chosen house, to find it again from far away. */
export const BEAM_VERTEX = /* glsl */ `
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uFocus;
uniform float uPixel;
out vec2 vAt;
void main() {
  vAt = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, float(gl_VertexID >> 1));
  vec2 way = normalize(uFocus.xy - uEye.xy + 1e-3);
  float far = distance(uFocus.xyz, uEye);
  float wide = max(uFocus.w * 0.16, far * uPixel * 1.6);
  float tall = 260.0 + far * 0.10;
  vec3 p = vec3(uFocus.xy + vec2(-way.y, way.x) * vAt.x * wide * 3.0, uFocus.z + vAt.y * tall);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const BEAM_FRAGMENT = /* glsl */ `
in vec2 vAt;
uniform vec4 uFocus;
uniform float uDuck;
out vec4 fragColour;
void main() {
  float far = distance(uFocus.xyz, uEye);
  float strength = uDuck * smoothstep(900.0, 3200.0, far);
  float light = exp(-vAt.x * vAt.x * 9.0) * pow(max(1.0 - vAt.y, 0.0), 1.6);
  fragColour = vec4(vec3(1.0, 0.72, 0.38) * light * strength * mix(2.4, 0.9, uNight), light * strength * (1.0 - uNight) * 0.6);
}
`;

export const SKY_VERTEX = /* glsl */ `
uniform mat4 uUnproject;
out vec3 vDir;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vec4 far = uUnproject * vec4(p, 1.0, 1.0);
  vDir = far.xyz / far.w;
  gl_Position = vec4(p, 1.0, 1.0);
}
`;

export const SKY_FRAGMENT = /* glsl */ `
in vec3 vDir;
out vec4 fragColour;
void main() {
  vec3 d = normalize(vDir);
  vec3 colour = skyColour(d);
  if (uNight > 0.0 && d.z > 0.0) {
    // stars on the faces of a cube, one candidate a cell
    vec3 a = abs(d);
    float m = max(a.x, max(a.y, a.z));
    vec2 uv = m == a.x ? d.yz / d.x : m == a.y ? d.xz / d.y : d.xy / d.z;
    float face = m == a.x ? 1.0 : m == a.y ? 2.0 : 3.0;
    vec2 g = uv * 95.0;
    vec2 id = floor(g);
    float r = hash(id + face * 211.0 + 400.0);
    if (r > 0.80) {
      vec2 at = vec2(hash(id + 17.0 + face * 37.0), hash(id + 91.0 + face * 53.0)) * 0.7 + 0.15;
      float px = max(fwidth(g.x), fwidth(g.y));
      float size = max(0.035, px * 0.75);
      float bright = pow((r - 0.80) * 5.0, 5.0);
      float star = exp(-dot(fract(g) - at, fract(g) - at) / (size * size)) * min(1.0, 0.035 / (px * 0.75));
      star *= 1.0 + 0.35 * sin(uTime * (1.2 + 3.0 * r) + r * 400.0) * (1.0 - d.z);
      colour += mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.70), hash(id + 5.0)) * star * (0.10 + 1.7 * bright) * smoothstep(0.03, 0.30, d.z) * uNight * 0.75;
    }
    // the moon that lights the mountains
    float c = dot(d, uMoon);
    float disc = smoothstep(0.99990, 0.99993, c);
    vec3 up = normalize(cross(uMoon, vec3(0.0, 0.0, 1.0)));
    vec4 seas = texture(uNoise, vec2(dot(d, up), dot(d, cross(up, uMoon))) * 9.0 + 0.3);
    colour += (vec3(1.0, 0.95, 0.86) * disc * (0.75 + 0.5 * seas.z) * 1.6 + vec3(0.10, 0.13, 0.20) * pow(max(c, 0.0), 900.0) + vec3(0.020, 0.028, 0.045) * pow(max(c, 0.0), 40.0)) * uNight;
  }
  if (uNight < 1.0) colour += vec3(1.0, 0.86, 0.66) * smoothstep(0.99982, 0.99990, dot(d, uSun)) * 9.0 * (1.0 - uNight);
  // smog hides the lower sky from someone standing in it and goes on where the model ends
  float reach = d.z < 0.0 ? min((uEye.z - 600.0) / -d.z, 60000.0) : 60000.0;
  fragColour = vec4(uSmog.x > 0.001 ? air(colour, uEye + d * max(reach, 1.0)) : colour, 1.0);
}
`;
