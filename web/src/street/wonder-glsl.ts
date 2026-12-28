/**
 * How the surprises look: the ghost of a tram, a flying saucer, the beast of the lake, and light
 * that has no body at all. Parts of the shaders in still.ts.
 */
import type { STUFF } from './mold.ts';

type Is = Record<(typeof STUFF)[number], string>;

/** Which part of a thing a pixel belongs to: the fourth number of its tone, in steps of 1/255. */
export const GHOST = { plain: 0, right: 1, left: 2, cab: 3, front: 4, rear: 5, roof: 6, seat: 7, strap: 8, ceiling: 9, tube: 10, wheel: 11, lamp: 12, floor: 13 } as const;
export const SAUCER = { hull: 0, belly: 1, collar: 2, dome: 3, hatch: 4, lamp: 5 } as const;
export const BEAST = { neck: 0, eye: 1, hump: 2, tail: 3 } as const;
/** Up to `halo` they always look at whoever looks at them; their normal says how far they reach to each side, in units of 4 m. */
export const GLARE = { mist: 0, flare: 1, spark: 2, runner: 3, mote: 4, halo: 5, beam: 6, road: 7, wire: 8, shaft: 9, pool: 10, foam: 11 } as const;
/** Metres from the ground to the saucer, from its middle down to its hatch and out to its lamps, how many of those there are; half of the width of the light in the hatch and on the ground. */
export const HOVER = { high: 16, hatch: 1.4, ring: 6.35, lamps: 24, narrow: 1.35, wide: 4.6 } as const;
const f = (n: number) => n.toFixed(3);

/** The lamps around the saucer: three lights run around it, and every lamp has a colour of its own. */
const RUNNER = /* glsl */ `
vec3 runner(float i) {
  float k = mod(i, 4.0);
  vec3 tint = k < 0.5 ? vec3(1.0, 0.13, 0.07) : k < 1.5 ? vec3(1.0, 0.60, 0.10) : k < 2.5 ? vec3(0.12, 1.0, 0.42) : vec3(0.14, 0.46, 1.0);
  return tint * (0.07 + exp(-3.6 * fract(uTime * 0.8 - i / 8.0)));
}`;

/** Before main() of the vertex shader. */
export const WONDER_HELP = RUNNER;

/** Before a thing is turned. Reads and changes `place`. */
export const WONDER_SHAPE = (is: Is): string => /* glsl */ `
  int part = int(aTone.a * 255.0 + 0.5);
  if (${is.ghost} && part == ${GHOST.strap}) {
    // they hang from a rail, 2.47 m over the ground, and swing
    float low = max(2.47 - aPlace.z, 0.0);
    place.xy += vec2(0.09 * sin(uTime * 1.7 + aPlace.y * 1.3), 0.20 * sin(uTime * 2.3 + aPlace.y * 0.45)) * low;
  }
  if (${is.hide} && part <= ${BEAST.eye}) {
    // its head turns to whoever looks, as far as such a neck can; aLook.z says how much it wants to
    vec2 to = uEye.xy - uBlock.xy - aSpot.xy, ahead = vec2(sin(aSpot.w), cos(aSpot.w));
    float high = smoothstep(0.7, 2.9, aPlace.z), before = dot(to, ahead) / max(length(to), 1e-3), aside = clamp(atan(dot(to, vec2(ahead.y, -ahead.x)), dot(to, ahead) + 1e-4), -1.35, 1.35);
    float a = (aside * smoothstep(-0.85, -0.45, before) * aLook.z + 0.16 * sin(uTime * 0.43)) * high, sa = sin(a), ca = cos(a);
    mat2 aside_ = mat2(ca, -sa, sa, ca);
    place.xy = aside_ * (place.xy - vec2(0.0, 0.12)) + vec2(0.10 * sin(uTime * 0.6) * high, 0.12 + 0.09 * sin(uTime * 0.9) * high);
    place.z += 0.05 * sin(uTime * 0.9 + 0.8) * high;
    face.xy = aside_ * face.xy;
  }
  float risen = 0.0;
  if (${is.glare} && part == ${GLARE.mote}) {
    // snow that the light takes with it, in a spiral; its place says where it begins: turn, share of the way out, share of the way up
    risen = fract(aPlace.z + uTime * (0.045 + 0.05 * aTone.r));
    float a = aPlace.x + uTime * 0.6 + risen * 4.0, wide = mix(${f(HOVER.wide)}, ${f(HOVER.narrow)}, risen) * aPlace.y;
    place = vec3(cos(a) * wide, sin(a) * wide, risen * ${f(HOVER.high - HOVER.hatch)} - ${f(HOVER.high)});
  }`;

/** After it: `p` is counted from the anchor. */
export const WONDER_PLACE = (is: Is): string => /* glsl */ `
  bool sprite = ${is.glare} && part <= ${GLARE.halo};
  if (sprite) {
    vec3 right = vec3(modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0]), over = vec3(modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1]);
    p += (right * aRun.x * aFace.x + over * aRun.y * aFace.y) * (4.0 / 127.0);
  }`;

