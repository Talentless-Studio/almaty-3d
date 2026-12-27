/**
 * Bodies of cars from a few dozen numbers: five lines run around the body from the sill to the
 * edge of the bonnet, the cabin stands on the uppermost. What is only drawn on them (lamps,
 * grilles, gaps of the doors) the shader in alive.ts knows by the same numbers.
 */
import type { Solid } from './mold.ts';
import { type Corner, Shell, type Skin } from './vehicle-shell.ts';

/** at the nose, over the front wheel, at the foot of the windscreen, over the rear wheel, at the tail */
type Along = readonly [number, number, number, number, number];

export interface Body {
  long: number;
  wide: number;
  /** y of the front and of the rear axle, the middle of the car is 0 */
  axles: readonly [number, number];
  /** radius of a wheel, its width */
  wheel: readonly [number, number];
  /** for each of the five lines: height over the road, metres inside the widest outline */
  lines: readonly (readonly [Along, Along])[];
  /** how long the rounded corners are, how square (2 = a circle) */
  nose: readonly [number, number];
  tail: readonly [number, number];
  /** foot of the windscreen: y and z in the middle, y at the side */
  foot: readonly [number, number, number];
  /** its upper edge: y and z in the middle, x, y and z at the side */
  head: readonly [number, number, number, number, number];
  /** upper edge of the rear window, the same way, and its foot */
  back: readonly [number, number, number, number, number];
  end: readonly [number, number, number];
  /** highest point of the roof: y, z */
  roof: readonly [number, number];
  /** how far the side windows stand inside the edge below them, front and rear */
  shelf: readonly [number, number];
  /** the pillar between the doors: y below and above, half its width; end of the last side window below and above */
  pillars: readonly [number, number, number, number, number];
  /** nothing but sheet metal behind the front doors */
  van?: boolean;
  /** what stands on the roof */
  extra?: 'taxi' | 'police' | 'ambulance' | 'rails';
  art: Art;
}

/** What is drawn on a body, in metres: from the middle outwards on nose and tail, along the car and up on its sides. */
export interface Art {
  /** half its width above and below, lower and upper edge; 0 none, 1 dark bars, 2 net, 3 chrome bars, 4 upright bars */
  grille: readonly [number, number, number, number, number];
  /** opening in the bumper: half its width, lower and upper edge */
  mouth: readonly [number, number, number];
  /** inner and outer end, lower and upper edge at the inner end, rise per metre outwards, how high the inner end is (1 = as the outer one); 0 modern, 1 round, 2 ribbed glass */
  lamp: readonly [number, number, number, number, number, number, number];
  /** the same for the tail lamps; 0 bands of light, 1 three fields, 2 upright, 3 one line across the whole tail */
  stop: readonly [number, number, number, number, number, number, number];
  /** lid of the boot: half its width, lower edge */
  lid: readonly [number, number];
  /** front edge, gap between the doors, rear edge, height of the handles */
  doors: readonly [number, number, number, number];
  /** upper edge of the sill, width of the black plastic around the wheels */
  flank: readonly [number, number];
  /** 0 none, 1 taxi, 2 police, 3 ambulance, 4 rubber strip */
  stripe: number;
  /** 0 a cap of steel, 1 five spokes, 2 ten spokes, 3 five double spokes, 4 bare steel */
  rim: number;
  /** frames of windows and lamps, 0..1 */
  chrome: number;
  /** a bumper that sticks out: lower and upper edge */
  bar?: readonly [number, number];
}

