/**
 * Walls and roofs for somebody who stands in front of them. This goes into the house shader of
 * the city (see houseFragment in city/glsl.ts): the windows are where they are on the map, but
 * now they have a depth, frames, curtains and a room behind them, and the wall is made of something.
 *
 * Everything is worked out from the numbers a house has anyway; nothing is downloaded for it.
 */
import { STREET } from './glsl.ts';

/** Rows and columns of the picture with signs, see signs.ts. */
export const SIGNS = { columns: 2, rows: 16 } as const;

const FUNCTIONS = /* glsl */ `
${STREET}
uniform sampler2D uSigns;       // boards of the little shops
uniform sampler2D uKind;        // under a house its last number says what a shop window shows, see walls.ts
const float GARAGE = 8.0, SHED = 9.0, CANOPY = 10.0;

/** 1 where d is less than w, with an edge as soft as a pixel; what is thinner than a pixel gets paler. */
float within(float d, float w, float px) { return clamp((w - d) / px + 0.5, 0.0, 1.0) * min(2.0 * w / px, 1.0); }

float cloudsIn(vec2 p) {
  vec4 a = textureLod(uNoise, p / 13000.0 + uCloud.yz, 0.0);
  vec4 b = textureLod(uNoise, p / 3700.0 + uCloud.yz * 2.7 + 0.3, 0.0);
  return smoothstep(0.78 - 0.70 * uCloud.x, 1.02 - 0.72 * uCloud.x, a.z * 0.60 + b.z * 0.27 + b.w * 0.13);
}
/** What a pane mirrors: the sky, the houses and the trees across the street. */
vec3 mirrored(vec3 d) {
  vec3 sky = skyColour(vec3(d.xy, max(d.z, 0.015)));
  if (uCloud.x > 0.02 && d.z > 0.06) {
    float c = cloudsIn(vPos.xy + d.xy * (max(3400.0 - vPos.z, 250.0) / d.z)) * smoothstep(0.06, 0.25, d.z);
    sky = mix(sky, mix(uCloudDark, uCloudLit, 0.62), c * 0.9);
  }
  float a = atan(d.y, d.x) * 5.0;
  float block = floor(a);
  float roofs = (0.05 + 0.26 * hash(vec2(block + 40.0, 3.0))) * step(0.22, hash(vec2(block + 40.0, 9.0)));
  float crowns = 0.02 + 0.26 * textureLod(uNoise, vec2(a * 0.21, 0.31), 0.0).z * mix(0.6, 1.0, uLeaf.a);
  float line = max(roofs, crowns);
  vec3 house = vec3(0.42, 0.39, 0.34) * (0.6 + 0.8 * hash(vec2(block + 40.0, 5.0)));
  vec4 leafs = textureLod(uNoise, vec2(a * 0.83, d.z * 3.1), 0.0);
  vec3 crown = mix(vec3(0.10, 0.09, 0.075), uLeaf.rgb * 0.8, uLeaf.a) * (0.35 + 1.3 * leafs.w * leafs.z);
  vec3 town = mix(house, crown, step(roofs, crowns)) * (uUp * 0.42 + uSunLight * 0.12);
  // under the horizon lie the pavement and the road
  town = mix(vec3(0.135, 0.130, 0.120) * (0.75 + 0.5 * leafs.z) * (uUp * 0.50 + uSunLight * 0.10), town, smoothstep(-0.035, 0.005, d.z));
  town += LAMP * 0.012 * uNight * uDim * step(0.72, hash(vec2(floor(a * 9.0), floor(d.z * 60.0) + 7.0)) * step(crowns, roofs));
  return mix(town, sky, smoothstep(line - 0.012, line + 0.012, d.z));
}

/**
 * What is behind a pane. p = where the look goes in, metres from the middle of the window; d = the look
 * along the wall, up and inwards. How bright it is there with one lamp on in x, how much cloth hangs in front in y.
 */
vec3 behind(vec2 p, vec3 d, vec2 hw, float a, float b, float still, out vec2 how) {
  float deep = 3.4 + 1.8 * a, side = 1.5 + 0.8 * b, top = hw.y + 0.55, floor_ = -hw.y - 0.85;
  float tx = ((d.x > 0.0 ? side : -side) - p.x) / (abs(d.x) < 1e-3 ? (d.x < 0.0 ? -1e-3 : 1e-3) : d.x);
  float ty = ((d.y > 0.0 ? top : floor_) - p.y) / (abs(d.y) < 1e-3 ? (d.y < 0.0 ? -1e-3 : 1e-3) : d.y);
  float tz = deep / max(d.z, 1e-3);
  float t = min(tz, min(tx, ty));
  vec3 at = vec3(p, 0.0) + d * t;
  vec3 paper = mix(vec3(0.62, 0.55, 0.42), mix(vec3(0.50, 0.58, 0.50), vec3(0.66, 0.60, 0.56), step(0.6, fract(a * 9.1))), step(0.45, fract(a * 5.3)));
  vec3 c = t == tz ? paper : t == ty ? (d.y > 0.0 ? vec3(0.78, 0.77, 0.74) : vec3(0.30, 0.19, 0.11)) : paper * 0.86;
  // a cupboard or a carpet on the wall
  if (t == tz) {
    float w = abs(at.x - (b - 0.5) * 1.6);
    if (b > 0.45 && w < 0.95 && at.y < 0.35) c = mix(vec3(0.24, 0.13, 0.07), vec3(0.34, 0.26, 0.18), step(0.5, fract(at.x * 1.7)));
    else if (b < 0.25 && w < 0.9 && at.y > -0.55 && at.y < 0.75) c = mix(vec3(0.30, 0.035, 0.03), vec3(0.42, 0.28, 0.10), step(0.62, abs(fract(at.x * 2.2) - 0.5) + abs(fract(at.y * 2.2) - 0.5)));
  }
  vec3 lamp = vec3(0.0, top - 0.35, deep * 0.5);
  float away = distance(at, lamp);
  how = vec2(1.7 / (0.8 + away * away * 0.55), 0.0);
  c += vec3(1.0, 0.9, 0.7) * (1.0 - smoothstep(0.10, 0.17, length(cross(vec3(p, 0.0) - lamp, d)))) * 3.0 * uNight;

  // curtains, seen through the same pane, a hand behind it
  vec2 q = p + d.xy / max(d.z, 0.12) * 0.10;
  float fold = 0.80 + 0.20 * sin(q.x * 43.0 + 4.0 * sin(q.x * 9.0 + a * 30.0)) * still;
  float x = abs(q.x) / hw.x;
  vec3 cloth = mix(mix(vec3(0.72, 0.66, 0.54), vec3(0.42, 0.20, 0.13), step(0.45, a)), mix(vec3(0.24, 0.33, 0.24), vec3(0.62, 0.62, 0.64), step(0.80, a)), step(0.62, a));
  if (b < 0.40) {
    // tulle over all of it, heavy curtains to the left and to the right
    float heavy = smoothstep(0.0, 0.05, x - 0.62 - 0.2 * a);
    vec3 net = vec3(0.80, 0.79, 0.75) * fold;
    c = mix(mix(c, net, 0.72), cloth * fold, heavy);
    how = vec2(mix(mix(how.x, 0.62, 0.72), 0.30, heavy), mix(0.72, 0.94, heavy));
  } else if (b < 0.62) {
    float heavy = smoothstep(0.0, 0.05, x - 0.30 - 0.4 * a);
    c = mix(c, cloth * fold, heavy);
    how = mix(how, vec2(0.34, 0.94), heavy);
  } else if (b < 0.74) {
    // a blind, let down as far as somebody liked
    float down = smoothstep(0.0, 0.02, q.y - hw.y * (1.0 - 2.0 * fract(a * 7.7)));
    c = mix(c, vec3(0.74, 0.72, 0.66) * (0.82 + 0.18 * step(0.25, fract(q.y / 0.05)) * still), down);
    how = mix(how, vec2(0.50, 0.95), down);
  } else if (b < 0.86) {
    // geraniums
    vec2 r = vec2(q.x - hw.x * 0.45, q.y + hw.y);
    float leaf = smoothstep(0.26, 0.20, length(r - vec2(0.0, 0.26)) + 0.10 * textureLod(uNoise, q * 1.7, 0.0).w);
    c = mix(c, mix(vec3(0.06, 0.12, 0.03), vec3(0.55, 0.05, 0.05), step(0.68, textureLod(uNoise, q * 2.3 + a, 0.0).w)), leaf);
    how = mix(how, vec2(0.22, 0.9), leaf);
  }
  return c;
}

/** What the shops with the boards of signs.ts have behind the glass: 0 shelves, 1 tables, 2 clothes, 3 pictures on the glass. */
const int INSIDE[32] = int[32](0, 0, 0, 1, 3, 3, 2, 3, 0, 1, 2, 0, 1, 0, 1, 3, 2, 0, 0, 0, 1, 3, 2, 2, 0, 0, 1, 0, 2, 0, 3, 0);

/** Behind the glass of a shop, brightly lit in the evening. */
vec3 store(vec2 p, vec3 d, float a, int what, vec3 coat) {
  float deep = 2.6 + 2.6 * fract(a * 13.0), top = 1.75, floor_ = -1.45;
  float ty = ((d.y > 0.0 ? top : floor_) - p.y) / (abs(d.y) < 1e-3 ? (d.y < 0.0 ? -1e-3 : 1e-3) : d.y);
  float tz = deep / max(d.z, 1e-3);
  vec3 at = vec3(p, 0.0) + d * min(ty, tz);
  vec3 c;
  if (ty < tz) {
    float tiles = step(0.04, fract(at.x * 1.6)) * step(0.04, fract(at.z * 1.6));
    c = d.y > 0.0 ? vec3(0.50) + 2.2 * step(0.88, fract(at.z * 0.62)) * step(0.35, fract(at.x * 0.4)) : (what == 1 ? vec3(0.20, 0.13, 0.08) : vec3(0.36, 0.35, 0.33)) * (0.82 + 0.18 * tiles);
  } else if (what == 1) {
    // a counter with bottles over it
    c = at.y < -0.45 ? vec3(0.20, 0.115, 0.06) * (0.8 + 0.3 * step(0.5, fract(at.x * 3.0))) : mix(vec3(0.34, 0.25, 0.17), coat * 0.6, step(0.5, fract(a * 29.0)));
    vec2 g = vec2(at.x / 0.11, (at.y - 0.25) / 0.36);
    float bottle = step(0.0, g.y) * step(g.y, 2.0) * step(fract(g.y), 0.62) * step(abs(fract(g.x) - 0.5), 0.27 - 0.13 * step(0.4, fract(g.y)));
    c = mix(c, mix(vec3(0.07, 0.10, 0.05), vec3(0.34, 0.20, 0.08), hash(floor(g))), bottle);
  } else if (what == 2) {
    c = mix(vec3(0.55, 0.54, 0.52), coat, 0.20);
  } else {
    // rows of tins and boxes
    vec2 g = vec2(at.x / 0.17, at.y / 0.42);
    vec2 id = floor(g);
    float r = hash(id + floor(a * 91.0) + 64.0), s = hash(floor(vec2(id.x / 5.0, id.y)) + floor(a * 57.0) + 64.0);
    c = s < 0.25 ? vec3(0.52, 0.13, 0.09) : s < 0.45 ? vec3(0.60, 0.46, 0.18) : s < 0.6 ? vec3(0.14, 0.27, 0.42) : s < 0.75 ? vec3(0.17, 0.34, 0.18) : vec3(0.60, 0.58, 0.54);
    float full = step(0.12, fract(g.y)) * step(fract(g.y), 0.45 + 0.45 * r) * step(0.08, fract(g.x));
    c = mix(vec3(0.17, 0.155, 0.14), c * (0.45 + 0.6 * r), full);
  }
  if (what == 1) {
    // lamps on long wires, tables under them
    vec3 q = vec3(p, 0.0) + d * (1.5 / max(d.z, 1e-3));
    if (1.5 < deep) {
      float x = (fract(q.x / 1.3) - 0.5) * 1.3;
      if (q.y > -0.76 && q.y < -0.70 && abs(x) < 0.42) c = vec3(0.30, 0.18, 0.09);
      if (q.y < -0.76 && abs(x) < 0.03) c = vec3(0.03);
      if (q.y > 0.42 && abs(x) < 0.008) c = vec3(0.02);
      c = mix(c, vec3(2.4, 1.7, 0.95), smoothstep(0.11, 0.08, length(vec2(x, (q.y - 0.36) * 1.2))));
    }
  } else if (what == 2) {
    // dresses on a rail, dolls in the window
    vec3 q = vec3(p, 0.0) + d * (2.0 / max(d.z, 1e-3));
    float id = floor(q.x / 0.075), r = hash(vec2(id + 80.0, floor(a * 71.0)));
    if (q.y < 0.12 && q.y > -0.62 - 0.4 * r && fract(q.x / 4.3) < 0.72) c = mix(vec3(0.42, 0.38, 0.35), mix(vec3(0.30, 0.10, 0.12), vec3(0.09, 0.12, 0.20), step(0.5, fract(r * 9.0))), step(0.4, r)) * (0.55 + 0.6 * r);
    q = vec3(p, 0.0) + d * (0.55 / max(d.z, 1e-3));
    float x = (fract(q.x / 1.55 + a) - 0.5) * 1.55, who = floor(q.x / 1.55 + a);
    float body_ = min(length(vec2(x, (q.y - 0.36) * 0.85)) - 0.10, abs(x) - (q.y > -0.10 ? 0.20 - 0.10 * abs(q.y - 0.02) : 0.14 + 0.16 * clamp(-0.1 - q.y, 0.0, 0.7)));
    if (body_ < 0.0 && q.y < 0.50 && q.y > -0.95 && hash(vec2(who + 50.0, floor(a * 31.0))) < 0.6) c = q.y > 0.22 ? vec3(0.62, 0.55, 0.48) : mix(coat * 0.7 + 0.05, vec3(0.50, 0.47, 0.42), step(0.5, fract(a * 41.0 + who * 0.37)));
  }
  return c;
}
`;