/** At the very end. */
export const WONDER_LAST = (is: Is): string => /* glsl */ `
  if ${is.glare} {
    vRun.z = p.z - aSpot.z;
    vec3 back_ = normalize(uEye - vPos + 1e-4);
    // where on the screen the tram goes, for the mist it pulls along
    if (part == ${GLARE.mist}) vTone.r = dot(vec2(modelViewMatrix[0][0], modelViewMatrix[1][0]), vec2(s, c));
    // a lamp dazzles only those it looks at
    if (part == ${GLARE.flare}) vTone.rgb *= 0.12 + 0.88 * smoothstep(-0.1, 0.9, dot(back_, vec3(s, c, 0.0)));
    if (part == ${GLARE.runner}) vTone.rgb = runner(floor(aTone.r * 255.0 + 0.5)) * (0.45 + 0.55 * smoothstep(-0.2, 0.7, dot(back_.xy, normalize(p.xy - aSpot.xy + 1e-4))));
    if (part == ${GLARE.mote}) vTone.r = smoothstep(0.0, 0.06, risen) * smoothstep(1.0, 0.75, risen);
    if (part == ${GLARE.halo} && aPlace.z < 0.0) vTone.rgb *= smoothstep(0.0, 0.9, -back_.z);
    // light on the ground lies a little nearer to the eye than the ground, which is never quite flat
    if (part == ${GLARE.road} || part >= ${GLARE.pool}) {
      vec4 q = projectionMatrix * modelViewMatrix * vec4(p + (uEye - uBlock.xyz - p) * 0.035, 1.0);
      if (q.w > 0.01) gl_Position.z = q.z / q.w * gl_Position.w;
    }
  }`;

/** What the branches below need before main(). */
export const WONDER_TOOLS = /* glsl */ `
${RUNNER}
float boxed(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
/** How much of a pixel e metres wide lies inside of an outline; the same for a line along it, w to each side. */
float filled(float d, float e) { return clamp(0.5 - d / e, 0.0, 1.0); }
float lined(float d, float w, float e) { return clamp((w - abs(d)) / e + 0.5, 0.0, 1.0) * min(w * 2.2 / e + 0.1, 1.0); }
/** The number of the line, one unit high: metres from its stroke. */
float six(vec2 p) {
  float bowl = abs(length(p + vec2(0.0, 0.20)) - 0.21), stem = abs(length(p - vec2(0.504, -0.20)) - 0.714);
  return min(bowl, max(stem, max(max(p.y - 0.45, -0.20 - p.y), p.x - 0.2))) - 0.075;
}
/** Two clouds that stand in the street while something drives through them, 0..1. */
float wisps(vec3 p) {
  return textureLod(uNoise, vec2((p.x + p.y) * 0.10, p.z * 0.16 - uTime * 0.03), 0.0).z * 0.55 + textureLod(uNoise, vec2((p.x - p.y) * 0.27 + uTime * 0.04, p.z * 0.37 - uTime * 0.05), 0.0).w * 0.45;
}
`;

