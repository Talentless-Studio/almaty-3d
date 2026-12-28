/**
 * How the surprises look: the ghost of a tram, a flying saucer, the beast of the lake, and light
 * that has no body at all. Parts of the shaders in still.ts.
 */
import type { STUFF } from './mold.ts';

type Is = Record<(typeof STUFF)[number], string>;

/** Which part of a thing a pixel belongs to: the fourth number of its tone, in steps of 1/255. */
export const GHOST = { plain: 0, right: 1, left: 2, cab: 3, front: 4, rear: 5, roof: 6, seat: 7, strap: 8, ceiling: 9, tube: 10, wheel: 11, lamp: 12, floor: 13 } as const;
/** The first three always look at whoever looks at them; their normal says how large they are, in units of 4 m. */
export const GLARE = { mist: 0, flare: 1, spark: 2, beam: 3, road: 4, wire: 5 } as const;

/** Before a thing is turned. Reads and changes `place`. */
export const WONDER_SHAPE = (is: Is): string => /* glsl */ `
  int part = int(aTone.a * 255.0 + 0.5);
  if (${is.ghost} && part == ${GHOST.strap}) {
    // they hang from a rail, 2.47 m over the ground, and swing
    float low = max(2.47 - aPlace.z, 0.0);
    place.xy += vec2(0.09 * sin(uTime * 1.7 + aPlace.y * 1.3), 0.20 * sin(uTime * 2.3 + aPlace.y * 0.45)) * low;
  }`;

/** After it: \`p\` is counted from the anchor. */
export const WONDER_PLACE = (is: Is): string => /* glsl */ `
  bool sprite = ${is.glare} && part <= ${GLARE.spark};
  if (sprite) {
    vec3 right = vec3(modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0]), over = vec3(modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1]);
    p += (right * aRun.x * aFace.x + over * aRun.y * aFace.y) * (4.0 / 127.0);
  }`;

/** At the very end. */
export const WONDER_LAST = (is: Is): string => /* glsl */ `
  if ${is.glare} {
    vRun.z = p.z - aSpot.z;
    // a lamp dazzles only those it looks at
    // where on the screen the tram goes, for the mist it pulls along
    if (part == ${GLARE.mist}) vTone.r = dot(vec2(modelViewMatrix[0][0], modelViewMatrix[1][0]), vec2(s, c));
    if (part == ${GLARE.flare}) vTone.rgb *= 0.12 + 0.88 * smoothstep(-0.1, 0.9, dot(normalize(uEye - vPos + 1e-4), vec3(s, c, 0.0)));
    // light on the ground lies a little nearer to the eye than the ground, which is never quite flat
    if (part == ${GLARE.road}) {
      vec4 q = projectionMatrix * modelViewMatrix * vec4(p + (uEye - uBlock.xyz - p) * 0.035, 1.0);
      if (q.w > 0.01) gl_Position.z = q.z / q.w * gl_Position.w;
    }
  }`;

/** What the branches below need before main(). */
export const WONDER_TOOLS = /* glsl */ `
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
    float much = 0.50, edge = 0.0, glass = 0.0, dark = 0.0;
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
    vec3 cold = pale * (here + 0.030 * uNight) * (0.85 + 0.5 * wisp);
    if (within && part >= ${GHOST.right} && part <= ${GHOST.roof}) {
      // the walls seen from inside, in the light of the lamps
      own *= 0.15;
      cold = mix(cold * 0.6, warm * (0.035 + 0.075 * smoothstep(1.0, 2.7, z)) * lit * power, 0.75);
      much *= 0.95;
    }
    vec3 c = mix(cold * (0.8 + 1.7 * rim) + pale * (here * 1.1 + 0.16 * uNight) * edge + pale * (0.10 * uNight + here * 0.7) * rim, own, dark);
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

const LUMINOUS = /* glsl */ `
    int part = int(vPart * 255.0 + 0.5);
    float closely = floor(vLook.w) * 0.01, flash = fract(vLook.w), z = vRun.z, d = length(r), power = mix(9.0, 1.0, uNight);
    vec3 light = vec3(0.0);
    float veil = 0.0;         // how much of what lies behind it hides
    if (part == ${GLARE.mist}) {
      // it lies in the street and is pulled along; r = -1..1
      vec3 here = uUp * 0.95 + uSunLight * 0.14 + uMoonLight * 0.26 + lampsAt(vAt.xy, max(z, 0.0)) * 0.35;
      float soft = max(1.0 - d * d, 0.0);
      vec2 q_ = r * vec2(0.17, 0.10) + vTone.g * vec2(37.0, 91.0) + vec2((vLook.z * 0.02 + uTime * 0.03) * vTone.r, -uTime * 0.02);
      float a = textureLod(uNoise, q_, 1.0).z, b = textureLod(uNoise, q_ * 2.3 + 0.37, 1.0).w;
      veil = soft * soft * smoothstep(0.30, 0.80, a * 0.60 + b * 0.45) * smoothstep(0.02, 0.50, z) * 0.55 * vTone.b * floor(vLook.y / 65536.0) / 255.0;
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

/** Branches of the big \`if\` over all materials. They do their own light and leave. */
export const WONDER = (is: Is): string => /* glsl */ `
#ifdef THING
  else if ${is.ghost} {${GHOSTLY}
  } else if ${is.glare} {${LUMINOUS}
  }
#endif
`;
