/** How whatever moves in a street looks from close by: car paint, windscreens, coats and faces. A part of the shader in still.ts. */
import { FACE } from './folk-glsl.ts';
import type { STUFF } from './mold.ts';
import { ART_ROWS, PART } from './vehicle-body.ts';
import { LAMPWARD } from './vehicle-ground.ts';
import { LOOKS } from './vehicles.ts';

const ART = Array.from({ length: LOOKS.length / 4 }, (_, i) => `vec4(${LOOKS.slice(4 * i, 4 * i + 4).map((v) => (Math.round(v * 1e4) / 1e4).toString().replace(/^(-?\d+)$/, '$1.0')).join(', ')})`);

/**
 * Vehicles do their own light and leave: paint is a mirror of the street before it is a colour.
 * u = metres on the part, e = metres in a pixel. The outlines of lamps, doors and grilles are in
 * ART, see artOf() in vehicle-body.ts.
 */
const VEHICLE = /* glsl */ `
#define BOX(p, b) (length(max(abs(p) - (b), 0.0)) + min(max(abs((p).x) - (b).x, abs((p).y) - (b).y), 0.0))
#define FILL(d) clamp(0.5 - (d) / e, 0.0, 1.0)
#define LINE(d, w) (clamp(((w) - abs(d)) / e + 0.5, 0.0, 1.0) * min((w) * 2.2 / e + 0.1, 1.0))
#define RED vec3(1.0, 0.014, 0.008)
    const vec4 ART[${ART.length}] = vec4[${ART.length}](${ART.join(', ')});
    // three by five dots each: 0 to 9, then letters
    const int GLYPH[22] = int[22](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695, 11245, 27566, 31143, 23469, 24557, 23533, 27556, 31015, 29842, 23213, 29351, 31599);
    int model = int((r.x - 1000.0) / 100.0), part = int(r.y / 20.0), row = model * ${ART_ROWS};
    vec2 u = vec2(r.x - 1050.0 - float(model) * 100.0, r.y - 20.0 * float(part) - 10.0);
    float e = max(max(px.x, px.y), 1e-3);
    if (part == ${PART.patch}) {
      // no light gets between a car and the road; under one that drives vehicle-ground.ts sees to it
      if (vLook.w > 0.5) discard;
      float grain = hash(floor(gl_FragCoord.xy)), outside = BOX(u, ART[row + 9].zw - 0.25) - 0.25;
      cover = clamp(1.04 * smoothstep(0.30, -0.12, outside) + (grain - 0.5) * 0.24, 0.0, 1.0);
      if (cover < 0.1) discard;
      fragColour = vec4(air(vec3(0.0), vPos), cover);
      return;
    }
    vec4 belt = ART[row + 7], axle = ART[row + 8], size = ART[row + 9];
    // the same as long as it lives: its colour is a little its own, see cars()
    float lit = vLook.w, dice = hash(vec2(floor(vLook.y / 1024.0), mod(vLook.y, 1024.0)));
    float drive = step(0.5, lit), brake = step(1.5, lit);
    float coat = 0.045, deep = 1.0, high = 1.0, dirt = 1.0;
    vec3 m = n, own = vec3(0.0);
    float metal = 1.0 - smoothstep(0.45, 0.6, max(body.r, max(body.g, body.b)));
    vec4 noise = texture(uNoise, u * 0.7 + dice * 7.0);

    if (part == ${PART.nose} || part == ${PART.tail}) {
      bool ahead = part == ${PART.nose};
      high = u.y;
      vec4 l = ART[row + (ahead ? 2 : 4)], k = ART[row + (ahead ? 3 : 5)];
      if (ahead) {
        vec4 a = ART[row], b = ART[row + 1];
        // the openings: what is behind them is dark, bars run across
        float t = clamp((u.y - a.z) / max(a.w - a.z, 0.01), 0.0, 1.0);
        vec2 g = vec2(u.x - mix(a.y, a.x, t), abs(u.y - 0.5 * (a.z + a.w)) - 0.5 * (a.w - a.z)) + 0.035;
        float d = b.x > 0.5 ? length(max(g, 0.0)) + min(max(g.x, g.y), 0.0) - 0.035 : 9.0;
        float hole = FILL(d);
        float slats = b.x < 1.5 ? smoothstep(0.013, 0.007, abs(fract(u.y / 0.052) - 0.5) * 0.052) : b.x < 2.5 ? 0.3 + 0.3 * smoothstep(0.3, 0.7, noise.w) : b.x < 3.5 ? smoothstep(0.018, 0.012, abs(fract((u.y - a.z) / 0.095) - 0.5) * 0.095) : smoothstep(0.012, 0.007, abs(fract(u.x / 0.055) - 0.5) * 0.055);
        slats = mix(slats, 0.4, smoothstep(0.015, 0.06, e));
        float shiny = step(2.5, b.x);
        body = mix(body, mix(vec3(0.006), mix(vec3(0.035), vec3(0.30), shiny), slats), hole);
        coat = mix(coat, slats * mix(0.05, 0.55, shiny), hole);
        float frame = LINE(d - 0.008, 0.008) * k.w;
        body = mix(body, vec3(0.32), frame);
        coat = mix(coat, 0.6, frame);
        d = b.y > 0.0 ? BOX(vec2(u.x, u.y - 0.5 * (b.z + b.w)), vec2(b.y, 0.5 * (b.w - b.z)) - 0.02) - 0.02 : 9.0;
        float mouth = max(FILL(d), FILL(u.y - a.z + 0.05));
        body = mix(body, vec3(0.012), mouth);
        coat = mix(coat, 0.015, mouth);
        metal *= 1.0 - max(hole, mouth);
      } else {
        // the lid of the boot, the lower lip of the bumper, two reflectors
        vec4 a = ART[row + 10];
        float gap = max(LINE(u.x - a.x - 0.05 * smoothstep(a.y, a.y + 0.3, u.y), 0.005) * step(a.y, u.y), LINE(u.y - a.y, 0.006) * step(u.x, a.x));
        body *= 1.0 - 0.8 * gap;
        float black = FILL(u.y - 0.34);
        body = mix(body, vec3(0.014), black);
        coat = mix(coat, 0.015, black);
        metal *= 1.0 - black;
        body = mix(body, vec3(0.20, 0.008, 0.008), FILL(BOX(u - vec2(0.72, 0.43), vec2(0.075, 0.016))));
      }
      vec4 lid = ART[row + 10];
      if (lid.w > 0.0) {
        float bar = FILL(abs(u.y - 0.5 * (lid.z + lid.w)) - 0.5 * (lid.w - lid.z)), bright = FILL(abs(u.y - 0.5 * (lid.z + lid.w)) - 0.018) * k.w;
        body = mix(body, mix(vec3(0.02), vec3(0.34), bright), bar);
        coat = mix(coat, mix(0.03, 0.5, bright), bar);
        metal *= 1.0 - bar;
        m = normalize(m + vec3(0.0, 0.0, bar * (u.y - 0.5 * (lid.z + lid.w)) * 9.0));
      }
      if (!ahead && belt.w > 2.2) {
        // two doors with a window each
        body *= 1.0 - 0.8 * LINE(u.x, 0.006) * step(lid.y, u.y);
        float pane = FILL(BOX(u - vec2(0.42, 1.72), vec2(0.22, 0.22)) - 0.05);
        body = mix(body, vec3(0.010), pane);
        coat = mix(coat, 0.07, pane);
        metal *= 1.0 - pane;
      }
      body *= 1.0 - 0.8 * LINE(u.y - l.z, 0.004) * step(l.y, u.x) * step(u.y, 1.2);
      // lamps: v runs outwards, w upwards
      vec2 s = vec2(u.x - l.x, u.y - l.z - k.x * (u.x - l.x));
      float len = max(l.y - l.x, 0.01), v = clamp(s.x / len, 0.0, 1.0), tall = max((l.w - l.z) * mix(k.y, 1.0, sqrt(v)), 0.01), w = s.y / tall;
      float d = length(max(vec2(abs(s.x - 0.5 * len) - 0.5 * len, abs(s.y - 0.5 * tall) - 0.5 * tall) + 0.018, 0.0)) - 0.018;
      float lamp = FILL(d);
      if (lamp > 0.0) {
        vec3 inside, glow = vec3(0.0);
        if (ahead) {
          float eye = length(vec2(abs(s.x - 0.52 * len) - 0.21 * len, s.y - 0.52 * tall));
          if (k.z < 0.5) {
            float bulb = FILL(eye - 0.34 * tall), slit = FILL(abs(w - 0.10) * tall - 0.008) * step(0.03, v);
            inside = mix(vec3(0.02), vec3(0.22) + 0.4 * smoothstep(0.4, 0.0, eye / tall), bulb);
            inside = mix(inside, vec3(0.75), slit);
            glow = slit * vec3(1.0, 0.98, 0.95) * mix(1.6, 2.5, uNight) + bulb * vec3(1.0, 0.93, 0.80) * mix(0.25, 12.0, uNight);
          } else if (k.z < 1.5) {
            inside = mix(vec3(0.03), vec3(0.42) + 0.25 * noise.w, FILL(eye - 0.46 * tall));
            glow = FILL(eye - 0.40 * tall) * vec3(1.0, 0.86, 0.62) * mix(0.5, 6.0, uNight);
          } else {
            float rib = mix(0.5 + 0.5 * cos(s.x * 6.2831853 / 0.03), 0.5, smoothstep(0.01, 0.03, e));
            inside = mix(vec3(0.30 + 0.22 * rib), vec3(0.42, 0.16, 0.02), step(0.84, v));
            glow = step(v, 0.84) * vec3(1.0, 0.86, 0.62) * mix(0.4, 4.5, uNight) * (0.6 + 0.8 * smoothstep(0.5, 0.0, length(vec2((v - 0.45) * 1.2, w - 0.5))));
          }
          glow *= drive;
        } else {
          bool fields = k.z > 0.5 && k.z < 1.5;
          float bands = k.z < 0.5 ? smoothstep(0.16, 0.10, abs(fract(w * 2.0 + 0.1) - 0.5)) : fields ? step(0.02, abs(v - 0.36)) * step(0.02, abs(v - 0.68)) : 0.6 + 0.4 * step(0.33, w);
          bands = mix(bands, 0.6, smoothstep(0.2, 0.6, e / tall));
          float white = k.z < 0.5 ? step(v, 0.30) * step(w, 0.42) : fields ? step(v, 0.34) : step(w, 0.26);
          float amber = fields ? step(0.70, v) : 0.0;
          inside = mix(vec3(0.21, 0.007, 0.007) * (0.45 + 0.75 * bands), vec3(0.42, 0.40, 0.38), white * 0.85);
          inside = mix(inside, vec3(0.40, 0.13, 0.01), amber);
          glow = (drive * uNight * 0.9 + brake * mix(0.9, 3.0, uNight)) * RED * bands * (1.0 - white) * (1.0 - amber);
        }
        inside = mix(inside, vec3(0.012), 0.8 * FILL(abs(d + 0.006) - 0.005));
        body = mix(body, inside, lamp);
        own += glow * lamp;
        coat = mix(coat, 0.07, lamp);
        metal *= 1.0 - lamp;
        dirt *= 1.0 - 0.7 * lamp;
      }
    } else if (part == ${PART.side}) {
      high = u.y;
      vec4 door = ART[row + 6];
      float stripe = ART[row + 5].w;
      float hub = u.x > 0.5 * (axle.x + axle.y) ? axle.x : axle.y;
      float arch = length(vec2(u.x - hub, u.y - axle.z)) - axle.z - 0.045; // metres outside of the hole for the wheel
      cover = clamp(arch / e + 0.5, 0.0, 1.0);
      if (cover < 0.05) discard;
      // gaps of the doors; the rear one gives way to the wheel
      float ahead = door.x + 0.05 * smoothstep(belt.x + 0.2, belt.x, u.y);
      float behind = max(door.z, axle.y + sqrt(max((axle.z + 0.14) * (axle.z + 0.14) - (u.y - axle.z) * (u.y - axle.z), 0.0)));
      float inDoors = step(behind, u.x) * step(u.x, ahead) * step(belt.x, u.y);
      float gap = max(max(LINE(u.x - ahead, 0.005), LINE(u.x - door.y, 0.005)), LINE(u.x - behind, 0.005)) * step(belt.x, u.y) * step(u.y, belt.w > 2.2 ? belt.w - 0.35 : belt.z + 0.05);
      gap = max(gap, LINE(u.y - belt.x, 0.006) * step(behind, u.x) * step(u.x, ahead));
      // bumpers end at the wheels
      gap = max(gap, LINE(u.y - (u.x > 0.0 ? ART[row + 2].z : ART[row + 4].z), 0.004) * (step(axle.x + axle.z, u.x) + step(u.x, axle.y - axle.z)));
      if (stripe > 0.5 && stripe < 1.5) {
        vec2 c = floor(u / 0.065);
        float check = mix(mod(c.x + c.y, 2.0), 0.5, smoothstep(0.02, 0.08, e)) * FILL(abs(u.y - 0.65) - 0.065);
        body = mix(body, body.r > body.b * 3.0 ? vec3(0.015) : vec3(0.015, 0.20, 0.07), check);
      } else if (stripe > 1.5 && stripe < 3.5) {
        body = mix(body, stripe < 2.5 ? vec3(0.012, 0.05, 0.30) : vec3(0.42, 0.015, 0.012), FILL(abs(u.y - belt.z + 0.24) - 0.10));
      } else if (stripe > 3.5) {
        float strip = FILL(abs(u.y - 0.52) - 0.028) * step(0.0, arch);
        body = mix(body, vec3(0.02), strip);
        coat = mix(coat, 0.02, strip);
        metal *= 1.0 - strip;
      }
      body *= 1.0 - 0.82 * gap;
      coat *= 1.0 - gap;
      // what the bumpers wear goes on as far as the wheels
      vec4 lid = ART[row + 10];
      float before = FILL(axle.x + 0.1 - u.x), after = FILL(u.x - axle.y + 0.1), low = max(after * FILL(u.y - 0.34), before * FILL(u.y - ART[row].z + 0.05));
      if (lid.w > 0.0) low = max(low, max(before, after) * FILL(abs(u.y - 0.5 * (lid.z + lid.w)) - 0.5 * (lid.w - lid.z)));
      body = mix(body, vec3(0.016), low);
      coat = mix(coat, 0.018, low);
      metal *= 1.0 - low;
      // the edge along the shoulder catches the light, the doors are hollow below
      float ridge = u.y - belt.z + 0.135 + 0.03 * min(u.x, 0.0);
      float bow = ridge > 0.0 ? 0.30 * smoothstep(0.075, 0.0, ridge) : -0.24 * smoothstep(-0.10, 0.0, ridge);
      bow += 0.16 * smoothstep(0.10, 0.0, abs(u.y - belt.x - 0.13)) * step(behind, u.x) * step(u.x, ahead);
      // it begins and ends softly before the lamps
      float ends_ = min(axle.x + axle.z + 0.12 - u.x, u.x - axle.y + axle.z + 0.12);
      m = normalize(m + vec3(0.0, 0.0, bow * smoothstep(0.0, 0.06, arch) * smoothstep(0.0, 0.35, ends_)));
      // handles: a bar over its own shadow
      vec2 h = vec2(u.x - (u.x > door.y ? door.y : behind) - 0.15, u.y - door.w);
      body *= 1.0 - 0.65 * FILL(BOX(h + vec2(0.0, 0.020), vec2(0.075, 0.006)) - 0.006) * inDoors;
      float grip = FILL(BOX(h, vec2(0.085, 0.005)) - 0.007) * inDoors;
      body *= 1.0 + 0.12 * grip;
      m = normalize(m + vec3(0.0, 0.0, 0.5 * grip * clamp(h.y / 0.012, -1.0, 1.0)));
      float plastic = belt.y > 0.0 ? max(FILL(arch - belt.y), FILL(u.y - belt.x + 0.02)) : FILL(u.y - belt.x + 0.05) * 0.85;
      body = mix(body, vec3(0.022), plastic);
      coat = mix(coat, 0.018, plastic);
      metal *= 1.0 - plastic;
    } else if (part == ${PART.top}) {
      // gaps around the bonnet and the lid of the boot
      float t = (u.y - size.x) / (size.w - size.x);
      float gap = u.y > size.x ? LINE(abs(u.x) - size.z * (0.87 - 0.13 * t), 0.005) * step(t, 0.88) : u.y < size.y ? LINE(abs(u.x) - ART[row + 10].x - 0.12, 0.005) : 0.0;
      body *= 1.0 - 0.8 * gap;
      coat *= 1.0 - gap;
    } else if (part <= ${PART.rear}) {
      // tinted glass: dark inside, and in the other windows one sees the street behind
      bool flank = part == ${PART.window};
      metal = 0.0;
      coat = 0.065;
      dirt = 0.5;
      body = vec3(0.008);
      float z = mix(belt.z, belt.w - 0.07, u.y);
      vec2 flat2 = n.xy / max(length(n.xy), 1e-3);
      float across = max(abs(dot(look.xy, flat2)), 0.2);
      float z2 = z + look.z / across * (flank ? size.z * 1.55 : 2.3);
      float through = smoothstep(belt.z + 0.02, belt.z + 0.06, z2) * smoothstep(belt.w - 0.05, belt.w - 0.12, z2);
      vec4 door = ART[row + 6];
      if (belt.w > 2.6) z -= 0.34;
      float seat = flank ? min(BOX(vec2(u.x - door.y - 0.06, z - belt.z - 0.09), vec2(0.045, 0.10)) - 0.02, BOX(vec2(u.x - door.z - 0.12, z - belt.z - 0.07), vec2(0.05, 0.08)) - 0.02) : BOX(vec2(abs(u.x) - 0.36, z - belt.z - 0.12), vec2(0.10, 0.10)) - 0.03;
      seat = smoothstep(0.012, -0.012, seat);
      // a pillar behind the last door, where the glass goes on
      float post = flank ? FILL(abs(u.x - door.z + 0.05 + 0.10 * u.y) - 0.035) : 0.0;
      vec2 head = flank ? vec2(u.x - door.y - 0.30, z - belt.z - 0.19) : vec2(u.x + 0.36, z - belt.z - 0.17);
      float who = drive * max(smoothstep(0.012, -0.012, length(head * vec2(1.0, 0.82)) - 0.098), smoothstep(0.02, -0.02, BOX(head + vec2(0.0, 0.24), vec2(flank ? 0.07 : 0.17, 0.07)) - 0.05));
      float rim = 0.05 + 0.22 * texture(uNoise, look.xy * 0.17 + vPos.xy * 0.0013).z;
      vec3 beyond = mix(vec3(0.10) * (uUp + uSunLight * 0.12), skyColour(vec3(look.xy, max(look.z, 0.0))), smoothstep(rim - 0.05, rim + 0.05, look.z + 0.10));
      own = beyond * 0.30 * through * (1.0 - max(seat, who));
      body = mix(body, vec3(0.022), seat);
      body = mix(body, head.y > -0.10 ? mix(vec3(0.045, 0.030, 0.021), vec3(0.008), step(0.03, head.y)) : vec3(0.022, 0.024, 0.030), who);
      // rubber around it, a bright strip under the side windows
      float seal = flank ? max(post, max(FILL((u.y - 0.05) * 0.4), FILL((0.955 - u.y) * 0.4))) : max(FILL((u.y - 0.07) * 0.6), FILL((0.94 - u.y) * 0.6));
      body = mix(body, vec3(0.012), seal);
      own *= 1.0 - seal;
      if (flank) {
        float trim = FILL((u.y - 0.045) * 0.4) * ART[row + 3].w;
        body = mix(body, vec3(0.32), trim);
        coat = mix(coat, 0.55, trim);
      } else if (part == ${PART.rear}) own += brake * RED * mix(0.9, 3.0, uNight) * FILL(BOX(vec2(u.x, (u.y - 0.90) * 0.5), vec2(0.16, 0.012)));
    } else if (part >= ${PART.coach}) {
      // ---- a bus. One looks through its windows: at those on the seats, those in the aisle, the windows of the other side
      bool flank = part == ${PART.coach}, front = part == ${PART.brow}, left = flank && u.y > 5.0;
      if (left) u.y -= 5.5;
      high = u.y;
      vec2 out2 = n.xy / max(length(n.xy), 1e-3), run2 = left || front ? vec2(out2.y, -out2.x) : vec2(-out2.y, out2.x);
      vec2 slide = vec2(dot(look.xy, run2), look.z) / max(-dot(look.xy, out2), 0.12); // along it and up, for every metre inwards
      float inside = drive * uNight, s = left || front ? -u.x : u.x;
      vec3 bulbs = vec3(1.0, 0.92, 0.78), dim = mix(uUp * 0.24 + uDown * 0.10, bulbs * 0.62, inside), room = dim * vec3(0.20, 0.215, 0.21);
      float rim = 0.05 + 0.22 * texture(uNoise, look.xy * 0.17 + vPos.xy * 0.0013).z;
      vec3 beyond = mix(vec3(0.10) * (uUp + uSunLight * 0.12), skyColour(vec3(look.xy, max(look.z, 0.0))), smoothstep(rim - 0.05, rim + 0.05, look.z + 0.10)) * 0.62;
      float glass = 0.0, black_ = 9.0, soft_ = 0.010 + e;
      vec2 sign_ = vec2(9.0);   // metres from the left upper corner of the number
      float dot_ = 0.040;
      const int LINES_[8] = int[8](12, 32, 37, 63, 79, 92, 121, 127);
      int number = LINES_[int(fract(dice * 5.3) * 7.99)];
      if (flank) {
        float hub = u.x > 0.5 * (axle.x + axle.y) ? axle.x : axle.y, arch = length(vec2(u.x - hub, u.y - axle.z)) - axle.z - 0.07;
        cover = clamp(arch / e + 0.5, 0.0, 1.0);
        if (cover < 0.05) discard;
        // three doors on the right, windows between them, behind the last one the engine
        float dx = u.x > 2.6 ? u.x - 4.72 : u.x > -2.0 ? u.x - 0.25 : u.x + 4.35, wide_ = u.x > 2.6 || u.x < -2.0 ? 0.60 : 0.68;
        bool door = !left && abs(dx) < wide_ + 0.07;
        black_ = BOX(u - vec2(-0.02, 1.80), vec2(5.68, 0.83) - 0.07) - 0.07;
        float pane = max(BOX(vec2((fract((u.x + 5.72) / 1.43) - 0.5) * 1.43, u.y - 1.80), vec2(0.695, 0.76) - 0.05) - 0.05, black_);
        if (door) {
          black_ = min(black_, BOX(vec2(dx, u.y - 1.48), vec2(wide_ + 0.05, 1.12)));
          pane = BOX(vec2(abs(dx) - wide_ * 0.5, u.y - 1.47), vec2(wide_ * 0.5 - 0.055, 0.97) - 0.05) - 0.05;
        } else if (!left) pane = max(pane, wide_ + 0.11 - abs(dx));
        glass = FILL(pane) * step(-4.95, u.x);
        // small windows that open
        glass *= 1.0 - 0.9 * LINE(u.y - 2.20, 0.012) * step(0.5, fract((u.x + 5.72) / 2.86)) * float(!door);
        vec2 w = u + slide * 2.35;
        float t = (2.47 - u.y) / max(slide.y, 1e-3);
        if (slide.y > 0.0 && w.y > 2.47) {
          float tube = max(smoothstep(0.10, 0.06, abs(t - 0.72)), smoothstep(0.10, 0.06, abs(t - 1.63))) * step(0.12, fract((u.x + slide.x * t) / 1.9));
          room = dim * 0.42 + inside * bulbs * 2.4 * tube;
        } else {
          float open_ = smoothstep(1.02, 1.05, w.y) * smoothstep(2.43, 2.40, w.y) * smoothstep(0.485, 0.465, abs(fract((w.x + 5.72) / 1.43) - 0.5)) * step(-4.95, w.x);
          room = mix(room, beyond * mix(1.0, 0.25, inside), open_);
        }
        for (int k = 0; k < 2; k++) {
          float deep_ = k == 0 ? 1.22 : 0.36, pitch = k == 0 ? 0.92 : 0.80;
          vec2 a = u + slide * deep_;
          float cell = floor(a.x / pitch), h = hash(vec2(cell + 40.0, float(k) * 7.0 + floor(dice * 97.0) + (left ? 50.0 : 0.0))), h2 = fract(h * 91.7);
          vec2 o = vec2((fract(a.x / pitch) - 0.5) * pitch + 0.16 * (h2 - 0.5), a.y - (k == 0 ? 1.98 : 1.76) - 0.12 * h2);
          if (k == 1) room = mix(room, vec3(0.030, 0.075, 0.13) * dim, smoothstep(soft_, -soft_, BOX(vec2(o.x + 0.20, a.y - 1.28), vec2(0.03, 0.27)) - 0.03) * step(abs(a.x), 4.7));
          float there = step(h, k == 0 ? 0.26 : 0.52) * step(abs(a.x - 0.2), 4.5) * (door ? step(1.0, float(1 - k)) : 1.0);
          vec3 cloth_ = h2 < 0.35 ? vec3(0.02) : h2 < 0.5 ? vec3(0.30, 0.29, 0.27) : h2 < 0.65 ? vec3(0.03, 0.05, 0.12) : h2 < 0.8 ? vec3(0.20, 0.03, 0.03) : vec3(0.12, 0.10, 0.07);
          room = mix(room, cloth_ * dim * 1.3, there * smoothstep(soft_, -soft_, BOX(o + vec2(0.0, 0.42), vec2(0.12, 0.22)) - 0.09));
          room = mix(room, mix(vec3(0.30, 0.19, 0.13), vec3(0.018, 0.013, 0.010), smoothstep(-0.02, 0.03, o.y + 0.35 * o.x)) * dim, there * smoothstep(soft_, -soft_, length(o * vec2(1.0, 0.80)) - 0.092));
        }
        // poles to hold on to
        vec2 a = u + slide * 0.80;
        room = mix(room, vec3(0.55, 0.40, 0.03) * dim, smoothstep(soft_, -soft_, abs((fract(a.x / 1.6) - 0.5) * 1.6) - 0.018) * 0.9);
        if (!left) sign_ = vec2(u.x - 3.52, 2.44 - u.y);
        dot_ = 0.026;
      } else if (front) {
        black_ = BOX(vec2(u.x, u.y - 1.90), vec2(1.235, 1.04) - 0.13) - 0.13;
        glass = FILL(BOX(vec2(u.x, u.y - 1.80), vec2(1.17, 0.84) - 0.12) - 0.12) * (1.0 - LINE(u.x, 0.010));
        float t = (2.44 - u.y) / max(slide.y, 1e-3);
        vec2 up_ = vec2(u.x + slide.x * t, t);
        if (slide.y > 0.0 && t < 11.4 && abs(up_.x) < 1.16) room = dim * 0.42 * (1.0 - t / 20.0) + inside * bulbs * 2.4 * smoothstep(0.10, 0.06, abs(abs(up_.x) - 0.46)) * step(0.12, fract(t / 1.9)) * step(1.2, t);
        else {
          vec2 a = u + slide * 11.2;
          room = mix(room, beyond, smoothstep(0.02, -0.02, BOX(a - vec2(0.0, 2.12), vec2(0.92, 0.32))) * (1.0 - inside));
        }
        for (int k = 0; k < 3; k++) {
          // two rows of people farther back, then the driver on the left
          vec2 a = u + slide * (k == 0 ? 5.2 : k == 1 ? 3.0 : 0.95);
          float cell = floor(a.x / 0.55 + 0.5), h = k == 2 ? 0.0 : hash(vec2(cell + 40.0, float(k) * 5.0 + floor(dice * 97.0))), h2 = k == 2 ? 0.4 : fract(h * 91.7);
          vec2 o = k == 2 ? a - vec2(-0.72, 1.86) : vec2(a.x - cell * 0.55 + 0.1 * (h2 - 0.5), a.y - 1.96 - 0.12 * h2);
          float there = k == 2 ? drive : step(h, 0.42) * step(abs(a.x), 0.95);
          vec3 cloth_ = h2 < 0.35 ? vec3(0.02) : h2 < 0.6 ? vec3(0.09, 0.12, 0.20) : h2 < 0.8 ? vec3(0.18, 0.03, 0.03) : vec3(0.12, 0.10, 0.07);
          room = mix(room, cloth_ * dim * 1.2, there * smoothstep(soft_, -soft_, BOX(o + vec2(0.0, 0.47), vec2(0.15, 0.25)) - 0.10));
          room = mix(room, mix(vec3(0.24, 0.15, 0.105), vec3(0.018, 0.013, 0.010), smoothstep(0.02, 0.05, o.y)) * dim, there * smoothstep(soft_, -soft_, length(o * vec2(1.0, 0.80)) - 0.105));
        }
        vec2 a = u + slide * 0.45;
        room = mix(room, vec3(0.012), max(smoothstep(soft_, -soft_, a.y - 1.13), smoothstep(soft_, -soft_, abs(length((a - vec2(-0.72, 1.20)) * vec2(1.0, 1.9)) - 0.22) - 0.014)));
        sign_ = vec2(-u.x + 0.24 - (number < 100 ? 0.08 : 0.0), 2.82 - u.y);
        dot_ = 0.044;
        // two wipers, asleep
        float arm = min(BOX(vec2(u.x + 0.52, u.y - 1.03 - 0.10 * (u.x + 0.52)), vec2(0.42, 0.006)), BOX(vec2(u.x - 0.50, u.y - 1.03 - 0.10 * (u.x - 0.50)), vec2(0.42, 0.006)));
        glass *= 1.0 - FILL(arm - 0.006);
      } else {
        black_ = BOX(vec2(u.x, u.y - 2.20), vec2(1.02, 0.46) - 0.10) - 0.10;
        glass = FILL(black_ + 0.05);
        // down the whole length of it: lamps in the ceiling, the windows of both sides, the windscreen far ahead
        float to_ = slide.x < 0.0 ? -1.0 : 1.0, over_ = slide.y > 0.0 ? max(2.66 - u.y, 0.0) / max(slide.y, 1e-3) : 99.0, wall_ = (1.18 - u.x * to_) / max(slide.x * to_, 1e-3), far_ = min(11.2, min(over_, wall_));
        vec2 a = u + slide * far_;
        float open_ = far_ < 11.2 ? smoothstep(1.02, 1.05, a.y) * smoothstep(2.43, 2.40, a.y) * smoothstep(0.485, 0.465, abs(fract(far_ / 1.43) - 0.5)) : smoothstep(0.02, -0.02, BOX(a - vec2(0.0, 1.80), vec2(1.0, 0.72)));
        if (far_ == over_) room = dim * (0.42 - 0.02 * far_) + inside * bulbs * 2.4 * smoothstep(0.10, 0.06, abs(abs(a.x) - 0.46)) * step(0.12, fract(far_ / 1.9));
        else room = mix(room, beyond * mix(1.0, 0.15, inside), open_);
        for (int k = 0; k < 3; k++) {
          // those who sit by the glass see nothing of us, nor do those in front of them
          float deep_ = k == 0 ? 5.6 : k == 1 ? 2.7 : 0.5;
          a = u + slide * deep_;
          float cell = floor(a.x / 0.46 + 0.5), h = hash(vec2(cell + 40.0, float(k) * 5.0 + floor(dice * 97.0))), h2 = fract(h * 91.7);
          vec2 o = vec2(a.x - cell * 0.46 + 0.08 * (h2 - 0.5), a.y - (k == 2 ? 1.95 : 1.84) - 0.10 * h2);
          float there = step(h, k == 2 ? 0.6 : 0.5) * step(abs(a.x), 1.0) * step(deep_, far_);
          vec3 cloth_ = h2 < 0.35 ? vec3(0.02) : h2 < 0.6 ? vec3(0.07, 0.09, 0.15) : h2 < 0.75 ? vec3(0.11, 0.028, 0.026) : vec3(0.12, 0.10, 0.07);
          room = mix(room, cloth_ * dim, there * smoothstep(soft_, -soft_, BOX(o + vec2(0.0, 0.33), vec2(0.12, 0.14)) - 0.08));
          room = mix(room, vec3(0.05, 0.036, 0.028) * dim, there * smoothstep(soft_, -soft_, length(o * vec2(1.0, 0.80)) - 0.092));
        }
        room *= 0.62;
        sign_ = vec2(u.x - 0.42, 2.58 - u.y);
        dot_ = 0.034;
      }
      // ---- its skin: panels, a black skirt, black around the glass
      float seams = flank ? max(LINE(u.y - 0.94, 0.004), LINE((fract((u.x + 5.72) / 1.43) - 0.5) * 1.43 - 0.715, 0.004) * step(u.y, 0.94)) : front ? max(LINE(u.y - 0.50, 0.005), LINE(abs(u.x) - 0.62, 0.004) * step(u.y, 0.84)) : max(LINE(u.y - 1.66, 0.005), max(LINE(u.y - 0.62, 0.005), LINE(abs(u.x) - 0.92, 0.005) * step(u.y, 1.66)));
      body *= 1.0 - 0.75 * seams;
      coat *= 1.0 - seams;
      float skirt = FILL(u.y - 0.37);
      if (flank) skirt = max(skirt, max(FILL(length(vec2(u.x - (u.x > 0.0 ? axle.x : axle.y), u.y - axle.z)) - axle.z - 0.115), FILL(abs(u.y - 0.66) - 0.022)));
      float dark_ = max(FILL(black_), skirt);
      if (!flank && !front) {
        // the engine breathes behind slats
        float grate = FILL(BOX(u - vec2(0.0, 1.16), vec2(0.78, 0.30)) - 0.02);
        body = mix(body, vec3(0.012) + 0.05 * smoothstep(0.3, 0.5, abs(fract(u.y / 0.075) - 0.5)), grate);
        metal *= 1.0 - grate;
      }
      body = mix(body, vec3(0.011), dark_);
      metal *= 1.0 - dark_;
      coat = mix(coat, mix(0.065, 0.02, skirt), dark_);
      body *= 1.0 - glass;
      own = room * 0.72 * glass;
      dirt = mix(1.0, 0.35, glass);
      // ---- number of the line, in lamps
      vec2 g = sign_ / dot_;
      float panel = front ? FILL(BOX(vec2(u.x, u.y - 2.71), vec2(0.86, 0.145))) : FILL(BOX(g - vec2(5.5, 2.5), vec2(7.0, 4.0)));
      own *= 1.0 - panel;
      if (g.x > 0.0 && g.x < 12.0 && g.y > 0.0 && g.y < 5.0) {
        int k = int(g.x / 4.0), c = int(mod(g.x, 4.0)), digit = k == 0 ? number / 100 : k == 1 ? (number / 10) % 10 : number % 10;
        float lit_ = c < 3 && (k > 0 || number > 99) ? float((GLYPH[digit] >> (14 - (int(g.y) * 3 + c))) & 1) : 0.0;
        own += vec3(1.0, 0.42, 0.03) * lit_ * mix(smoothstep(0.52, 0.34, length(fract(g) - 0.5)), 0.62, smoothstep(0.2, 0.6, e / dot_)) * mix(1.5, 2.6, uNight) * max(drive, 0.0);
      }
      // ---- lamps
      if (front) {
        vec2 q_ = vec2(abs(u.x) - 0.92, u.y - 0.67);
        float d = BOX(q_, vec2(0.235, 0.105) - 0.05) - 0.05, eye = min(length(q_ - vec2(-0.105, 0.0)), length(q_ - vec2(0.085, 0.0)));
        float lamp = FILL(d), bulb = FILL(eye - 0.070);
        body = mix(body, mix(vec3(0.02), vec3(0.24) + 0.5 * smoothstep(0.07, 0.0, eye), bulb), lamp);
        own += lamp * drive * (bulb * vec3(1.0, 0.93, 0.80) * mix(0.5, 9.0, uNight) + FILL(BOX(q_ + vec2(0.0, 0.088), vec2(0.19, 0.006))) * vec3(1.0, 0.98, 0.95) * 1.8);
        coat = mix(coat, 0.07, lamp);
        metal *= 1.0 - lamp;
      } else if (!flank) {
        vec2 q_ = vec2(abs(u.x) - 1.09, u.y - 1.12);
        float lamp = FILL(BOX(q_, vec2(0.085, 0.36) - 0.04) - 0.04), k = floor((q_.y + 0.36) / 0.18), eye = length(vec2(q_.x, mod(q_.y + 0.36, 0.18) - 0.09));
        vec3 sort = k < 0.5 ? vec3(0.42, 0.40, 0.38) : k < 1.5 ? vec3(0.42, 0.14, 0.01) : vec3(0.26, 0.008, 0.008);
        body = mix(body, mix(vec3(0.02), sort, FILL(eye - 0.074)), lamp);
        own += lamp * step(1.5, k) * FILL(eye - 0.074) * (drive * uNight * 1.1 + brake * mix(0.9, 3.0, uNight)) * RED;
        coat = mix(coat, 0.07, lamp);
        metal *= 1.0 - lamp;
      } else {
        // small lamps along the side
        own += drive * uNight * vec3(1.0, 0.40, 0.03) * 1.2 * FILL(BOX(vec2((fract(u.x / 1.9) - 0.5) * 1.9, u.y - 0.80), vec2(0.03, 0.008)));
      }
    } else if (part == ${PART.wheel}) {
      metal = 0.0;
      float d = length(u), rim = axle.z * 0.68, turn = atan(u.y, u.x + 1e-5) + dice * 40.0;
#ifdef ROLLS
      // as far as it has come it has turned
      turn += vRoll / axle.z;
#endif
      if (d > axle.z) discard;
      if (axle.w > 4.5) {
        // a bicycle: one looks through between the spokes, and even more so while they fly round
        float spoke = LINE((fract(turn * 14.0 / 6.2831853) - 0.5) * 6.2831853 / 14.0 * d, 0.0022);
        cover = max(max(FILL(rim * 1.27 - d), FILL(d - 0.045)), spoke * (1.0 - drive)) * FILL(d - axle.z);
        if (cover < 0.05) discard;
      }
      body = vec3(0.017) + 0.006 * noise.w;
      body *= 1.0 - 0.4 * LINE(d - axle.z * 0.82, 0.004);
      coat = 0.012;
      if (axle.w > 4.5) body = mix(body, vec3(0.16), FILL(abs(d - rim * 1.24) - 0.008));
      if (d < rim) {
        float sort = axle.w, count = sort < 1.5 ? 5.0 : sort < 2.5 ? 10.0 : sort < 3.5 ? 5.0 : 12.0;
        float side_ = abs(fract(turn * count / 6.2831853) - 0.5) * 6.2831853 / count * d; // metres from the middle of a gap
        float half_ = 3.1415927 / count * d;
        float arm = sort < 0.5 || sort > 3.5 ? 1.0 - FILL(length(vec2(side_, d - rim * 0.72)) - 0.016) : sort > 2.5 ? FILL(abs(half_ - side_ - 0.020 - 0.10 * d) - 0.012) : FILL(half_ - side_ - (sort < 1.5 ? 0.030 : 0.014));
        // whoever drives shows them less clearly
        arm = mix(arm, sort < 0.5 || sort > 3.5 ? 0.9 : 0.5, 0.45 * drive * step(sort, 4.5));
        arm = max(arm, max(FILL(abs(d - rim + 0.010) - 0.010), FILL(d - 0.040)));
        body = mix(vec3(0.012), sort > 3.5 ? vec3(0.10) : vec3(0.36, 0.365, 0.375), arm);
        coat = 0.20 * arm;
        body *= 1.0 - 0.6 * FILL(d - 0.012);
        // the deep dish of a heavy wheel, bolts around its hub
        if (sort > 3.5 && sort < 4.5) {
          body *= mix(0.45, 1.25, smoothstep(0.92, 0.45, d / rim)) * (1.0 - 0.5 * LINE(d - rim * 0.44, 0.006));
          body = mix(body, vec3(0.16), FILL(length(vec2(side_, d - rim * 0.34)) - 0.014) * (1.0 - drive));
        }
        m = normalize(m + vec3(0.0, 0.0, 0.25 * (u.y / max(d, 0.02)) * (1.0 - arm)));
      }
      high = 0.4;
      deep = 0.75;
    } else if (part == ${PART.black}) {
      metal = 0.0;
      body = vec3(0.012);
      coat = 0.008;
      deep = 0.3;
    } else if (part == ${PART.plate}) {
      metal = 0.0;
      coat = 0.03;
      // three digits, three letters, behind a line the region: 00, there is no such one. A blue strip with the flag
      float at_ = u.x < 0.125 ? (u.x + 0.214) / 0.054 : (u.x - 0.139) / 0.050 + 10.0, no = floor(at_), ink = 0.0;
      if (no >= 0.0 && no < 12.0 && (no < 6.0 || no > 9.0)) {
        int sign_ = no > 9.0 ? 0 : int(hash(vec2(no, floor(dice * 900.0))) * (no < 3.0 ? 9.99 : 11.99)) + (no < 3.0 ? 0 : 10);
        // between its dots a sign is round
        vec2 g = vec2(fract(at_) * 4.3 - 0.65, (0.034 - u.y) / 0.0136) - 0.5, f = fract(g);
        for (int k = 0; k < 4; k++) {
          ivec2 dot_ = ivec2(floor(g)) + ivec2(k & 1, k >> 1);
          float on = dot_.x >= 0 && dot_.x < 3 && dot_.y >= 0 && dot_.y < 5 ? float((GLYPH[sign_] >> (14 - (dot_.y * 3 + dot_.x))) & 1) : 0.0;
          ink += on * ((k & 1) == 1 ? f.x : 1.0 - f.x) * (k > 1 ? f.y : 1.0 - f.y);
        }
        ink = smoothstep(0.30, 0.62, ink);
      }
      body = mix(vec3(0.60), vec3(0.02), mix(ink, 0.30 * step(-0.21, u.x), smoothstep(0.004, 0.014, e)));
      body = mix(body, vec3(0.02, 0.17, 0.36), step(u.x, -0.225));
      body = mix(body, vec3(0.02), LINE(u.x - 0.126, 0.002));
      body = mix(body, vec3(0.03), 1.0 - FILL(BOX(u, vec2(0.254, 0.050))));
      high = 0.5;
    } else if (part == ${PART.light}) {
      metal = 0.0;
      // u.x: 0 = shines, 1 and 2 = flash in turn
      float beat = u.x < 0.5 ? 1.0 : step(0.5, fract(uTime * 1.7 + 0.5 * step(1.5, u.x))) * step(0.35, fract(uTime * 10.2));
      own = body * drive * beat * mix(1.2, u.x < 0.5 ? 2.0 : 9.0, uNight);
    } else if (part == ${PART.chrome}) {
      metal = 0.0;
      body = vec3(0.10);
      coat = 0.6;
    } else {
      metal = 0.0;
      coat = 0.0;
      high = u.y;
      body *= 0.93 + 0.14 * noise.w;
      if (ART[row + 5].w > 4.5 && body.r + body.b > 0.09 && u.y > 1.0) {
        // the bed of a lorry: ribs, dents, scratches where stones have hit it, dust that has run down with the rain
        float rib = abs(fract(u.x / 0.66 + 0.5) - 0.5) * 0.66;
        vec4 old_ = texture(uNoise, u * vec2(1.9, 0.35) + dice * 3.0), dent = texture(uNoise, u * 1.3 + 0.4);
        m = normalize(m + vec3(0.0, 0.0, 0.35 * smoothstep(0.05, 0.02, abs(u.y - 1.74)) * sign(u.y - 1.74)) + (dent.xyz - 0.5) * 0.12);
        body *= 1.0 - 0.45 * smoothstep(0.045 + e, 0.035, rib) * smoothstep(0.02, 0.03 + e, rib);
        body = mix(body, vec3(0.13, 0.075, 0.045), 0.6 * smoothstep(0.70, 0.76, dent.w) * smoothstep(0.45, 0.6, old_.z));
        body = mix(body, vec3(0.20, 0.175, 0.14), (0.25 + 0.45 * smoothstep(0.35, 0.7, old_.w)) * smoothstep(2.5, 1.2, u.y));
      }
    }

    // ---- dust in summer, salt in winter, snow on whatever has stood for a while, rain
    float winter = snowAt(vPos.z, 0.5);
    float grime = (0.15 + 0.85 * dice) * smoothstep(0.9, 0.1, high + 0.25 * (noise.w - 0.5)) * dirt * mix(0.13, 0.5, winter) * (1.0 - 0.6 * uAir.w);
    body = mix(body, mix(vec3(0.20, 0.175, 0.14), vec3(0.28, 0.275, 0.27), winter), grime);
    coat *= 1.0 - 0.75 * grime;
    float lies = winter * smoothstep(0.42, 0.72, n.z + 0.5 * (noise.z - 0.5)) * mix(smoothstep(0.05, 0.30, dice), part > 3 ? 0.0 : 0.30, drive) * step(float(part), 6.5);
    body = mix(body, vec3(0.70, 0.76, 0.86) * 0.98, lies);
    own *= 1.0 - lies * step(float(part), 6.5) * step(3.5, float(part));
    coat *= 1.0 - lies;
    metal *= 1.0 - lies;
    coat = min(coat + 0.02 * uAir.w * step(0.03, coat), 1.0);

    // ---- light
    float key = shadowAt(vPos, n) * cloudShade(vPos);
    float open = deep * mix(0.55, 1.0, smoothstep(0.1, 0.8, high)) * corner(texture(uPlace, vAt.xy).b);
    float facing = clamp(-dot(look, m), 0.0, 1.0);
    vec3 away = reflect(look, m);
    float mirror = coat < 0.001 ? 0.0 : coat + (1.0 - coat) * pow(1.0 - facing, 5.0) * smoothstep(0.0, 0.04, coat);
    // what stands around: the sky, a dark line of houses and trees, the road
    float line_ = 0.07 + 0.26 * texture(uNoise, away.xy * 0.17 + vPos.xy * 0.0013).z;
    vec3 houses = vec3(0.115, 0.11, 0.10) * (uUp * 0.8 + uSunLight * 0.16);
    vec3 road = mix(vec3(0.10), vec3(0.42), winter) * (uUp * 0.8 + uSunLight * max(uSun.z, 0.0) * key) * mix(0.35, 1.0, smoothstep(0.1, 1.0, high));
    vec3 sky = skyColour(vec3(away.xy, max(away.z, 0.0)));
    vec3 seen = mix(mix(houses, road, smoothstep(0.03, -0.14, away.z)), sky, smoothstep(line_ - 0.045, line_ + 0.045, away.z));
    vec2 uv = vAt.xy;
    vec3 lamps = lampsAt(uv, high), to = vec3(0.0, 0.0, 1.0);
    ${LAMPWARD}
    // on a dark day the lamps are on already, but nobody sees them in a windscreen yet
    float lamplit = smoothstep(0.12, 0.6, uNight);
    seen += lampsAt(uv + away.xy * 5.0 * uWrap, 0.0) * 0.5 * lamplit;
    vec3 c = body * (daylight(m, 0.9, key, open) * (1.0 - 0.35 * metal) + lamps * (0.32 + 0.80 * max(dot(m, to), 0.0)));
    // the flakes in the paint give back a soft picture of the sky
    c += body * metal * (mix(road, mix(sky, uUp, 0.4), smoothstep(-0.35, 0.45, away.z)) * 0.75 * open + uSunLight * key * 0.9 * pow(max(dot(away, uSun), 0.0), 9.0));
    c = c * (1.0 - mirror) + seen * mirror * mix(0.45, 1.0, open);
    c += uSunLight * key * smoothstep(0.01, 0.045, coat) * (pow(max(dot(away, uSun), 0.0), 900.0) * 14.0 + pow(max(dot(away, uSun), 0.0), 90.0) * 0.12);
    // the lamp overhead runs over bonnet, roof and boot, the next one down the street is there already
    float near_ = max(dot(away, to), 0.0), next_ = max(dot(away, normalize(vec3(-to.xy * 2.6, to.z))), 0.0);
    c += lamps * lamplit * smoothstep(0.01, 0.045, coat) * (pow(near_, 420.0) * 9.0 + pow(next_, 420.0) * 2.5 + pow(near_, 22.0) * (0.10 + 0.25 * metal));
    c *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
    fragColour = vec4(air(c + own * uDim, vPos), cover);
    return;
`;