const GHOSTLY = /* glsl */ `
    // KTM-5, built in Ust-Katav; u = metres along it and over the rails, e = metres in a pixel
    int part = int(vPart * 255.0 + 0.5);
    bool within = !gl_FrontFacing;
#ifdef LIGHT
    // every wall is there twice: first those behind the seats are drawn, then those before them
    if (within != (vTone.r < 0.5)) discard;
#endif
    vec2 u = r;
    float e = max(max(px.x, px.y), 1e-3), z = vRun.z, closely = floor(vLook.w) * 0.01, flash = fract(vLook.w);
    // whatever shines at night has to shine brighter by day
    float power = mix(9.0, 1.0, uNight);
    vec3 pale = vec3(0.56, 0.78, 1.0), warm = vec3(1.0, 0.58, 0.24);
    vec3 here = uUp * 0.95 + uSunLight * 0.14 + uMoonLight * 0.26 + lampsAt(vAt.xy, z) * 0.20;
    float wisp = wisps(vPos), afar = smoothstep(12.0, 70.0, far);
    // the lamps in it flicker when the wire sparks, and once in a while for no reason
    float lit = (1.0 - 0.65 * flash) * (1.0 - 0.35 * step(0.965, hash(vec2(floor(uTime * 9.0), 5.0))));
    float much = 0.54, edge = 0.0, glass = 0.0, dark = 0.0;
    vec3 own = vec3(0.0), m = n;
    if (part == ${GHOST.right} || part == ${GHOST.left}) {
      float a = abs(u.x), leaf = 0.0, door = 0.0, ribs = step(0.93, u.y) * step(u.y, 1.585);
      vec2 w = vec2((fract((u.x + 5.95) / 1.32222) - 0.5) * 1.32222, u.y - 2.19);
      vec2 wide = vec2(0.585, 0.475);
      if (part == ${GHOST.right}) {
        if (a > 0.75 && a < 4.75) w.x = (fract((a - 0.75) / 1.33333) - 0.5) * 1.33333;
        else {
          // folding doors: four leaves in the middle, two at each end
          float x = a < 0.75 ? u.x : a - 5.35, half_ = a < 0.75 ? 0.72 : 0.50, one = a < 0.75 ? 0.36 : 0.50;
          float d = boxed(vec2(x, u.y - 1.55), vec2(half_, 1.13) - 0.05) - 0.05;
          door = filled(d, e);
          leaf = (fract((x + half_) / one) - 0.5) * one;
          edge = max(lined(d, 0.016, e), door * lined(abs(leaf) - 0.5 * one, 0.007, e));
          w = vec2(leaf, u.y - 1.84);
          wide = vec2(0.5 * one - 0.050, 0.72);
          ribs = 0.0;
        }
      }
      float d = boxed(w, wide - 0.08) - 0.08;
      float bars = door > 0.5 ? 0.0 : max(lined(w.y - 0.16, 0.012, e), lined(w.x, 0.010, e) * step(0.16, w.y));
      glass = filled(d, e) * (1.0 - bars);
      edge = max(edge, max(0.8 * lined(d - 0.016, 0.010, e), bars * filled(d, e) * 0.55));
      // rubber around the panes: a small roll that catches the light
      m = normalize(m + rise * sign(w.y) * 0.5 * lined(d - 0.016, 0.016, e));
      // corrugated below the windows, a finger wide each
      float wave = (u.y - 0.93) * 109.3, fine = smoothstep(0.030, 0.010, px.y);
      m = normalize(m + rise * cos(wave) * 0.75 * ribs * fine);
      much += ribs * fine * 0.20 * sin(wave);
      edge = max(edge, ribs * fine * 0.42 * smoothstep(0.55, 1.0, sin(wave)));
      // strips of steel along it, seams between the sheets
      edge = max(edge, max(max(lined(u.y - 1.622, 0.012, e), lined(u.y - 0.905, 0.010, e)), max(lined(u.y - 0.785, 0.008, e), lined(u.y - 2.775, 0.012, e))) * (1.0 - 0.8 * door));
      edge = max(edge, 0.45 * lined((fract(u.x / 2.65 + 0.27) - 0.5) * 2.65, 0.005, e) * (1.0 - door) * (1.0 - glass) * step(0.8, u.y));
      // the skirt gives way to the wheels
      float hole = max(abs(a - 3.75) - 1.30 - 0.55 * (0.76 - u.y), u.y - 0.76);
      if (hole < 0.0) discard;
      edge = max(edge, lined(hole, 0.012, e) * 0.6);
    } else if (part == ${GHOST.cab}) {
      vec2 w = vec2(u.x - 0.80, u.y - 2.19);
      float d = boxed(w, vec2(0.50, 0.475) - 0.10) - 0.10, bars = lined(w.x + 0.08, 0.012, e);
      glass = filled(d, e) * (1.0 - bars);
      edge = max(max(lined(d - 0.018, 0.014, e), bars * filled(d, e) * 0.7), max(max(lined(u.y - 1.622, 0.012, e), lined(u.y - 0.905, 0.010, e)), lined(boxed(vec2(u.x - 0.80, u.y - 1.26), vec2(0.52, 0.32)), 0.007, e) * 0.7));
    } else if (part == ${GHOST.front} || part == ${GHOST.rear}) {
      bool ahead = part == ${GHOST.front};
      vec2 w = vec2(u.x, u.y - 2.20);
      float d = boxed(w, vec2(0.86, ahead ? 0.51 : 0.46) - 0.11) - 0.11;
      glass = filled(d, e);
      edge = max(lined(d - 0.024, 0.018, e), max(lined(u.y - 1.640, 0.010, e), lined(u.y - 0.60, 0.010, e)));
      if (ahead) {
        // the line it ran on: six, black on a lit plate
        vec2 g = vec2(-u.x, u.y - 2.53);
        float plate = filled(boxed(g, vec2(0.27, 0.165) - 0.02) - 0.02, e), ink = filled(six(g / 0.27) * 0.27, e);
        own += vec3(1.0, 0.86, 0.62) * plate * (1.0 - 0.97 * ink) * 1.5 * power * mix(0.45, 1.0, lit);
        much = max(much, plate);
        glass *= 1.0 - plate;
        dark = plate;
        // wipers, asleep
        edge = max(edge, 0.7 * glass * max(lined(boxed(vec2(u.x + 0.40 - 0.35 * (u.y - 1.75), u.y - 1.98), vec2(0.0, 0.24)), 0.009, e), lined(boxed(vec2(u.x - 0.42 - 0.35 * (u.y - 1.75), u.y - 1.98), vec2(0.0, 0.24)), 0.009, e)));
        // two orange lamps over the round ones
        own += vec3(1.0, 0.36, 0.04) * filled(boxed(vec2(abs(u.x) - 0.83, u.y - 1.36), vec2(0.055, 0.03)) - 0.01, e) * 0.9 * power;
      } else {
        float d2 = boxed(vec2(abs(u.x) - 0.82, u.y - 1.30), vec2(0.055, 0.105)) - 0.015;
        own += vec3(1.0, 0.03, 0.02) * filled(d2, e) * 1.6 * power;
        edge = max(edge, lined(d2 - 0.012, 0.008, e));
      }
    } else if (part == ${GHOST.roof}) {
      much = 0.42;
      edge = 0.5 * lined((fract(u.y / 1.5) - 0.5) * 1.5, 0.012, e);
    } else if (part == ${GHOST.seat} || part == ${GHOST.strap}) {
      much = 0.95;
      dark = 1.0;
      own = warm * (0.012 + 0.10 * max(n.z, 0.0)) * lit * power + pale * here * 0.10;
    } else if (part == ${GHOST.ceiling}) {
      // bright beside its lamps, brown between them
      float off = abs(abs(u.x - 1.12) - 0.62);
      much = 0.92;
      dark = 1.0;
      own = warm * (0.10 + 0.42 * exp(-off * off * 26.0)) * (0.85 + 0.3 * wisp) * lit * power * (1.0 - 0.5 * lined((fract(u.y / 1.45) - 0.5) * 1.45, 0.012, e));
    } else if (part == ${GHOST.tube}) {
      much = 1.0;
      dark = 1.0;
      own = vec3(1.0, 0.80, 0.52) * 2.6 * lit * power;
    } else if (part == ${GHOST.wheel}) {
      float d = length(u), turn = atan(u.y, u.x + 1e-5) + vLook.z / 0.35;
      if (d > 0.35) discard;
      much = 0.62;
      edge = max(max(lined(d - 0.325, 0.016, e), lined(d - 0.075, 0.010, e)), lined(length(vec2((fract(turn * 0.95493) - 0.5) * 1.0472 * d, d - 0.19)) - 0.035, 0.008, e));
    } else if (part == ${GHOST.lamp}) {
      float d = length(u) / 0.115;
      much = 1.0;
      dark = 1.0;
      own = mix(vec3(1.0, 0.80, 0.50) * 1.4, vec3(1.0, 0.94, 0.80) * 11.0, smoothstep(0.95, 0.25, d)) * mix(0.75, 1.0, lit) * mix(1.6, 1.0, uNight);
    } else if (part == ${GHOST.floor}) {
      much = 0.55;
      dark = 1.0;
      own = warm * 0.030 * lit * power;
    }
    // the closer one comes, the less of a wall there is, and the more light at its edges
    float level = clamp(abs(dot(look, m)), 0.0, 1.0), rim = pow(1.0 - level, 3.0);
    float low = smoothstep(0.02, 1.05, z + (wisp - 0.5) * 1.5);
    much = much * (0.62 + 0.76 * wisp) * mix(1.0, 0.86, closely * (1.0 - dark));
    // from afar it has to be brighter, or it drowns between the lamps of the street
    vec3 cold = pale * (here + (0.075 + 0.085 * afar) * uNight) * (0.70 + 0.8 * wisp);
    if (within && part >= ${GHOST.right} && part <= ${GHOST.roof}) {
      // the walls seen from inside, in the light of the lamps
      own *= 0.15;
      cold = mix(cold * 0.6, warm * (0.035 + 0.075 * smoothstep(1.0, 2.7, z)) * lit * power, 0.75);
      much *= 0.95;
    }
    vec3 c = mix(cold * (0.8 + 1.7 * rim) + pale * (here * 0.6 + (0.10 + 0.10 * afar) * uNight) * edge + pale * (0.10 * uNight + here * 0.7) * rim, own, dark);
    much = max(much, max(edge * 0.95, min(rim * 1.1, 0.9)) * (1.0 - dark));
    if (glass > 0.0) {
      // steam of warm breath on the panes; from afar nobody sees that there are seats behind them
      float steam = within ? 0.06 : mix(0.20 + 0.16 * wisp, 0.62, afar);
      vec3 shown = warm * (0.055 + 0.12 * smoothstep(1.5, 2.7, z) + 0.06 * afar) * lit * power + skyColour(vec3(reflect(look, m).xy, 0.4)) * (0.05 + rim * 0.6);
      much = mix(much, max(steam, rim * 0.8), glass);
      c = mix(c, shown, glass);
    }
    if (dark < 0.5) c += own;
    // a spark over it lights up the whole roof for a moment
    c += vec3(0.42, 0.62, 1.0) * flash * smoothstep(1.4, 3.1, z) * (0.10 + 0.8 * rim + 0.4 * edge) * power;
    // it comes out of nothing in shreds
    float there = floor(vLook.y / 65536.0) / 255.0;
    cover = clamp(much * low, 0.0, 1.0) * smoothstep(0.98 - there * 1.25, 1.27 - there * 1.25, 0.55 + 0.45 * wisp) * mix(1.0, 0.45 + 0.55 * uDim, uNight);
    if (cover < 0.01) discard;
#ifdef LIGHT
    fragColour = vec4(air(c, vPos) * cover, cover);
#else
    if (cover < 0.98) cover += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.25;
    fragColour = vec4(air(c, vPos), cover);
#endif
    return;`;