/** The numbers of the art for the shader, so many vec4 a model. */
export const ART_ROWS = 11;
export interface Outline {
  long: number;
  wide: number;
  axles: readonly [number, number];
  wheel: number;
  /** lower edge of the side windows, highest point */
  belt: number;
  tall: number;
  /** where the bonnet ends and the boot begins, at the side */
  foot: number;
  end: number;
}
export const outlineOf = (b: Body): Outline => ({ long: b.long, wide: b.wide, axles: b.axles, wheel: b.wheel[0], belt: b.lines[4][0][2], tall: b.roof[1], foot: b.foot[2], end: b.end[2] });
export function artOf(b: Outline, art: Art): number[] {
  const { grille: g, mouth, lamp, stop, lid, doors, flank, stripe, rim, chrome, bar } = art;
  return [
    g[0], g[1], g[2], g[3],
    g[4], ...mouth,
    lamp[0], lamp[1], lamp[2], lamp[3],
    lamp[4], lamp[5], lamp[6], chrome,
    stop[0], stop[1], stop[2], stop[3],
    stop[4], stop[5], stop[6], stripe,
    ...doors,
    ...flank, b.belt, b.tall,
    ...b.axles, b.wheel, rim,
    b.foot, b.end, b.wide / 2, b.long / 2,
    ...lid, ...(bar ?? [0, 0]),
  ];
}

/** Which part of a vehicle a pixel belongs to: the shader gets it with the number of the model, see `mark`. */
export const PART = { nose: 0, side: 1, tail: 2, top: 3, screen: 4, window: 5, rear: 6, wheel: 7, black: 8, patch: 9, plate: 10, light: 11, chrome: 12, plain: 13, coach: 14, brow: 15, stern: 16 } as const;
export type Part = keyof typeof PART;

/** Two numbers for the shader: along and up on a part, with the model and the part packed into them. */
export const mark = (model: number, part: Part, u: number, v: number): [number, number] => [1050 + model * 100 + u, 20 * PART[part] + 10 + v];

const paint = (r: number, g: number, b: number): Skin => ({ stuff: 'body', tone: [r, g, b], own: 0 });
export const PAINT: Skin = { stuff: 'body', tone: [1, 1, 1], own: 1 };
export const DARK = paint(0.02, 0.02, 0.021);
const [AMBER, RED, BLUE] = [paint(0.85, 0.5, 0.06), paint(0.7, 0.02, 0.02), paint(0.02, 0.09, 0.8)];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
type P = [number, number, number];

/** A wheel: tread, wall, and a disc whose spokes the shader draws. The outer side looks to +x. */
export function wheel(s: Shell, model: number, x: number, y: number, radius: number, wide: number, n: number, z = radius): void {
  const at = (r: number, k: number, dx: number): Corner => {
    const a = (k / n) * 2 * Math.PI;
    const [u, v] = [Math.sin(a) * r, Math.cos(a) * r];
    return [x + dx, y + u, z + v, ...mark(model, 'wheel', u, v)];
  };
  for (let k = 0; k < n; k++) {
    s.face(DARK, at(radius, k, -wide), at(radius, k, -0.02), at(radius, k + 1, -0.02), at(radius, k + 1, -wide));
    // a little too wide: the shader cuts it round
    s.face(DARK, at(radius * 1.025, k, -0.018), at(radius * 0.68, k, 0), at(radius * 0.68, k + 1, 0), at(radius * 1.025, k + 1, -0.018));
    s.face(DARK, at(radius * 0.68, k, 0), at(0, 0, -0.045), at(radius * 0.68, k + 1, 0));
  }
}

/** The same from afar: a square, the shader cuts the circle out of it. */
export function disc(s: Shell, model: number, x: number, y: number, radius: number): void {
  const at = (u: number, v: number): Corner => [x, y + u * radius, radius + v * radius, ...mark(model, 'wheel', u * radius, v * radius)];
  s.face(DARK, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
}

/** Darkness on the road under a parked car, cut out by the shader pixel by pixel: good enough from afar. */
function patch(s: Shell, model: number, wide: number, long: number, y = 0): void {
  const [w, l] = [wide / 2 + 0.5, long / 2 + 0.5];
  const at = (a: number, b: number): Corner => [a * w, y + b * l, 0.015, ...mark(model, 'patch', a * w, b * l)];
  s.face(DARK, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
}

/** A box with its own part of the shader on it, a little narrower above. */
export function brick(s: Shell, skin: Skin, model: number, part: Part, u: number, [x0, y0, z0]: P, [x1, y1, z1]: P, slim = 0): void {
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const at = (a: number, b: number, c: number): Corner => {
    const k = c ? 1 - slim : 1;
    return [mx + (a ? x1 - mx : x0 - mx) * k, my + (b ? y1 - my : y0 - my) * k, c ? z1 : z0, ...mark(model, part, u, c ? z1 : z0)];
  };
  s.face(skin, at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1));
  s.face(skin, at(1, 1, 0), at(0, 1, 0), at(0, 1, 1), at(1, 1, 1));
  s.face(skin, at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1));
  s.face(skin, at(0, 1, 0), at(0, 0, 0), at(0, 0, 1), at(0, 1, 1));
  s.face(skin, at(0, 0, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1));
}