const WALL = /* glsl */ `
    {
      vec2 m = vec2(dot(vAt.xy - vStart, dir), v); // metres along the wall and over its foot
      vec2 sharp = max(fwidth(m), vec2(1e-4));     // of a pixel
      steps(m);
      vec3 way = vPos - uEye;
      float away = length(way);
      float close = 1.0 - smoothstep(80.0, 130.0, away);
      if (close > 0.0) {
        vec3 look = way / max(away, 1e-3);
        vec3 into = vec3(dot(look.xy, dir), look.z, max(-dot(look, n), 0.015));   // the look: along the wall, up, inwards
        vec3 sun = vec3(dot(uSun.xy, dir), uSun.z, dot(uSun, n));                 // the sun: along, up, outwards
        float h = v - vLow;                        // over the ground in front of it
        float detail = 1.0 - smoothstep(14.0, 70.0, away);
        float r2 = fract(r * 7.31), r3 = fract(r * 13.7), r4 = fract(r * 23.3);
        vec4 noise = textureLod(uNoise, vPos.xy / 23.0 + vec2(vPos.z / 17.0), 0.0);
        vec4 runs = textureLod(uNoise, vec2(m.x / 3.1, m.y / 23.0) + r, 0.0);
        bool plaster = vWallPaint.a < 0.5, brick = vWallPaint.a > 0.5 && vWallPaint.a < 1.5, front = vWallPaint.a > 2.5;
        bool gate = kind == GARAGE || kind == SHED;
        bool open_ = kind == CANOPY;
        bool classic = plaster && kind != HOUSE && !gate && !open_ && height > 6.5 && height < 24.0 && r2 < 0.80;
        float key = shadowAt(vPos, n) * cloudShade(vPos);
        float low = mix(0.50, 1.0, smoothstep(-0.05, 1.5, h)); // the ground takes a part of the sky away
        vec2 lampUv = (vPos.xy + n.xy * 1.3) * uWrap;
        vec3 lamps = lampsAt(lampUv, h);
        vec3 shine = vec3(0.0);

        // ---- the wall
        // colours in the data are flags for the map; paint that has seen ten summers is paler
        vec3 paint_ = mix(vec3(dot(vWallPaint.rgb, vec3(0.32, 0.50, 0.18))), vWallPaint.rgb, brick ? 0.62 : 0.72) * mix(0.88, 1.05, side);
        float layer = plaster ? (classic && r3 < 0.22 ? SHELL : PLASTER) : brick ? BRICK : height > 26.0 ? SLABS : CONCRETE;
        float size = layer == SHELL ? SHELL_M : layer == BRICK ? BRICK_M : layer == SLABS ? 3.6 : 3.0;
        vec3 body = paint_ * mix(vec3(1.0), stuff(layer, size, m), 0.92);
        vec4 rl = relief(layer, size, m);
        vec2 bend = rl.xy * (layer == SHELL ? 0.9 : brick ? 0.8 : 0.35);
        float hollow = mix(1.0, rl.z, 0.6);
        body *= 0.90 + 0.20 * noise.z;
        // rain has washed dust down the wall
        body *= 1.0 - 0.22 * smoothstep(0.50, 0.78, runs.w * 0.6 + runs.z * 0.4) * smoothstep(0.0, 1.0, plaster || !brick ? 1.0 : 0.4);
        vec3 trim = plaster ? vec3(0.70, 0.68, 0.62) : brick ? vec3(0.50, 0.48, 0.44) : mix(paint_, vec3(0.62, 0.61, 0.58), 0.5);

        vec2 g = vec2(m.x / wide, (m.y - 0.25) / tall);
        vec2 no = floor(g);
        vec2 c = (fract(g) - vec2(0.5, 0.52)) * vec2(wide, tall); // metres from the middle of a window
        vec2 hw = half_ * vec2(wide, tall);
        bool inside = no.y >= 0.0 && no.y < floors && no.x >= 0.0 && no.x < columns;
        bool has = inside && blind < 0.5 && !gate && !open_;
        float depth = brick ? 0.13 : 0.16;
        bool steps_ = stairs > 0.5;
        if (steps_) { hw = vec2(0.62, 0.52); has = has && no.y > 0.5; }

        // ---- a little shop on the ground floor
        float sold = textureLod(uKind, (vWall.xy + dir * (no.x + 0.5) * wide - n.xy * 1.2) * uWrap, 0.0).a;
        bool trade = has && no.y == 0.0 && sold > 0.25 && !steps_;
        float group = floor(no.x * 0.5);
        float luck = hash(vec2(group + 17.0, floor(side * 4000.0) + floor(r * 255.0 + 0.5)));
        float item = floor(luck * ${(SIGNS.columns * SIGNS.rows - 0.01).toFixed(2)});
        bool door = false;
        if (trade) {
          float sill = 0.18 + 0.50 * fract(luck * 5.3);
          hw = vec2(wide * 0.5 - 0.14, (tall - 0.40 - sill) * 0.5);
          c = vec2((fract(g.x) - 0.5) * wide, m.y - sill - hw.y);
          depth = 0.10;
          // the door, beside the window of its column; walls.ts puts the steps before it
          float at_ = min(group * 2.0 + step(0.5, fract(luck * 7.0)), columns - 1.0);
          if (no.x == at_) {
            vec2 q = vec2(c.x + wide * 0.5 - 0.72, m.y - 1.12);
            door = abs(q.x) < 0.56 && q.y < 1.16;
            if (door) { c = q; hw = vec2(0.50, 1.10); }
            else if (wide > 2.4) { c.x -= 0.60; hw.x -= 0.60; }
            else hw.x = -1.0;
          }
        } else if (front && has) {
          // a glass front: panes from edge to edge, darker ones hide the floors
          hw = vec2(wide * 0.5, tall * 0.5);
          c = (fract(g) - 0.5) * vec2(wide, tall);
          depth = 0.03;
        }

        // ---- panels, their joints filled with mastic again and again
        if (!plaster && !brick && !front && layer == CONCRETE) {
          vec2 e = min(fract(g), 1.0 - fract(g)) * vec2(wide, tall);
          float mended = r2 < 0.55 ? 1.0 : 0.0;
          float ragged = (noise.w - 0.5) * 0.05;
          float seam_ = inside || m.y < 0.4 ? max(within(e.x, 0.045 + 0.04 * mended + ragged * mended, sharp.x), within(e.y, 0.045 + 0.04 * mended + ragged * mended, sharp.y)) : 0.0;
          vec3 fill = r3 < 0.5 ? paint_ * 0.42 : r3 < 0.8 ? vec3(0.52, 0.51, 0.48) : vec3(0.10, 0.10, 0.105);
          body = mix(body * (0.93 + 0.14 * hash(no + floor(r * 255.0) + 31.0)), fill, seam_ * mix(0.55, 0.85, mended));
          hollow *= 1.0 - 0.4 * within(min(e.x, e.y), 0.012, max(sharp.x, sharp.y));
        }

        // ---- what builders of the fifties loved
        if (classic) {
          float ground = no.y == 0.0 && floors > 1.5 ? 1.0 : 0.0;
          float groove = within(abs(fract((m.y - 0.25) / 0.46 + 0.5) - 0.5) * 0.46, 0.022, sharp.y) * ground;
          body *= 1.0 - 0.45 * groove;
          bend.y -= groove * 0.6;
          float course = floors > 1.5 ? abs(m.y - 0.25 - tall) : 9.0, crown = height - m.y;
          float band = within(course, 0.13, sharp.y);
          float cornice = within(abs(crown - 0.30), 0.30, sharp.y);
          float teeth = within(abs(crown - 0.44), 0.09, sharp.y) * step(0.5, fract(m.x / 0.32));
          vec2 o = abs(c) - hw;
          float surround = has && !trade ? within(max(o.x, o.y) - 0.0, 0.15, max(sharp.x, sharp.y)) : 0.0;
          body = mix(body, trim * (0.90 + 0.2 * noise.w), max(max(band, cornice), surround));
          body *= 1.0 - 0.42 * teeth - 0.30 * within(abs(crown - 0.66), 0.07, sharp.y) - 0.28 * within(abs(course + 0.0 - 0.17) , 0.035, sharp.y) * step(m.y, 0.25 + tall);
          bend.y += 0.55 * within(abs(crown - 0.05), 0.05, sharp.y);
        } else if (brick && has && !trade) {
          // a beam over every window
          float beam = within(abs(c.y - hw.y - 0.11), 0.11, sharp.y) * within(abs(c.x), hw.x + 0.16, sharp.x);
          body = mix(body, vec3(0.42, 0.41, 0.385) * stuff(CONCRETE, CONCRETE_M, m), beam);
          bend *= 1.0 - beam;
        }
        if (kind == HOUSE && has && r4 < 0.5) {
          // painted boards around the windows, shutters beside them
          vec3 coat = r2 < 0.35 ? vec3(0.10, 0.24, 0.42) : r2 < 0.6 ? vec3(0.09, 0.28, 0.17) : r2 < 0.85 ? vec3(0.66, 0.65, 0.60) : vec3(0.30, 0.15, 0.07);
          vec2 o = abs(c) - hw;
          float board = within(max(o.x, o.y), 0.10, max(sharp.x, sharp.y));
          float shutter = r4 < 0.28 && wide > 2.0 * hw.x + 1.0 ? within(abs(o.x - 0.32), 0.21, sharp.x) * within(abs(c.y), hw.y, sharp.y) : 0.0;
          body = mix(body, coat * (0.86 + 0.28 * runs.w), max(board, shutter));
          body *= 1.0 - 0.35 * shutter * within(abs(fract(c.y / 0.075) - 0.5) * 0.075, 0.009, sharp.y);
          bend *= 1.0 - max(board, shutter);
        }

        // ---- plinth, vents of the cellar
        float plinth = kind == HOUSE ? 0.28 : 0.42;
        if (!open_) {
          float foot = within(-min(plinth - m.y, 0.0), 0.0001, sharp.y) * step(m.y, plinth) + 0.0;
          foot = clamp((plinth - m.y) / sharp.y + 0.5, 0.0, 1.0);
          bool stone = r4 > 0.62 && kind != HOUSE;
          vec3 base_ = (stone ? vec3(0.20, 0.185, 0.18) * stuff(SLABS, 2.4, m) : mix(vec3(0.27, 0.262, 0.25), paint_ * 0.42, step(0.35, r4)) * stuff(CONCRETE, CONCRETE_M, m));
          vec4 rb = stone ? relief(SLABS, 2.4, m) : relief(CONCRETE, CONCRETE_M, m);
          body = mix(body, base_, foot);
          bend = mix(bend, rb.xy * 0.6, foot);
          hollow = mix(hollow, rb.z, foot);
          bend.y += 0.8 * within(abs(m.y - plinth + 0.02), 0.022, sharp.y);
          body *= 1.0 - 0.30 * within(abs(m.y - plinth + 0.07), 0.03, sharp.y);
          if (inside && kind == FLATS && no.y < 1.0) {
            vec2 hole = abs(vec2((fract(g.x) - 0.5) * wide, m.y - 0.02)) - vec2(0.20, 0.13);
            body = mix(body, vec3(0.018), clamp(0.5 - hole.x / sharp.x, 0.0, 1.0) * clamp(0.5 - hole.y / sharp.y, 0.0, 1.0) * (0.75 + 0.25 * step(0.5, fract(m.x / 0.05))));
          }
        }

        // ---- the edge of the roof
        if (!classic && kind != HOUSE && !open_) {
          float cap = within(abs(height - 0.07 - m.y), 0.07, sharp.y);
          body = mix(body, vec3(0.30, 0.31, 0.32), cap * step(m.y, height + 0.01));
          body *= 1.0 - 0.35 * within(abs(height - 0.19 - m.y), 0.05, sharp.y);
        }

        // ---- gates of garages
        if (gate && len > 2.4 && (len < 5.6 ? side < 0.55 : side > 0.35)) {
          float bay = len < 5.6 ? len : len / max(floor(len / 3.6 + 0.4), 1.0);
          float x = (fract(m.x / bay) - 0.5) * bay;
          float hx = min(bay * 0.5 - 0.30, 1.35), hy = min(height - 0.35, 2.25);
          float leaf = clamp((hx - abs(x)) / sharp.x + 0.5, 0.0, 1.0) * clamp((hy - m.y) / sharp.y + 0.5, 0.0, 1.0) * clamp((m.y + 0.5) / sharp.y + 0.5, 0.0, 1.0);
          float own = hash(vec2(floor(m.x / bay), floor(r * 255.0)));
          vec3 coat = own < 0.3 ? vec3(0.07, 0.17, 0.10) : own < 0.5 ? vec3(0.17, 0.075, 0.045) : own < 0.72 ? vec3(0.16, 0.18, 0.19) : own < 0.86 ? vec3(0.06, 0.13, 0.24) : vec3(0.36, 0.33, 0.27);
          coat = mix(coat, vec3(0.17, 0.075, 0.03), smoothstep(0.60, 0.78, runs.w * 0.5 + noise.w * 0.5) * 0.75);
          float ribs = within(abs(abs(x) - hx + 0.06), 0.03, sharp.x) + within(abs(x), 0.012, sharp.x) + within(abs(m.y - hy * 0.5), 0.025, sharp.y);
          body = mix(body, coat * (1.0 - 0.45 * min(ribs, 1.0)), leaf);
          bend = mix(bend, vec2(0.0), leaf);
          body = mix(body, vec3(0.45), within(length(vec2(x - 0.13, m.y - 1.05)), 0.035, sharp.x) * leaf);
        }
        // ---- posts of a roof without walls
        if (open_) {
          float bay = len / max(floor(len / 4.2 + 0.5), 1.0);
          float post = abs(fract(m.x / bay + 0.5) - 0.5) * bay;
          if (post > 0.07 && height - m.y > 0.24 && close > 0.5) discard;
          body = height - m.y > 0.24 ? vec3(0.17, 0.18, 0.19) : vec3(0.24, 0.26, 0.28);
          bend = vec2(0.0);
        }

        // ---- pipes: rain comes down at the corners, gas runs along the wall
        vec3 turned = vec3(0.0);
        if (!gate && !open_ && height < 19.0 && len > 6.0 && !front) {
          float x = min(m.x, len - m.x) - 0.32;
          float pipe = within(abs(x), 0.052, sharp.x) * step(0.22, h) * step(m.y, height - 0.12);
          float bow = clamp(x / 0.052, -1.0, 1.0) * (m.x < len * 0.5 ? 1.0 : -1.0);
          vec3 coat = r3 < 0.5 ? vec3(0.42, 0.43, 0.44) : r3 < 0.8 ? paint_ * 0.9 : vec3(0.24, 0.10, 0.06);
          body *= 1.0 - 0.35 * within(abs(x), 0.10, sharp.x) * (1.0 - pipe);
          coat *= 1.0 - 0.4 * within(abs(fract(h / 1.4) - 0.5) * 1.4, 0.03, sharp.y);
          float gas = 0.0;
          if (kind == FLATS && r4 < 0.6 && floors < 6.0) {
            float y = m.y - 0.25 - tall * 1.0 + 0.16;
            gas = within(abs(y), 0.026, sharp.y) * step(0.3, m.x) * step(m.x, len - 0.3);
            body *= 1.0 - 0.28 * within(abs(y + 0.05), 0.035, sharp.y) * (1.0 - gas);
            float rise = abs(fract(g.x) - 0.06) * wide;
            float up = mod(no.x + floor(r * 5.0), 5.0) == 1.0 ? within(rise, 0.016, sharp.x) * step(y, 0.0) * step(0.9, m.y) : 0.0;
            gas = max(gas, up);
          }
          body = mix(mix(body, coat, pipe), vec3(0.60, 0.40, 0.025), gas);
          bend = mix(bend, vec2(bow * 1.4, 0.0), pipe);
          bend = mix(bend, vec2(0.0, 0.5), gas);
          hollow = mix(hollow, 1.0, max(pipe, gas));
        }

        // ---- dirt from the street
        float mud = smoothstep(0.75, 0.0, h + (noise.w - 0.5) * 0.7) * 0.42 + smoothstep(0.22, 0.0, h) * 0.25;
        body = mix(body, vec3(0.125, 0.110, 0.090), mud * (1.0 - 0.7 * snowAt(vPos.z, 0.5)));
        body *= 1.0 - 0.24 * uAir.w * smoothstep(9.0, 0.0, h);

        // ---- sills, and what drips from them
        vec2 o = abs(c) - hw;
        if (has && !trade && !front) {
          float under = -c.y - hw.y;               // below the opening
          float sill = within(abs(under - 0.028), 0.028, sharp.y) * within(abs(c.x), hw.x + 0.05, sharp.x);
          float shadeUnder = smoothstep(0.20, 0.0, under - 0.05) * step(0.05, under) * within(abs(c.x), hw.x + 0.05, sharp.x);
          float drip = smoothstep(1.3, 0.0, under) * step(0.05, under) * smoothstep(0.16, 0.0, abs(abs(c.x) - hw.x)) * (0.3 + 0.7 * runs.w);
          body *= 1.0 - 0.34 * shadeUnder - 0.20 * drip;
          vec3 tin = mix(vec3(0.46, 0.47, 0.48), vec3(0.72, 0.76, 0.84), snowAt(vPos.z, 0.5));
          body = mix(body, tin, sill);
          bend = mix(bend, vec2(0.0, 0.9), sill);
        }

        vec3 nn = normalize(n + (vec3(dir, 0.0) * bend.x + vec3(0.0, 0.0, bend.y)) * detail * 0.75);
        vec3 seen = body * (daylight(nn, 0.9, key, low * mix(1.0, 0.45 + 0.55 * hollow, detail)) + lamps * 0.85);

        // ---- windows
        float hole = has ? clamp(0.5 - o.x / sharp.x, 0.0, 1.0) * clamp(0.5 - o.y / sharp.y, 0.0, 1.0) : 0.0;
        if (hole > 0.0) {
          vec2 p = clamp(c, -hw + 0.002, hw - 0.002);
          vec2 t2 = (sign(into.xy + 1e-5) * hw - p) / (abs(into.xy) + 1e-4) * sign(into.xy + 1e-5);
          float t = min(t2.x, t2.y), tz = depth / into.z;
          vec3 at = vec3(p, 0.0) + into * min(t, tz);
          // does the sun find its way in there?
          vec2 back = at.xy + sun.xy * (at.z / max(sun.z, 0.03));
          vec2 lit2 = clamp((hw - abs(back)) / (sharp + 0.012) + 0.5, 0.0, 1.0);
          float lit = key * lit2.x * lit2.y * step(0.0, sun.z);
          vec3 part;
          bool wood = !front && !trade && fract(dice * 7.13 + r) > 0.80;
          vec3 frame = trade ? (luck < 0.5 ? vec3(0.055, 0.058, 0.062) : vec3(0.62, 0.63, 0.64)) : front ? mix(vec3(0.10, 0.105, 0.11), vWallPaint.rgb * 0.5, 0.4) : wood ? (dice2 < 0.5 ? vec3(0.21, 0.115, 0.06) : vec3(0.50, 0.49, 0.44)) : kind == OFFICE || kind == INDUSTRY ? vec3(0.34, 0.35, 0.36) : vec3(0.80, 0.81, 0.815);
          if (t < tz) {
            bool flank = t2.x < t2.y;
            vec3 rn = flank ? vec3(-dir * sign(into.x), 0.0) : vec3(0.0, 0.0, -sign(into.y));
            vec3 rb = !flank && into.y < 0.0 ? mix(vec3(0.42, 0.43, 0.44), vec3(0.72, 0.76, 0.84), snowAt(vPos.z, 0.5)) : mix(paint_, vec3(0.66, 0.65, 0.62), 0.55);
            part = rb * (daylight(rn, 0.4, lit, low * (0.85 - 2.2 * at.z)) + lamps * 0.4);
          } else {
            // sashes of equal width, a small one on top of the old ones
            float sash = door ? 2.0 * hw.x : 2.0 * hw.x / clamp(floor(2.0 * hw.x / (trade ? 1.35 : front ? 1.30 : 0.78) + 0.30 + 0.5 * dice), 1.0, 9.0);
            float post = abs(fract((at.x + hw.x) / sash + 0.5) - 0.5) * sash;
            float thick = door ? 0.075 : trade ? 0.032 : front ? 0.035 : 0.058;
            float rim = hw.y - abs(at.y);
            float cross_ = wood ? abs(at.y - hw.y * 0.45) : door ? abs(at.y + hw.y - 0.12) - 0.10 : trade && luck > 0.35 ? abs(at.y - hw.y + 0.55) : front ? abs(at.y - hw.y + 0.95) : 9.0;
            float bars = max(max(within(post, thick, sharp.x), within(rim, thick, sharp.y)), within(cross_, thick * 0.7, sharp.y));
            // a pane is never quite plane, and no two look the same way
            vec2 wave = (textureLod(uNoise, at.xy * 0.35 + dice * 7.0, 0.0).xy - 0.5) * 0.030 + (vec2(dice, dice2) - 0.5) * 0.022;
            vec3 pn = normalize(n + vec3(dir * wave.x, wave.y));
            vec3 mirror = mirrored(reflect(look, pn));
            float f0 = (front ? 0.26 : 0.11) + (front ? 0.74 : 0.89) * pow(1.0 - clamp(into.z, 0.0, 1.0), 5.0);
            vec3 pane_;
            if (trade) {
              vec3 coat = textureLod(uSigns, (vec2(mod(item, ${SIGNS.columns.toFixed(1)}), floor(item / ${SIGNS.columns.toFixed(1)})) + vec2(0.006, 0.5)) / vec2(${SIGNS.columns.toFixed(1)}, ${SIGNS.rows.toFixed(1)}), 0.0).rgb;
              coat *= coat;
              int what = sold > 0.75 ? INSIDE[int(item)] : int(sold * 10.0 - 2.5);
              vec3 goods = store(at.xy + vec2(0.0, door ? -0.3 : 0.0), into, luck, what, coat);
              // shops are lit in the evening, some of them all night
              float open_ = on * (0.55 + 0.45 * fract(luck * 19.0)) + 0.10;
              pane_ = goods * (uUp * 0.085 + vec3(0.050));
              shine = goods * vec3(1.0, 0.90, 0.74) * 1.15 * open_ * uNight * (1.0 - f0);
              if (what == 3 && !door) {
                // the whole glass covered with a picture, as many like it
                vec2 q = at.xy / hw;
                vec3 film = mix(coat, vec3(0.62, 0.60, 0.55), step(0.15, q.y - 0.35 * sin(q.x * 2.1 + luck * 20.0)));
                film = mix(film, vec3(0.70, 0.52, 0.08), step(abs(q.y - 0.05), 0.045) * step(abs(q.x), 0.8));
                film = mix(film, vec3(0.62), step(abs(q.y + 0.30), 0.09) * step(abs(q.x), 0.62) * step(0.3, fract(at.x * 5.0 + sin(at.x * 23.0) * 0.2)));
                pane_ = mix(pane_, film * (daylight(n, 0.6, lit, low) * 0.62), 0.93);
                shine *= 0.10;
              }
              // paper with prices, hours on the door
              if (door) {
                vec2 q = abs(at.xy - vec2(0.12, 0.28)) - vec2(0.13, 0.17);
                if (max(q.x, q.y) < 0.0) { pane_ = mix(coat, vec3(0.66), step(0.5, fract(at.y * 14.0))) * uUp * 0.7; shine *= 0.15; }
                float grip = within(abs(at.x - 0.33), 0.016, sharp.x) * step(abs(at.y + 0.05), 0.35);
                pane_ = mix(pane_, vec3(0.55) * uUp, grip);
              }
            } else if (front && at.y > hw.y - 0.95) {
              pane_ = vWallPaint.rgb * 0.10 * uUp;
            } else {
              vec2 how;
              vec3 room = behind(at.xy, into, hw, fract(dice2 * 17.3), fract(dice * 23.9), detail, how);
              if (steps_) { room = vec3(0.50, 0.52, 0.50); how = vec2(0.9, 0.0); }
              pane_ = room * mix(uUp * 0.055, uUp * 0.34 + uSunLight * max(sun.z, 0.0) * lit * 0.55, how.y);
              pane_ *= front ? vWallPaint.rgb * 1.6 : vec3(1.0);
              shine = room * tint * on * power * how.x * 1.9 * uNight * (1.0 - f0);
            }
            part = mix(pane_, mirror, f0);
            // the sun itself in the glass
            part += uSunLight * lit * pow(max(dot(reflect(look, pn), uSun), 0.0), 900.0) * 14.0;
            vec3 fr = frame * (daylight(n, 0.5, lit, low * 0.85) + lamps * 0.6);
            part = mix(part, fr, bars);
            shine *= 1.0 - bars;
          }
          seen = mix(seen, part, hole);
          shine *= hole;
        }

        // ---- the board over a shop; whoever has a name on the map hangs one up himself, see signs.ts
        if (trade && sold > 0.75) {
          float top_ = 0.25 + tall + 0.05, y = top_ - m.y;
          float from = group * 2.0 * wide, to = min(from + 2.0 * wide, columns * wide);
          float w = min((to - from) * 0.5 - 0.12, 2.1), x = m.x - 0.5 * (from + to);
          float board = within(abs(y - 0.30), 0.27, sharp.y) * within(abs(x), (to - from) * 0.5 - 0.05, sharp.x);
          vec2 q = vec2(x / (2.0 * w) + 0.5, 0.5 - (y - 0.30) / (0.25 * w));
          vec2 cellUv = vec2(mod(item, ${SIGNS.columns.toFixed(1)}), floor(item / ${SIGNS.columns.toFixed(1)}));
          vec2 grad = sharp / vec2(2.0 * w * ${SIGNS.columns.toFixed(1)}, 0.25 * w * ${SIGNS.rows.toFixed(1)});
          vec2 size_ = vec2(${SIGNS.columns.toFixed(1)}, ${SIGNS.rows.toFixed(1)});
          vec4 ink = textureGrad(uSigns, (cellUv + clamp(vec2(q.x, 1.0 - q.y), 0.01, 0.99)) / size_, vec2(grad.x, 0.0), vec2(0.0, grad.y));
          vec4 ground = textureLod(uSigns, (cellUv + vec2(0.006, 0.5)) / size_, 0.0);
          vec3 board_ = q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ? ink.rgb : ground.rgb;
          board_ *= board_;
          seen = mix(seen, board_ * (daylight(n, 0.7, key, 0.95) + lamps * 0.4), board);
          shine = mix(shine, board_ * (0.35 + 1.0 * dot(board_, vec3(0.33))) * 1.5 * step(0.12, dice2 * 0.5 + luck * 0.5) * uNight, board);
          seen *= 1.0 - 0.38 * within(abs(y - 0.62), 0.06, sharp.y) * (1.0 - board);
        }

        colour = mix(colour, seen, close);
        glow = mix(glow, shine * uDim, close);
      }
    }
`;