/** What shines out of the hatch. */
const RAY = 'vec3(0.62, 1.0, 0.84)';

const SAUCERY = /* glsl */ `
    // r.x = around it, a step for every lamp; r.y = metres from its axis; vRun.z = metres over its middle
    int part = int(vPart * 255.0 + 0.5);
    float out_ = max(r.y, 1e-3), step_ = ${f((2 * Math.PI) / HOVER.lamps)} * out_, e = max(px.y, 1e-3), z = vRun.z, there = floor(vLook.y / 65536.0) / 255.0;
    float power = mix(5.0, 1.0, uNight), beside = (fract(r.x) - 0.5) * step_, key = shadowAt(vPos, n) * cloudShade(vPos);
    vec3 axis = vec3(n.xy / max(length(n.xy), 1e-4), 0.0), along = vec3(-axis.y, axis.x, 0.0);
    vec3 warm = vec3(1.0, 0.60, 0.25), ray = ${RAY}, c = vec3(0.0);
    if (part == ${SAUCER.dome}) {
      // through the glass one sees the plane in the middle that looks at us: so its pilot always looks back
      float level = max(length(look.xy), 1e-3);
      vec2 flat_ = look.xy / level, own = axis.xy * out_;
      vec2 q_ = vec2(dot(own, vec2(flat_.y, -flat_.x)), z - look.z * dot(own, flat_) / level);
      vec3 inside = warm * (0.16 + 0.85 * exp(-max(q_.y - 1.5, 0.0) * 1.5) + 0.35 * exp(-dot(q_ - vec2(0.0, 1.5), q_ - vec2(0.0, 1.5)) * 1.2));
      vec2 h = q_ - vec2(0.03 * sin(uTime * 0.7), 2.26);
      h.x *= 1.0 + 0.9 * smoothstep(0.10, -0.32, h.y);
      float soft = max(e, 0.006), head = filled((length(h / vec2(0.30, 0.33)) - 1.0) * 0.30, soft), trunk = filled((length((q_ - vec2(0.0, 1.52)) / vec2(0.30, 0.42)) - 1.0) * 0.30, soft);
      // it waves to whoever comes close
      vec2 hand = vec2(0.50 + 0.10 * sin(uTime * 7.0), 2.22), elbow = vec2(0.46, 1.78), a = q_ - elbow, b = hand - elbow;
      float arm = min(length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) - 0.040, length(q_ - hand) - 0.075);
      a = q_ - vec2(0.22, 1.72); b = elbow - vec2(0.22, 1.72);
      arm = min(arm, length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) - 0.045);
      float who = max(max(head, trunk), filled(arm, soft) * step(0.4, vLook.z));
      vec3 being = vec3(0.10, 0.24, 0.15) * (0.10 + 0.50 * smoothstep(2.5, 1.4, q_.y) + 0.5 * pow(clamp(length(h / vec2(0.30, 0.33)), 0.0, 1.0), 4.0) * head);
      vec2 eye = vec2(abs(h.x) - 0.135, h.y + 0.02);
      eye = vec2(0.86 * eye.x + 0.5 * eye.y, 0.86 * eye.y - 0.5 * eye.x);
      being = mix(being, vec3(0.006, 0.008, 0.010), filled((length(eye / vec2(0.105, 0.062)) - 1.0) * 0.062, soft) * step(0.03, abs(sin(uTime * 0.37))));
      being += vec3(1.0) * filled(length(eye - vec2(-0.02, 0.026)) - 0.014, soft) * head;
      // and wears a skullcap from the Green Bazaar: velvet with a gold zigzag
      vec2 cap = h - vec2(0.0, 0.18);
      float hat = filled(max((length(cap / vec2(0.262, 0.185)) - 1.0) * 0.185, -cap.y - cap.x * cap.x * 0.5), soft), zigzag = lined(cap.y - 0.030 - 0.045 * abs(fract(cap.x * 11.0) * 2.0 - 1.0), 0.010, soft);
      being = mix(being, mix(vec3(0.300, 0.020, 0.045) * (0.8 + 1.5 * max(cap.y, 0.0)), vec3(1.0, 0.62, 0.17) * 0.9, max(zigzag, lined(cap.y - 0.008 + cap.x * cap.x * 0.5, 0.008, soft))), hat);
      who = max(who, hat);
      inside = mix(inside, being, who);
      vec3 back = reflect(look, n);
      float f = 0.04 + 0.96 * pow(clamp(1.0 - facing, 0.0, 1.0), 5.0);
      c = inside * mix(1.8, 1.0, uNight) * (1.0 - f) + around(vec3(back.xy, abs(back.z)), vec3(0.0)) * f + uSunLight * key * pow(max(dot(back, uSun), 0.0), 400.0) * 3.0 + uMoonLight * pow(max(dot(back, uMoon), 0.0), 300.0) * 6.0;
      // eight ribs of steel
      float rib = lined((fract(r.x / 3.0) - 0.5) * 3.0 * step_, 0.022, e);
      c = mix(c, vec3(0.16) * daylight(n, 0.9, key, 1.0) + warm * 0.02, rib * step(0.12, out_));
    } else if (part == ${SAUCER.hatch}) {
      c = ray * (1.6 + 3.6 * smoothstep(1.25, 0.1, out_)) * (0.72 + 0.28 * smoothstep(0.35, 0.65, abs(fract(out_ * 3.2) - 0.5) * 2.0)) * power * there + 0.02;
    } else if (part == ${SAUCER.lamp}) {
      c = runner(floor(r.x)) * (0.9 + 2.6 * facing * facing) * power + vec3(0.02);
    } else {
      // turned on a lathe as large as a house: fine grooves run around it
      bool above = part == ${SAUCER.hull};
      float fine = log2(max(e * 512.0, 1e-3));
      vec4 a = textureLod(uNoise, vec2(out_ * 0.9, r.x * 0.013), max(fine, 0.0)), b = textureLod(uNoise, vec2(out_ * 6.1, r.x * 0.047 + 0.3), max(fine + 2.6, 0.0));
      float ring = out_ < 3.55 ? 0.0 : out_ < 5.05 ? 1.0 : 2.0, many = ring < 0.5 ? 0.25 : ring < 1.5 ? 0.5 : 1.0, x = r.x * many + ring * 0.5;
      float no = hash(vec2(floor(x) + (above ? 40.0 : 0.0), ring + 3.0)), gap = (0.5 - abs(fract(x) - 0.5)) * step_ / many;
      float seam = part == ${SAUCER.collar} ? 0.0 : max(max(lined(gap, 0.008, e), lined(out_ - 3.55, 0.009, e)), max(lined(out_ - 5.05, 0.009, e), lined(out_ - 6.72, 0.012, e)));
      // rivets along the seams
      float rivet = smoothstep(0.012, 0.004, e) * filled(length(vec2(gap - 0.05, (fract(out_ / 0.17) - 0.5) * 0.17)) - 0.011, e) * step(gap, 0.08);
      vec3 steel = vec3(0.47, 0.49, 0.52) * (0.80 + 0.32 * no) * (1.0 - 0.75 * seam) * (1.0 + 0.3 * rivet) * (0.90 + 0.2 * a.z);
      vec3 m = normalize(n + axis * ((a.w - 0.5) * 0.14 + (b.w - 0.5) * 0.20 + (no - 0.5) * 0.05 + 0.15 * rivet)), across = cross(m, along);
      // what lies under it: snow, or whatever there is, and the bright place where the light falls
      vec3 below = (uUp * 0.8 + uSunLight * max(uSun.z, 0.0) + uMoonLight * max(uMoon.z, 0.0)) * mix(0.14, 0.62, lies), sky = vec3(0.0);
      for (float k = -1.0; k < 1.5; k++) {
        // blurred across the grooves, not along them
        vec3 back = reflect(look, normalize(m + axis * k * 0.13));
        vec2 falls = axis.xy * out_ + back.xy * (${f(HOVER.high)} + z) / max(-back.z, 0.05);
        vec3 ground = below + ray * smoothstep(${f(HOVER.wide + 0.9)}, ${f(HOVER.wide - 0.7)}, length(falls)) * 1.1 * power * there;
        sky += mix(ground, skyColour(vec3(back.xy, max(back.z, 0.0))), smoothstep(-0.10, 0.06, back.z)) / 3.0;
      }
      c = steel * (sky + 0.22 * daylight(n, 0.9, key, 1.0));
      for (int k = 0; k < 2; k++) {
        vec3 to = k == 0 ? uSun : uMoon, h = to - look;
        h /= max(length(h), 1e-3);
        float u_ = dot(h, along) / 0.11, w_ = dot(h, across) / 0.40;
        c += steel * (k == 0 ? uSunLight * key * 1.3 : uMoonLight * 2.6) * exp(-2.0 * (u_ * u_ + w_ * w_) / (1.0 + max(dot(h, m), 0.0))) * smoothstep(0.0, 0.15, dot(n, to));
      }
      // light of its own on it: from the ground below, from the lamps, from the dome
      if (!above) c += steel * ray * max(-n.z, 0.0) * 0.11 * power * there;
      vec3 lamps = vec3(0.0);
      for (float k = -1.0; k < 1.5; k++) {
        float i = floor(r.x) + k;
        vec2 d = vec2((r.x - i - 0.5) * step_, out_ - ${f(HOVER.ring)});
        lamps += runner(mod(i + ${f(HOVER.lamps)}, ${f(HOVER.lamps)})) * exp(-dot(d, d) * 5.0);
      }
      c += (steel * 0.8 + 0.04) * lamps * power * (above ? 0.10 : 0.85);
      if (above) c += steel * warm * exp(-max(out_ - 2.2, 0.0) * 1.5) * 0.22 * power;
      if (part == ${SAUCER.collar}) {
        // round windows
        float d = length(vec2(beside, z - 1.40)) - 0.085;
        c = mix(c * (1.0 - 0.6 * lined(d - 0.02, 0.014, e)), warm * 1.5 * power, filled(d, e));
      }
      // soot where it comes down hardest
      if (part == ${SAUCER.belly}) c *= 1.0 - 0.45 * smoothstep(2.7, 1.8, out_) * (0.6 + 0.8 * a.z);
    }
    c *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
    fragColour = vec4(air(c, vPos), 1.0);
    return;`;

