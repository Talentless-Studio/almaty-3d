/** Paper, vinyl and cloth: what is printed on the boards of a street, and the flag. Parts of the shader in still.ts. */

/**
 * Advertisements, maps and lists. uv runs from 0 to 1, wide = width / height; sort: 0 = an
 * advertisement, 0.5 = a map, 1 = a list; seed picks one of several; px = height of a pixel.
 */
export const PRINT = /* glsl */ `
float toLine(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0)); }
/** An edge as soft as a pixel; d < 0 is inside. */
float ink(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
// words that need nothing but straight strokes: АЛМА, АЛАТАУ, КИН (its О is a ring)
const vec4 STROKES[36] = vec4[36](
  vec4(0.0, 0.0, 0.3, 1.0), vec4(0.3, 1.0, 0.6, 0.0), vec4(0.12, 0.32, 0.48, 0.32), vec4(0.8, 0.0, 1.1, 1.0), vec4(1.1, 1.0, 1.4, 0.0), vec4(1.65, 0.0, 1.65, 1.0), vec4(1.65, 1.0, 2.0, 0.35), vec4(2.0, 0.35, 2.35, 1.0), vec4(2.35, 1.0, 2.35, 0.0), vec4(2.6, 0.0, 2.9, 1.0), vec4(2.9, 1.0, 3.2, 0.0), vec4(2.72, 0.32, 3.08, 0.32),
  vec4(0.0, 0.0, 0.3, 1.0), vec4(0.3, 1.0, 0.6, 0.0), vec4(0.12, 0.32, 0.48, 0.32), vec4(0.75, 0.0, 1.05, 1.0), vec4(1.05, 1.0, 1.35, 0.0), vec4(1.5, 0.0, 1.8, 1.0), vec4(1.8, 1.0, 2.1, 0.0), vec4(1.62, 0.32, 1.98, 0.32), vec4(2.15, 1.0, 2.75, 1.0), vec4(2.45, 1.0, 2.45, 0.0), vec4(2.8, 0.0, 3.1, 1.0), vec4(3.1, 1.0, 3.4, 0.0), vec4(2.92, 0.32, 3.28, 0.32), vec4(3.5, 1.0, 3.78, 0.42), vec4(4.05, 1.0, 3.62, 0.0),
  vec4(0.0, 0.0, 0.0, 1.0), vec4(0.0, 0.45, 0.5, 1.0), vec4(0.14, 0.58, 0.55, 0.0), vec4(0.85, 1.0, 0.85, 0.0), vec4(0.85, 0.0, 1.4, 1.0), vec4(1.4, 1.0, 1.4, 0.0), vec4(1.7, 0.0, 1.7, 1.0), vec4(2.25, 0.0, 2.25, 1.0), vec4(1.7, 0.5, 2.25, 0.5));
float word(vec2 p, int from, int to) { float d = 9.0; for (int i = from; i < to; i++) d = min(d, toLine(p, STROKES[i].xy, STROKES[i].zw)); return d; }
/** Lines of small print that nobody reads. */
float small(vec2 p, float high, float px) {
  vec2 c = vec2(p.x / (high * 0.32), p.y / high);
  float at = c.x / 4.0 + 0.7 * floor(c.y);
  float letters = step(0.22, hash(floor(vec2(at, c.y)) + 3.0)) * step(fract(at), 0.86) * (0.55 + 0.45 * hash(floor(c)));
  return mix(strips(p.y, high, high * 0.24, px) * letters, 0.30, smoothstep(0.35, 1.2, px / high));
}
vec3 print(vec2 uv, float wide, float sort, float seed, float px) {
  vec2 p = vec2(uv.x * wide, uv.y);
  float inside = step(0.07, uv.x) * step(uv.x, 0.93);
  if (sort > 0.3) {
    vec3 c;
    if (sort > 0.7) c = mix(vec3(0.68), vec3(0.03, 0.05, 0.09), small(p + seed, 0.030, px) * inside * step(0.05, p.y));
    else {
      // blocks of houses, parks, three lines of buses
      vec2 q = mat2(0.996, 0.087, -0.087, 0.996) * p * 9.0 + seed * 7.0;
      float e = px * 9.0, turn = floor(3.0 + 3.0 * seed) + 0.5;
      c = mix(vec3(0.60, 0.57, 0.50), vec3(0.30, 0.46, 0.22), step(0.86, hash(floor(vec2(q.x, q.y / 0.8) + 0.5) + 11.0)));
      c = mix(c, vec3(0.78), max(strips(q.x, 1.0, 0.07, e), strips(q.y, 0.8, 0.07, e)));
      c = mix(c, vec3(0.62, 0.05, 0.04), strip(q.x - turn, 0.07, e));
      c = mix(c, vec3(0.02, 0.16, 0.50), strip(q.y - 0.8 * turn, 0.07, e));
      c = mix(c, vec3(0.03, 0.34, 0.12), strip((q.x + q.y - 2.0 * turn) * 0.7, 0.07, e));
    }
    // a blue head with the name of the place
    return mix(c, mix(vec3(0.02, 0.09, 0.24), vec3(0.75), small(p, 0.05, px) * inside * step(uv.x, 0.65) * step(0.89, uv.y) * step(uv.y, 0.96)), step(0.86, uv.y));
  }
  float which = floor(seed * 5.0), broad = step(1.2, wide);
  if (which < 1.0) {
    // an apple on cream
    float s = min(0.36, wide * 0.42);
    vec2 a = (p - vec2(wide * mix(0.5, 0.72, broad), mix(0.60, 0.50, broad))) / s;
    float round_ = min(length((a - vec2(0.30, 0.0)) * vec2(1.0, 0.92)), length((a + vec2(0.30, 0.0)) * vec2(1.0, 0.92))) - 0.66;
    float leaf = max(length(a - vec2(0.02, 1.02)) - 0.42, length(a - vec2(0.42, 0.62)) - 0.42);
    vec3 c = mix(vec3(0.74, 0.62, 0.40), vec3(0.60, 0.40, 0.18), length(uv - 0.5) * 0.5);
    c = mix(c, mix(vec3(0.60, 0.030, 0.022), vec3(0.72, 0.30, 0.05), smoothstep(0.1, 0.9, 1.1 - 0.9 * length(a + vec2(0.55, -0.45)))), ink(round_ * s, px));
    c = mix(c, vec3(0.07, 0.20, 0.035), ink(leaf * s, px));
    float size = mix(wide * 0.8 / 3.2, 0.30, broad);
    return mix(c, vec3(0.05, 0.13, 0.03), ink((word((p - vec2(wide * mix(0.1, 0.05, broad), mix(0.09, 0.40, broad))) / size, 0, 12) - 0.12) * size, px));
  }
  if (which < 2.0) {
    // the mountains over the city
    vec3 c = mix(vec3(0.78, 0.42, 0.20), vec3(0.06, 0.20, 0.42), smoothstep(0.35, 1.0, uv.y));
    c = mix(c, vec3(0.95, 0.72, 0.36), ink(length(p - vec2(wide * 0.66, 0.66)) - 0.13, px));
    for (int i = 0; i < 3; i++) {
      float k = float(i), x = p.x * (2.6 + k * 1.1) + seed * 40.0 + k * 3.7;
      float ridge = 0.56 - 0.13 * k + (0.17 - 0.03 * k) * abs(fract(x) * 2.0 - 1.0) + 0.05 * abs(fract(x * 2.7 + 0.3) * 2.0 - 1.0);
      vec3 rock = mix(vec3(0.13, 0.20, 0.33), vec3(0.015, 0.045, 0.085), k * 0.5);
      rock = mix(rock, vec3(0.72, 0.78, 0.86), step(k, 0.5) * step(ridge - 0.055 - 0.05 * abs(fract(x * 4.0) - 0.5), p.y));
      c = mix(c, rock, ink(p.y - ridge, px));
    }
    float size = min(wide * 0.8, 1.0) / 4.05;
    return mix(c, vec3(0.85), ink((word((p - vec2(wide * 0.5 - size * 2.02, 0.09)) / size, 12, 27) - 0.12) * size, px));
  }
  if (which < 3.0) {
    // the cinema
    float d = length(p - vec2(wide * 0.5, 0.60)), size = min(wide * 0.8, 0.9) / 3.05;
    vec3 c = mix(vec3(0.012, 0.012, 0.016), vec3(0.06, 0.012, 0.03), uv.y);
    c = mix(c, mix(vec3(0.75, 0.42, 0.05), vec3(0.60, 0.05, 0.035), ink(wide * 0.5 - p.x + (0.60 - p.y) * 0.5, px)), ink(d - 0.27 * min(wide, 1.0) - 0.02, px));
    c = mix(c, vec3(0.012), ink(d - 0.06, px));
    vec2 at = (p - vec2(wide * 0.5 - size * 1.53, 0.10)) / size;
    return mix(c, vec3(0.82), ink((min(word(at, 27, 36), abs(length((at - vec2(2.80, 0.5)) * vec2(1.0, 0.60)) - 0.28)) - 0.11) * size, px));
  }
  if (which < 4.0) {
    // a shop that takes something off its prices
    vec3 c = mix(vec3(0.58, 0.030, 0.035), vec3(0.72, 0.10, 0.03), clamp(uv.x + uv.y - 0.5, 0.0, 1.0));
    float s = min(0.34, wide * 0.42);
    vec2 a = (p - vec2(wide * 0.5, 0.58)) / s;
    float d = min(abs(length(a - vec2(-0.52, 0.48)) - 0.30), abs(length(a - vec2(0.52, -0.48)) - 0.30));
    c = mix(c, vec3(0.86, 0.82, 0.74), ink((min(d, toLine(a, vec2(-0.55, -0.85), vec2(0.55, 0.85))) - 0.13) * s, px));
    return mix(c, vec3(0.86, 0.82, 0.74), small(p + 5.0, 0.055, px) * step(abs(uv.x - 0.5), 0.36) * step(0.08, p.y) * step(p.y, 0.19));
  }
  // horns of a ram, the ornament of every carpet
  vec2 g = p * 3.2, id = floor(g), f = fract(g) - 0.5;
  if (mod(id.x + id.y, 2.0) > 0.5) f.y = -f.y;
  f.x = abs(f.x);
  float d = abs(length(f - vec2(0.20, 0.08)) - 0.15);
  if (f.x > 0.20 && f.y < 0.08) d = length(f - vec2(0.20, -0.07));
  d = min(d, min(toLine(f, vec2(0.0, -0.40), vec2(0.05, 0.08)), toLine(f, vec2(0.0, -0.40), vec2(0.17, -0.26))));
  return mix(mix(vec3(0.010, 0.17, 0.21), vec3(0.015, 0.09, 0.15), uv.y), vec3(0.80, 0.55, 0.18), mix(ink((d - 0.045) / 3.2, px), 0.35, smoothstep(0.03, 0.12, px)));
}
`;