const ROOF = /* glsl */ `
    {
      bool steep = n.z < 0.996;
      vec2 down = steep ? normalize(n.xy) : vec2(0.0, 1.0);
      vec2 m = vec2(dot(vAt.xy, vec2(-down.y, down.x)), dot(vAt.xy, down) / max(n.z, 0.3));
      vec2 sharp = max(fwidth(m), vec2(1e-4));
      steps(m);
      float away = distance(vPos, uEye);
      float close = 1.0 - smoothstep(80.0, 130.0, away);
      if (close > 0.0) {
        float key = cloudShade(vPos) * shadowAt(vPos, n);
        vec3 seen;
        if (!gl_FrontFacing) {
          // boards under the eaves
          vec3 wood = mix(vec3(0.34, 0.25, 0.16), vec3(0.50, 0.49, 0.46), step(0.5, fract(r * 9.7)));
          float gap = within(abs(fract(m.x / 0.12) - 0.5) * 0.12, 0.006, sharp.x);
          seen = wood * (1.0 - 0.6 * gap) * (daylight(vec3(0.0, 0.0, -1.0), 0.0, 0.0, 0.6) * 0.8 + lampsAt(vPos.xy * uWrap, 3.0) * 0.4);
        } else {
          float white = snowAt(vPos.z, 0.5) * (1.0 - bare);
          vec2 bend = vec2(0.0);
          vec3 tone = base;
          if (steep) {
            // waves of slate, tiles pressed into sheets, ribs
            float form = fract(r * 11.9), wave = form < 0.35 ? 0.15 : form < 0.7 ? 0.19 : 0.32;
            float p = fract(m.x / wave), fine = 1.0 - smoothstep(0.15, 0.5, sharp.x / wave);
            bend.x = (form < 0.7 ? sin(p * 6.2831853) * 0.45 : (step(p, 0.08) - step(0.92, p)) * 0.8) * fine;
            float row = form < 0.35 ? 1.4 : 0.35;
            float lap = within(abs(fract(m.y / row) - 0.04) * row, 0.018, sharp.y) * (form < 0.7 ? 1.0 : 0.0);
            tone *= 1.0 - 0.35 * lap;
            tone *= 0.88 + 0.24 * textureLod(uNoise, m / vec2(2.3, 9.0), 0.0).w;
            bend *= 1.0 - 0.75 * white;
          } else {
            vec4 rl = relief(ASPHALT, ASPHALT_M, m);
            tone *= mix(stuff(ASPHALT, ASPHALT_M, m), stuff(POWDER, POWDER_M, m), white);
            bend = rl.xy * 0.4 * (1.0 - white);
          }
          vec3 nn = normalize(n + vec3(vec2(-down.y, down.x) * bend.x + down * bend.y, 0.0));
          seen = tone * (daylight(nn, 1.0, key, 1.0) + lampsAt(vPos.xy * uWrap, 5.0) * 0.5);
          seen += uSunLight * key * pow(max(dot(nn, normalize(uSun - normalize(vPos - uEye))), 0.0), 40.0) * 0.10 * (steep ? 1.0 : 0.0);
        }
        colour = mix(colour, seen, close);
      }
    }
`;

export const FACADE = { functions: FUNCTIONS, wall: WALL, roof: ROOF };