const BEASTLY = /* glsl */ `
    // r.x = around it, 0 on its back and 1 (or -1) under its throat; r.y = metres along it, 0 at the end: at the tip of the nose
    int part = int(vPart * 255.0 + 0.5);
    float under_ = abs(r.x), key = shadowAt(vPos, n) * cloudShade(vPos), e = max(px.y, 1e-3), fine = max(log2(max(e * 512.0 * 2.0, 1e-3)), 0.0);
    vec3 lamps = lampsAt(vAt.xy, vRun.z), m = n, c;
    float wet_ = 1.0, open = 0.75 + 0.25 * n.z, eye = part == ${BEAST.eye} ? 1.0 : 0.0;
    vec4 a = textureLod(uNoise, vec2(r.x * 0.62, r.y * 0.55) + float(part) * 0.37, max(fine - 0.8, 0.0)), b = textureLod(uNoise, vec2(r.x * 1.9, r.y * 1.7) + 0.2, fine + 0.6);
    // dark green on its back, spots along its sides, paler below
    float pale_ = smoothstep(0.46, 0.78, under_ + (a.z - 0.5) * 0.30), spot = smoothstep(0.57, 0.66, a.w * 0.6 + b.z * 0.4) * (1.0 - pale_);
    vec3 body_ = mix(vec3(0.020, 0.066, 0.038), vec3(0.052, 0.125, 0.052), smoothstep(0.12, 0.55, under_) * (0.5 + a.z));
    body_ = mix(body_, vec3(0.110, 0.200, 0.075), spot * 0.55 * smoothstep(0.08, 0.3, under_));
    body_ = mix(body_, vec3(0.330, 0.355, 0.190), pale_);
    // folds where the skin bends, warts where it does not
    float fold = sin(r.y * 41.0 + (a.z - 0.5) * 3.5 + under_ * under_ * 1.5) * smoothstep(0.014, 0.005, e);
    body_ *= 1.0 - 0.11 * pale_ * smoothstep(-0.2, 1.0, fold);
    m = normalize(m + vec3(b.x - 0.5, b.y - 0.5, a.y - 0.5) * 0.34 * (1.0 - 0.5 * pale_) + vec3(0.0, 0.0, 0.12) * fold * (0.15 + 0.85 * pale_));
    if (part == ${BEAST.neck} && r.y > -0.9) {
      // it smiles: metres from the line of its mouth, which goes up at the corners
      float half_ = mix(0.42, 0.62, smoothstep(-0.2, -0.65, r.y));
      float line = (under_ - 0.60 - 0.050 * sin(clamp((r.y + 0.66) / 0.62, 0.0, 1.0) * 3.1416) + 0.10 * smoothstep(-0.50, -0.70, r.y)) * half_;
      float mouth = lined(line, 0.0065, e) * smoothstep(-0.72, -0.68, r.y);
      float nose = filled((length(vec2((under_ - 0.19) * half_, r.y + 0.12) / vec2(0.015, 0.026)) - 1.0) * 0.015, e);
      body_ *= 1.0 - 0.88 * max(mouth, nose);
      m = normalize(m + vec3(0.0, 0.0, 0.35) * smoothstep(0.03, 0.0, abs(line - 0.02)) * smoothstep(-0.72, -0.66, r.y));
    }
    if (eye > 0.5) {
      // a dark eye that is always on us, under a heavy lid that closes now and then
      float shut = smoothstep(0.93, 0.97, sin(uTime * 0.83) * 0.5 + 0.5 * sin(uTime * 2.17 + 1.0) + 0.25), lid = max(smoothstep(0.60, 0.67, n.z + shut * 1.6), smoothstep(0.70, 0.77, -n.z));
      vec3 iris = mix(vec3(0.030, 0.012, 0.004), vec3(0.200, 0.095, 0.022), smoothstep(0.86, 0.60, facing));
      vec3 ball_ = mix(vec3(0.150, 0.130, 0.085), iris, smoothstep(0.36, 0.46, facing));
      ball_ = mix(ball_, vec3(0.003), smoothstep(0.74, 0.79, facing));
      body_ = mix(ball_, mix(vec3(0.045, 0.105, 0.050), vec3(0.016, 0.040, 0.024), smoothstep(0.74, 0.62, abs(n.z + shut * 1.6))), lid);
      m = n;
      wet_ = 2.0 * (1.0 - lid) + lid;
    }
    // it has just come up: darker and shinier close to the water
    float soaked = smoothstep(0.9, 0.05, vRun.z + (a.z - 0.5) * 0.7);
    body_ *= 1.0 - 0.35 * soaked;
    vec3 back = reflect(look, m), h = uSun - look;
    float glance = max(dot(m, h) / max(length(h), 1e-3), 0.0), f = 0.035 + 0.965 * pow(clamp(1.0 + dot(look, m), 0.0, 1.0), 5.0);
    c = body_ * (daylight(m, 0.9, key, open) + lamps * (0.5 + 0.5 * m.z));
    // a little of the sun comes through the thin skin at its edges
    c += body_ * uSunLight * key * 0.35 * pow(clamp(1.0 + dot(look, m), 0.0, 1.0), 2.0) * max(dot(look, uSun), 0.0);
    c = mix(c, around(back, lamps), f * (0.75 + 0.25 * soaked) * smoothstep(-0.5, 0.1, back.z));
    c += uSunLight * key * wet_ * (pow(glance, 160.0) * 1.5 + pow(glance, 26.0) * 0.07) + uMoonLight * wet_ * pow(max(dot(back, uMoon), 0.0), 60.0) * 1.6 + lamps * wet_ * 0.5 * pow(max(back.z, 0.0), 24.0);
    // the glint that makes an eye alive
    if (eye > 0.5) c += (uUp * 1.6 + lamps * 2.0 + 0.02) * smoothstep(0.955, 0.985, dot(n, normalize(vec3(0.0, 0.0, 0.42) - look + 0.28 * vec3(look.y, -look.x, 0.0)))) * step(n.z, 0.62);
    c *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
    fragColour = vec4(air(c, vPos), 1.0);
    return;`;