/** A sun with 32 rays, an eagle under it, an ornament at the staff. p in metres, one metre high and two long. */
export const FLAG = /* glsl */ `
vec3 flag(vec2 p, float px) {
  vec2 a = p - vec2(1.0, 0.57);
  float d = length(a), e = max(px, 1e-3);
  float gold = ink(d - 0.150, e);
  float ray = abs(fract(atan(a.x, a.y + 1e-5) * 5.0929582) - 0.5), wide = 0.30 * (1.0 - pow(clamp(abs(d - 0.205) / 0.040, 0.0, 1.0), 2.0));
  gold = max(gold, mix(ink((ray - wide) * d * 0.196, e), 0.45, smoothstep(0.012, 0.03, e)) * step(abs(d - 0.205), 0.040));
  // wings: between two circles, with cuts between the feathers
  float low = length(a - vec2(0.0, 0.055));
  float feather = step(0.10, abs(a.x)) * clamp((0.35 - abs(fract(atan(a.x, -a.y + 1e-5) * 7.0) - 0.5)) * 30.0, 0.0, 1.0);
  gold = max(gold, ink(max(max(0.262 - d, low - 0.372), a.y - 0.02), e) * mix(1.0, feather, step(0.335, low)));
  gold = max(gold, ink(length((a - vec2(0.0, -0.315)) * vec2(1.0, 0.45)) - 0.030, e));
  // horns at the staff
  vec2 f = vec2(abs(p.x - 0.105), abs(fract(p.y / 0.125) - 0.5) * 0.125);
  gold = max(gold, ink(min(abs(length(f - vec2(0.030, 0.026)) - 0.018), max(f.x - 0.006, 0.0)) - 0.0065, e) * step(f.x, 0.052));
  return mix(vec3(0.0, 0.335, 0.470), vec3(0.86, 0.50, 0.02), gold);
}
`;