interface Rim {
  x: number;
  y: number;
  /** where it looks */
  nx: number;
  ny: number;
  /** metres from the middle of the nose or of the tail */
  s: number;
  zone: Part;
  /** place on the edge of the hole for a wheel */
  turn?: number;
  axle?: number;
}

/** Points around the hole for a wheel. The sheet goes a little too far into it, the shader cuts it round. */
const ROUND = 6;

/** The outline seen from above, right half, from the middle of the nose to the middle of the tail. */
function outline(b: Body, fine: boolean): Rim[] {
  const [hw, hl] = [b.wide / 2, b.long / 2];
  const half = (y: number) => hw * (1 - 0.035 * (y / hl) ** 2);
  const round = (q: number, [size, square]: readonly [number, number]) => size * (1 - (1 - Math.min(q, 1) ** square) ** (1 / square));
  const out: Rim[] = [];
  const ends = fine ? [0, 0.5, 0.84, 0.955, 1] : [0, 0.84, 1];
  const reach = b.wheel[0] + 0.045;
  const nose = [Math.min(b.nose[0], hl - b.axles[0] - reach - 0.07), b.nose[1]] as const;
  const tail = [Math.min(b.tail[0], hl + b.axles[1] - reach - 0.07), b.tail[1]] as const;
  const put = (q: number, y: number, zone: Part, more = {}) => out.push({ x: half(y) * q, y, nx: 0, ny: 0, s: 0, zone, ...more });
  for (const q of ends) put(q, hl - round(q, nose), 'nose');
  const arch = (axle: number, sill: number) => {
    const low = Math.asin(clamp((sill - b.wheel[0]) / reach, -0.8, 0));
    for (let k = 0; k < ROUND; k++) {
      const turn = low + ((Math.PI - 2 * low) * k) / (ROUND - 1);
      put(1, axle + (reach + 0.05) * Math.cos(turn), 'side', { turn, axle });
    }
  };
  if (fine) {
    arch(b.axles[0], b.lines[0][0][1]);
    const last = out[out.length - 1].y;
    const next = b.axles[1] + b.wheel[0] + 0.09;
    const door = clamp(b.foot[2], next + 0.4, last - 0.12);
    for (const y of [door, mix(door, next, 0.5)]) put(1, y, 'side');
    arch(b.axles[1], b.lines[0][0][3]);
  } else for (const y of [b.foot[2], b.axles[1]]) put(1, y, 'side');
  for (const q of [...ends].reverse()) put(q, -hl + round(q, tail), 'tail');
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const [p, q] = [out[Math.max(i - 1, 0)], out[Math.min(i + 1, n - 1)]];
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    [out[i].nx, out[i].ny] = i === 0 ? [0, 1] : i === n - 1 ? [0, -1] : [(p.y - q.y) / l, (q.x - p.x) / l];
  }
  for (let i = 1; i < ends.length; i++) out[i].s = out[i - 1].s + Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
  for (let i = n - 2; i >= n - ends.length; i--) out[i].s = out[i + 1].s + Math.hypot(out[i].x - out[i + 1].x, out[i].y - out[i + 1].y);
  return out;
}