const LUMINOUS = /* glsl */ `
    int part = int(vPart * 255.0 + 0.5);
    float flash = fract(vLook.w), there = floor(vLook.y / 65536.0) / 255.0, z = vRun.z, d = length(r), power = mix(9.0, 1.0, uNight);
    vec3 light = vec3(0.0);
    float veil = 0.0;         // how much of what lies behind it hides
    if (part == ${GLARE.mist}) {
      // it lies in the street and is pulled along; r = -1..1
      vec3 here = uUp * 0.95 + uSunLight * 0.14 + uMoonLight * 0.26 + lampsAt(vAt.xy, max(z, 0.0)) * 0.35;
      float soft = max(1.0 - d * d, 0.0);
      vec2 q_ = r * vec2(0.17, 0.10) + vTone.g * vec2(37.0, 91.0) + vec2((vLook.z * 0.02 + uTime * 0.03) * vTone.r, -uTime * 0.02);
      float a = textureLod(uNoise, q_, 1.0).z, b = textureLod(uNoise, q_ * 2.3 + 0.37, 1.0).w;
      veil = soft * soft * smoothstep(0.30, 0.80, a * 0.60 + b * 0.45) * smoothstep(0.02, 0.50, z) * 0.55 * vTone.b * there;
      light = vec3(0.60, 0.80, 1.0) * (here + 0.055 * uNight) * veil;
    } else if (part == ${GLARE.flare}) {
      float a = max(1.0 - d, 0.0);
      light = vTone.rgb * (a * a * a * 0.55 + pow(a, 14.0) * 3.0) * mix(2.2, 1.0, uNight);
    } else if (part == ${GLARE.spark}) {
      // four or five sharp rays that are never the same
      float turn = atan(r.y, r.x + 1e-5), beat = floor(uTime * 24.0), a = max(1.0 - d, 0.0);
      float rays = pow(max(1.0 - 2.0 * abs(fract(turn * 0.7958 + hash(vec2(beat, 3.0))) - 0.5), 0.0), 9.0) + pow(max(1.0 - 2.0 * abs(fract(turn * 1.1141 + hash(vec2(beat, 8.0))) - 0.5), 0.0), 16.0);
      light = vec3(0.35, 0.58, 1.0) * flash * power * (a * a * a * 0.9 + rays * a * a * 5.0 + pow(a, 22.0) * 60.0);
    } else if (part == ${GLARE.beam}) {
      // the air before a headlamp; r.y = 0..1 along it, r.x around it
      float a = max(1.0 - r.y, 0.0), dust = textureLod(uNoise, vPos.xy * 0.21 + vec2(uTime * 0.04, z * 0.6 - uTime * 0.03), 0.0).w;
      light = vTone.rgb * pow(clamp(abs(dot(look, n)), 0.0, 1.0), 1.6) * a * a * (0.035 + 0.30 * exp(-r.y * 9.0)) * (0.35 + 1.3 * dust);
    } else if (part == ${GLARE.road}) {
      // r = metres to the right of its middle, metres before the lamps
      vec2 q_ = vec2(abs(r.x) - 0.72, r.y);
      float fan = q_.x / (0.40 + 0.20 * q_.y), other = (abs(r.x) + 0.72) / (0.40 + 0.20 * q_.y);
      float reach = smoothstep(0.2, 3.4, q_.y) * exp(-q_.y / 7.5) * smoothstep(21.0, 12.0, q_.y);
      light = vTone.rgb * (exp(-fan * fan * 1.5) + exp(-other * other * 1.5)) * reach * 0.30 * (0.8 + 0.4 * textureLod(uNoise, vPos.xy * 0.4, 0.0).w);
    } else if (part == ${GLARE.wire}) {
      // the wire is gone too, one sees it only where it is touched; r.x = metres from there
      light = vec3(0.45, 0.70, 1.0) * (0.10 * uNight + 5.0 * flash * power) * exp(-abs(r.x) * mix(0.45, 0.9, flash)) * max(1.0 - r.y * r.y, 0.0);
    } else if (part == ${GLARE.runner}) {
      float a = max(1.0 - d, 0.0);
      light = vTone.rgb * (a * a * a * 0.30 + pow(a, 12.0) * 2.2) * mix(2.2, 1.0, uNight);
    } else if (part == ${GLARE.halo}) {
      float a = max(1.0 - d, 0.0);
      light = vTone.rgb * a * a * a * 0.30 * mix(2.0, 1.0, uNight);
    } else if (part == ${GLARE.mote}) {
      float a = max(1.0 - d * d, 0.0);
      light = ${RAY} * vTone.r * a * a * (1.2 + 2.0 * step(0.75, hash(vec2(floor(uTime * 7.0 + vTone.g * 40.0), vTone.g * 255.0)))) * power * there;
    } else if (part == ${GLARE.shaft}) {
      // r.x = around it, r.y = 0 at the hatch .. 1 far under the ground
      float edge = clamp(abs(dot(look, n)), 0.0, 1.0), streaks = textureLod(uNoise, vec2(r.x * 2.0 + uTime * 0.02, r.y * 0.11), 0.0).z, dust = textureLod(uNoise, vec2(r.x * 3.0 - uTime * 0.03, z * 0.045 - uTime * 0.05), 0.0).w;
      light = ${RAY} * edge * sqrt(edge) * (0.040 + 0.30 * exp(-r.y * 7.0)) * (0.35 + 0.75 * streaks + 0.55 * dust) * mix(3.0, 1.0, uNight) * there;
    } else if (part == ${GLARE.pool}) {
      // where it reaches the ground; r = metres from the middle
      float grain = textureLod(uNoise, vPos.xy * 0.31, 0.0).w, soft = 0.55 + 0.30 * smoothstep(1.0, 4.4, d);
      light = ${RAY} * (smoothstep(${f(HOVER.wide + 0.25)}, ${f(HOVER.wide - 0.35)}, d) * soft + 0.16 * exp(-max(d - ${f(HOVER.wide)}, 0.0) * 0.9) * smoothstep(9.0, 5.0, d)) * (0.80 + 0.4 * grain) * mix(0.45, 1.0, snowAt(vPos.z, 0.5)) * mix(2.4, 1.0, uNight) * there;
    } else if (part == ${GLARE.foam}) {
      // where a body comes out of the water: r = metres from its middle, a and b = half of its width and of its length there
      vec2 half_ = max(vLook.zw, vec2(0.05)), q_ = r / half_;
      float off = (length(q_) - 1.0) * min(half_.x, half_.y), behind = max(-r.y, 0.0), beside = abs(r.x) - half_.x * 0.8 - behind * 0.33;
      vec4 a = textureLod(uNoise, vPos.xy * 0.43 + uTime * vec2(0.021, -0.013), 0.0), b = textureLod(uNoise, vPos.xy * 1.31 - uTime * vec2(0.03, 0.02), 0.0);
      float bubbles = a.w * 0.5 + b.w * 0.5, fade = smoothstep(4.4, 2.0, max(abs(r.x), -r.y * 0.62)) * smoothstep(3.0, 1.6, r.y);
      // a collar of foam, a wake to both sides, water still white where it has just passed
      float froth = smoothstep(0.46, 0.66, bubbles + 0.30 * exp(-abs(off - 0.03) * 9.0) - 0.10) * exp(-max(off, 0.0) * 4.5) * 1.1;
      froth += smoothstep(0.50, 0.72, bubbles + 0.16) * exp(-beside * beside * 14.0) * exp(-behind * 0.34) * step(0.0, -r.y) * 0.65;
      froth += smoothstep(0.52, 0.75, bubbles) * smoothstep(0.1, -0.5, beside) * smoothstep(0.0, 0.8, behind) * exp(-behind * 0.42) * 0.45;
      // rings that run away from it
      float wave = sin(off * 8.5 - uTime * 3.4 + a.z * 1.6) * exp(-max(off, 0.0) * 0.75) * smoothstep(0.0, 0.25, off);
      vec3 on = daylight(vec3(0.0, 0.0, 1.0), 0.9, shadowAt(vPos, vec3(0.0, 0.0, 1.0)) * cloudShade(vPos), 0.9) + lampsAt(vAt.xy, 0.0);
      froth = clamp(froth, 0.0, 0.9) * fade * there;
      float dip = max(-wave, 0.0) * 0.38 * fade * there * (1.0 - froth);
      light = on * 0.74 * froth + skyColour(vec3(look.xy, 0.35)) * max(wave, 0.0) * 0.30 * fade * there * (1.0 - froth);
      veil = froth + dip;
    }
    // what the air takes away on its way to the eye
    vec3 through = max(air(vec3(1.0), vPos) - air(vec3(0.0), vPos), 0.0) * mix(1.0, 0.45 + 0.55 * uDim, uNight);
#ifdef LIGHT
    fragColour = vec4(light * through, veil * through.g);
#else
    cover = clamp(max(veil, dot(light, vec3(0.6))), 0.0, 1.0);
    if (cover < 0.05) discard;
    fragColour = vec4(light * through / cover, cover);
#endif
    return;`;

/** Branches of the big `if` over all materials. They do their own light and leave. */
export const WONDER = (is: Is): string => /* glsl */ `
#ifdef THING
  else if ${is.ghost} {${GHOSTLY}
  } else if ${is.saucer} {${SAUCERY}
  } else if ${is.hide} {${BEASTLY}
  } else if ${is.glare} {${LUMINOUS}
  }
#endif
`;