/**
 * Branches of the big `if` over all materials. They may read r (metres along and up), q, side,
 * n, look, far, detail, vTone and set body, bend (slope), hollow (light in the hollows), gloss
 * and cover.
 */
export const ALIVE = (is: Record<(typeof STUFF)[number], string>): string => /* glsl */ `else if ${is.body} {
#ifdef THING
${VEHICLE}
#else
    gloss = 0.8;
#endif
  } else if ${is.glass} {
    body = vec3(0.02, 0.022, 0.025);
    gloss = 1.0;
  } else if ${is.rubber} {
    body *= 0.85 + 0.3 * cloud(r, vec2(0.6)).w;
    gloss = 0.14;
  } else if ${is.lens} {
    gloss = 0.6;
  } else if ${is.tail} {
    gloss = 0.4;
  } else if ${is.cloth} {
    // 0 is an awning; what somebody has on: 1 cloth, 2 denim, 3 shoes, 4 a helmet, 5 the square bag of a courier
    float sort = floor((r.x + 10.0) / 20.0), e = max(px.x, px.y);
    r.x -= 20.0 * sort;
    vec4 a = cloud(r, vec2(0.72, 0.90)), b = cloud(r + 0.4, vec2(0.19, 0.26));
    bend = (a.xy - 0.5) * vec2(0.55, 0.50) + (b.xy - 0.5) * 0.22;
    body *= 0.90 + 0.20 * a.z;
    if (sort > 0.5) settles = 0.08;
    if (sort > 1.5 && sort < 2.5) {
      body *= (0.76 + 0.40 * b.w) * mix(1.0, 1.3, smoothstep(0.20, 0.0, abs(r.y - 0.68)));
      bend *= vec2(0.9, 1.4);
    } else if (sort > 2.5 && sort < 3.5) {
      body = mix(body, vec3(0.35), smoothstep(0.024 + e, 0.024 - e, r.y));
      gloss = 0.2;
    } else if (sort > 3.5 && sort < 4.5) {
      // openings for the wind between the ribs of the shell
      float rib = abs(fract(r.x / 0.08 * 1.1 + 0.5) - 0.5), slot = smoothstep(0.30, 0.36, rib) * smoothstep(1.676, 1.683, r.y) * smoothstep(1.714, 1.707, r.y);
      body *= 1.0 - 0.9 * slot;
      bend = vec2(0.0);
      gloss = 0.55 * (1.0 - slot);
    } else if (sort > 4.5) {
      // stiff cloth over foam: seams along its edges, a zip around the lid, a strip that shines back
      vec2 h = vec2(0.215, 0.225), p = vec2(abs(r.x) < h.x ? r.x : abs(r.x) - h.x - 0.19, r.y);
      float seam = min(min(abs(abs(p.x) - (abs(r.x) < h.x ? h.x : 0.19) + 0.012), abs(abs(p.y) - h.y + 0.012)), 1.0);
      body *= (0.80 + 0.32 * b.w) * (1.0 - 0.45 * smoothstep(0.004 + e, 0.002, seam));
      float zip = smoothstep(0.005 + e, 0.003, abs(p.y - 0.135)), strip_ = smoothstep(0.013 + e, 0.013 - e, abs(p.y + 0.085)) * step(abs(p.y), h.y);
      body = mix(body, vec3(0.012), zip);
      body = mix(body, vec3(0.42, 0.43, 0.44), strip_ * 0.85);
      // a pocket for papers behind which nobody has put any
      float pocket = max(abs(r.x) - 0.105, abs(r.y - 0.03) - 0.062);
      body *= 1.0 - 0.5 * smoothstep(0.004 + e, 0.001, abs(pocket)) * step(abs(r.x), h.x);
      bend = (a.xy - 0.5) * 0.35 + (b.xy - 0.5) * 0.25;
      gloss = 0.22;
    }
  } else if ${is.skin} {
    settles = 0.0;
    if (r.x > 10.0) {
      r.x -= 20.0;
      float e = max(px.x, px.y), dice = 0.31, man = 1.0, old = 0.0;
      if (dot(n.xy, n.xy) > 0.05) ${FACE}
    }
  } else if ${is.hair} {
    float strand = cloud(r, vec2(0.11, 1.25)).w;
    body *= 0.80 + 0.40 * strand;
    bend.x = (strand - 0.5) * 0.4;
    settles = 0.05;
  }`;