/** Far away the holes for the wheels are gone and the roof has no edge: a tenth of the triangles. */
export function carOf(b: Body, model: number, fine = true): Solid {
  const s = new Shell();
  const [hw, hl] = [b.wide / 2, b.long / 2];
  const [radius, tyre] = b.wheel;
  const stations = [hl, b.axles[0], b.foot[2], b.axles[1], -hl];
  const along = (a: Along, y: number): number => {
    let i = 0;
    while (i < 3 && y < stations[i + 1]) i++;
    return mix(a[i], a[i + 1], clamp((stations[i] - y) / (stations[i] - stations[i + 1] || 1), 0, 1));
  };
  const line = outline(b, fine);
  const corners = fine ? 3 : 2; // points of the outline before it turns into a side

  // ---- the lines around the body
  const lines = fine ? b.lines : [b.lines[0], b.lines[2], b.lines[4]];
  /** how far inside of the outline the flank is at a height */
  const depth = (y: number, h: number): number => {
    let r = 1;
    while (r < lines.length - 1 && along(lines[r][0], y) < h) r++;
    const [low, high] = [along(lines[r - 1][0], y), along(lines[r][0], y)];
    return mix(along(lines[r - 1][1], y), along(lines[r][1], y), clamp((h - low) / (high - low || 1), 0, 1));
  };
  const net: P[][] = lines.map(([z, inside], r) =>
    line.map((c): P => {
      let [d, h] = [along(inside, c.y), along(z, c.y)];
      if (c.turn === undefined) return [c.x - c.nx * d, c.y - c.ny * d, h];
      // lines give way to the hole for a wheel, but stay in the flank: else every wheel sits in a dent
      const reach = radius + 0.038;
      h = Math.max(h, radius + (r === 0 ? reach : reach + 0.05) * Math.sin(c.turn) + Math.max(r - 1, 0) * 0.035);
      d = depth(c.y, h);
      return [c.x - c.nx * d, r === 0 ? c.axle! + reach * Math.cos(c.turn) : c.y - c.ny * d, h];
    }));
  // the corner belongs to the nose on one side and to the flank on the other
  const [front, rear] = [line.findIndex((c) => c.zone === 'side'), line.findIndex((c) => c.zone === 'tail')];
  for (const [from, to, zone] of [[0, front, 'nose'], [front - 1, rear + 1, 'side'], [rear, line.length, 'tail']] as const) {
    s.sheet(PAINT, net.map((row) => row.slice(from, to).map((p, i): Corner => [...p, ...mark(model, zone, zone === 'side' ? p[1] : line[from + i].s, p[2])])));
  }

  // ---- bonnet, boot, and the ledge under the side windows
  const top = net[net.length - 1];
  const plain = (p: P): Corner => [...p, ...mark(model, 'top', p[0], p[1])];
  const black = (p: P): Corner => [...p, ...mark(model, 'black', p[1], p[2])];
  /** the uppermost line at any place of a side */
  const edge = (y: number): P => {
    let i = front - 1;
    while (i < rear - 1 && top[i + 1][1] > y) i++;
    const t = clamp((top[i][1] - y) / (top[i][1] - top[i + 1][1] || 1), 0, 1);
    return [mix(top[i][0], top[i + 1][0], t), y, mix(top[i][2], top[i + 1][2], t)];
  };
  const shelf = (y: number) => mix(b.shelf[0], b.shelf[1], clamp((b.foot[2] - y) / (b.foot[2] - b.end[2]), 0, 1));
  const inner = (y: number): P => {
    const [x, , z] = edge(y);
    return [x - shelf(y), y, z];
  };
  const last = top.length - 1;
  {
    const rims = [...top.slice(corners - 1).filter((p, i) => i === 0 || (p[1] > b.foot[2] + 0.04 && i + corners - 1 < rear)), edge(b.foot[2])];
    const first = rims[0][1];
    const rows: P[][] = [top.slice(0, corners)];
    for (const e of rims.slice(1)) {
      const t = (first - e[1]) / (first - b.foot[2]);
      const y = mix(top[0][1], b.foot[0], t);
      const z = mix(top[0][2], b.foot[1] - 0.03, 1 - (1 - t) ** 1.7);
      rows.push([[0, y, z], ...(fine ? [[e[0] * 0.62, mix(y, e[1], 0.42), mix(z, e[2], 0.4) + 0.012 * Math.sin(Math.PI * Math.min(t * 1.2, 1))] as P] : []), e]);
    }
    s.sheet(PAINT, rows.map((r) => r.map(plain)));
    // under the wipers it is dark
    const w = rows[rows.length - 1];
    if (fine) s.sheet(DARK, [w, w.map((p): P => [p[0] * 0.97, p[1] - 0.1, p[2] - 0.03])].map((r) => r.map(black)));
  }
  {
    const tail = top[last - corners + 1];
    const rows: P[][] = [edge(b.end[2]), ...top.slice(front, last - corners + 1).filter((p) => p[1] < b.end[2] - 0.03)].map((e) => {
      const t = clamp((b.end[2] - e[1]) / (b.end[2] - tail[1] || 1), 0, 1);
      const [y, z] = [mix(b.end[0], top[last][1], t), mix(b.end[1], top[last][2], t)];
      return [[0, y, z], ...(fine ? [[e[0] * 0.6, mix(y, e[1], 0.4), mix(z, e[2], 0.3)] as P] : []), e];
    });
    rows.push(top.slice(last - corners + 1).reverse());
    s.sheet(PAINT, rows.map((r) => r.map(plain)));
  }
  if (fine) {
    const rims = [edge(b.foot[2]), ...top.slice(front - 1, rear + 1).filter((p) => p[1] < b.foot[2] - 0.02 && p[1] > b.end[2] + 0.02), edge(b.end[2])];
    s.sheet(PAINT, [rims, rims.map((e): P => [e[0] - shelf(e[1]) - 0.01, e[1], e[2] + 0.008])].map((r) => r.map(plain)));
  }

  // ---- the cabin
  const [headY, headZ, headX, headSide, headLow] = b.head;
  const [backY, backZ, backX, backSide, backLow] = b.back;
  const [peakY, peakZ] = b.roof;
  const drop = (y: number, from: number, z: number) => (peakZ - z) * clamp((y - peakY) / (from - peakY || 1), 0, 1) ** 2;
  const ridge = (y: number) => peakZ - (y > peakY ? drop(y, headY, headZ) : drop(y, backY, backZ));
  /** upper edge of the side windows */
  const rail = (y: number): P => {
    const t = clamp((headSide - y) / (headSide - backSide), 0, 1);
    return [mix(headX, backX, t) + 0.05 * t * (1 - t), y, mix(headLow - ridge(headSide), backLow - ridge(backSide), t) + ridge(y)];
  };
  const [pillar, pillarUp, thick, lastLow, lastUp] = b.pillars;
  // y below, y above, what follows
  const posts: [number, number, Part][] = fine
    ? [[b.foot[2], headSide, 'side'], [b.foot[2] - 0.13, headSide - 0.09, 'window'], [pillar + thick, pillarUp + thick, 'black'], [pillar - thick, pillarUp - thick, b.van ? 'side' : 'window'], [lastLow, lastUp, 'side'], [b.end[2], backSide, 'side']]
    : [[b.foot[2], headSide, 'window'], [b.van ? pillar : lastLow, b.van ? pillarUp : lastUp, 'side'], [b.end[2], backSide, 'side']];
  for (let i = 0; i < posts.length - 1; i++) {
    const [p, q, part] = [posts[i], posts[i + 1], posts[i][2]];
    const corner = ([y, up]: [number, number, Part], t: number): Corner => {
      const [low, high] = [inner(y), rail(up)];
      const at: P = [mix(low[0], high[0], t) + 0.05 * t * (1 - t), mix(y, up, t), mix(low[2] - 0.012, high[2], t)];
      return [...at, ...mark(model, part, at[1], part === 'window' ? t : at[2])];
    };
    s.sheet(part === 'side' ? PAINT : DARK, (fine ? [0, 0.5, 1] : [0, 1]).map((t) => [corner(p, t), corner(q, t)]));
  }
  const roof = (y: number): P[] => {
    const [e, z] = [rail(y), ridge(y)];
    const ym = y + mix(headY - headSide, backY - backSide, clamp((headSide - y) / (headSide - backSide), 0, 1));
    const inside: P = [e[0] - 0.075, y, e[2] + 0.032];
    return fine ? [[0, ym, z], [inside[0] * 0.6, mix(ym, y, 0.36), mix(z, inside[2], 0.3)], inside, e] : [[0, ym, z], e];
  };
  const spans = [...new Set(posts.map((p) => p[1]))].sort((a, c) => c - a).filter((y, i, a) => i === 0 || i === a.length - 1 || Math.abs(y - a[i - 1]) > 0.15);
  s.sheet(PAINT, spans.map((y) => roof(y).map(plain)));

  // ---- wheels in their holes, mirrors
  if (!fine) for (const axle of b.axles) disc(s, model, hw + 0.012, axle, radius);
  else {
    for (const axle of b.axles) {
      const wide = (radius + 0.045) / Math.cos(Math.PI / 1.7 / (ROUND - 1)) + 0.01;
      const ring = net[0].flatMap(([x], i): P[] => (line[i].axle === axle ? [[x - 0.02, axle + wide * Math.cos(line[i].turn!), radius + wide * Math.sin(line[i].turn!)]] : []));
      const deep = hw - 0.3;
      s.sheet(DARK, [ring.map(black), ring.map((p) => black([deep, p[1], p[2]]))]);
      s.face(DARK, ...[...ring].reverse().map((p) => black([deep, p[1], p[2]])));
      wheel(s, model, hw - 0.025, axle, radius, tyre, 16);
    }
    const y = b.foot[2] - 0.2;
    const [x, , z] = inner(y);
    const big = b.van ? 1.5 : 1;
    const ring = (dy: number, w: number, h: number, dx: number): P[] => [[-0.5, -0.32], [0.42, -0.5], [0.5, 0.12], [0.3, 0.5], [-0.5, 0.42]].map(([a, c]): P => [x + 0.05 + 0.105 * big + dx + a * w * Math.sqrt(big), y + dy, z + 0.085 * big + c * h * big * big]);
    const [tip, middle, glass] = [ring(0.09, 0.09, 0.05, -0.01), ring(0.045, 0.21, 0.125, 0), ring(-0.05, 0.215, 0.14, 0.004)];
    const close = (r: P[]) => [...r, r[0]].map(b.van ? black : plain);
    const shell = b.van ? DARK : PAINT;
    s.sheet(shell, [close(middle), close(tip)]);
    s.sheet(shell, [close(glass), close(middle)]);
    s.face(shell, ...tip.map(b.van ? black : plain));
    s.face(DARK, ...[...glass].reverse().map((p): Corner => [...p, ...mark(model, 'chrome', p[0], p[2])]));
    s.face(DARK, black([x - 0.02, y + 0.03, z]), black([x + 0.08, y + 0.03, z + 0.05 * big]), black([x + 0.08, y - 0.03, z + 0.05 * big]), black([x - 0.02, y - 0.03, z]));
  }
  if (fine && b.extra === 'rails') {
    const [y0, y1] = [headSide - 0.35, backSide + 0.2];
    const at = (y: number, dx: number, dz: number) => black([rail(y)[0] - 0.09 + dx, y, rail(y)[2] + 0.045 + dz]);
    s.sheet(DARK, [[0.02, -0.02], [0.02, 0.035], [-0.02, 0.035], [-0.02, -0.02]].map(([dx, dz]) => [at(y0, dx, dz * 0.4), at(mix(y0, y1, 0.12), dx, dz), at(mix(y0, y1, 0.88), dx, dz), at(y1, dx, dz * 0.4)]));
  }
  s.mirror();

  // ---- windscreen and rear window: not two equal halves, somebody sits on the left
  const screen = (low: P, mid: readonly [number, number], y: number, part: Part, rising: boolean) => {
    const up = roof(y);
    const high = up[up.length - 1];
    const back = rising ? -0.02 : 0.02;
    const doors = b.van === true && part === 'rear';
    const rows = (fine ? [0, 0.5, 1] : [0, 1]).map((t) =>
      (fine ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1]).map((side): Corner => {
        const q = Math.abs(side);
        const c: P = q === 1 ? high : q ? [high[0] * q, up[1][1] + (up[0][1] - up[1][1]) * 0.1 + back, up[1][2] - 0.01] : [0, up[0][1] + back, up[0][2] - 0.01];
        const bulge = 0.12 * t * (1 - t) * (1 - q);
        const p: P = [mix(low[0] * q, c[0], t) * Math.sign(side), mix(mix(mid[0], low[1], q * q), c[1], t) + (rising ? bulge : -bulge), mix(mix(mid[1], low[2], q * q), c[2], t) + bulge * 0.7];
        return [...p, ...(doors ? mark(model, 'tail', Math.abs(p[0]), p[2]) : mark(model, part, p[0], t))];
      }));
    s.sheet(doors ? PAINT : DARK, rising ? rows : rows.reverse());
  };
  screen(inner(b.foot[2]), [b.foot[0] - 0.02, b.foot[1] - 0.015], headSide, 'screen', true);
  screen(inner(b.end[2]), [b.end[0] + 0.02, b.end[1] - 0.01], backSide, 'rear', false);

  // ---- number plates, roof lamps, and what lies under it
  if (fine) {
    for (const [end, z] of [[1, b.art.grille[4] === 3 || b.van ? 0.56 : 0.46], [-1, b.art.lid[1] + 0.13]] as const) {
      const middle = end > 0 ? 0 : last;
      let r = 1;
      while (r < net.length - 1 && net[r][middle][2] < z) r++;
      const [p, q] = [net[r - 1], net[r]].map((row) => [row[middle], row[middle + end]]);
      const surface = (x: number, h: number): Corner => {
        const t = (h - p[0][2]) / (q[0][2] - p[0][2] || 1);
        const y = mix(mix(p[0][1], q[0][1], t), mix(p[1][1], q[1][1], t), Math.abs(x) / p[1][0]);
        return [x, y + end * 0.014, h, ...mark(model, 'plate', -x * end, h - z)];
      };
      s.face(DARK, surface(0.26 * end, z - 0.056), surface(-0.26 * end, z - 0.056), surface(-0.26 * end, z + 0.056), surface(0.26 * end, z + 0.056));
    }
    const [low, w] = [b.lines[0][0][2] + 0.06, hw - 0.12];
    s.face(DARK, black([-w, hl - 0.25, low]), black([w, hl - 0.25, low]), black([w, -hl + 0.25, low]), black([-w, -hl + 0.25, low]));
  }
  const y = headSide - 0.35;
  if (b.extra === 'taxi') brick(s, AMBER, model, 'light', 0, [-0.2, y - 0.07, ridge(y) - 0.02], [0.2, y + 0.07, ridge(y) + 0.13], 0.12);
  if (b.extra === 'police' || b.extra === 'ambulance') {
    const w = b.extra === 'police' ? 0.55 : 0.75;
    brick(s, b.extra === 'police' ? RED : BLUE, model, 'light', 1, [0.06, y - 0.13, ridge(y) - 0.03], [w, y + 0.13, ridge(y) + 0.11], 0.12);
    brick(s, BLUE, model, 'light', 2, [-w, y - 0.13, ridge(y) - 0.03], [-0.06, y + 0.13, ridge(y) + 0.11], 0.12);
  }
  // near ones get it from vehicle-ground.ts
  if (!fine) patch(s, model, b.wide, b.long);
  return s.done();
}
