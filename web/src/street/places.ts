/**
 * Where the things of the map really stand. OpenStreetMap puts lights, gates and stops on the
 * axis of a road and an entrance on the outline of a house; a model stands beside, across or
 * before it, and never in a house, on a road or in an aryk.
 */
import { BACKWARDS, BRIDGE, FIELD, ONEWAY, SPOT, WAY } from '../../../shared/street.ts';
import { columnOf, wallsOf } from './layout.ts';
import { type Area, HALL, type Home, type Plan, type Road, type Thing } from './plan.ts';
import { chance } from './raster.ts';
import { lightAt } from './traffic.ts';

export interface Place {
  kind: string;
  x: number;
  y: number;
  /** radians clockwise from north */
  turn: number;
  /** what the model wants to know: width of a gate, metres; height of a doorstep; seconds a light is late… */
  a: number;
  b: number;
  /** nothing may grow or park within so many metres */
  room: number;
}

export interface Around {
  plan: Plan;
  /** pieces of roads near the block: [road, corner] */
  roads: [number, number][];
  things: Thing[];
  homes: Home[];
  /** metres inside of a road, a path, a house; less than nothing = outside */
  road(x: number, y: number): number;
  walk(x: number, y: number): number;
  wall(x: number, y: number): number;
  level(x: number, y: number): number;
  aryk(r: Road): boolean;
}

/** radius of what one bumps into, metres, and how much room it needs for itself */
const SIZE: Record<string, number> = { bench: 0.6, bin: 0.25, parklamp: 0.17, billboard: 0.75, kiosk: 1.6, atm: 0.4, post: 0.3, hydrant: 0.2, toilets: 2.2, pole: 0.2, swing: 1.8, slide: 1.6, play: 1.9, fitness: 1.8, table: 1.2, picnic: 1.7, drink: 0.4, bikes: 1.1, recycling: 1.4, dump: 2.6, charger: 0.35, parcel: 1.2, board: 0.6, shelter: 1.9, statue: 1.3, memorial: 1.2, sculpture: 1.1, fountain: 2.8, flag: 0.3 };
/** these stand on squares and wide paths */
const PUBLIC = new Set(['statue', 'memorial', 'sculpture', 'fountain', 'flag', 'swing', 'slide', 'play', 'fitness', 'parklamp', 'kiosk', 'billboard', 'pole']);
/** where the aryk begins and ends, with its edges */
const DITCH = [0.96, 1.64] as const;

const keyOf = (x: number, y: number) => `${Math.round(x * 10)},${Math.round(y * 10)}`;
interface Arm {
  r: Road;
  /** the corner of the road, and which way it leaves from there */
  k: number;
  step: 1 | -1;
  dx: number;
  dy: number;
}
const known = new WeakMap<Plan, Map<string, Arm[]>>();
/** Every corner of every street with what leaves from it. */
function corners(plan: Plan): Map<string, Arm[]> {
  let all = known.get(plan);
  if (all) return all;
  known.set(plan, (all = new Map()));
  for (const r of plan.roads) {
    if (r.way > WAY.street || r.flags & BRIDGE) continue;
    for (let k = 0; k < r.x.length; k++) {
      const key = keyOf(r.x[k], r.y[k]);
      const list = all.get(key) ?? [];
      if (!list.length) all.set(key, list);
      for (const step of [1, -1] as const) {
        if (k + step < 0 || k + step >= r.x.length) continue;
        const [dx, dy] = [r.x[k + step] - r.x[k], r.y[k + step] - r.y[k]];
        const d = Math.hypot(dx, dy) || 1;
        list.push({ r, k, step, dx: dx / d, dy: dy / d });
      }
    }
  }
  return all;
}
const crossing = (arms: Arm[] | undefined): boolean => !!arms && arms.length > 2 && arms.some((a) => arms.some((b) => Math.abs(a.dx * b.dy - a.dy * b.dx) > 0.5));
/** Whether one may drive this way along a road. */
const allowed = (r: Road, step: 1 | -1) => !(r.flags & ONEWAY) || (r.flags & BACKWARDS ? step < 0 : step > 0);
/** Along a road from one of its corners: the place after `far` metres and the way it goes there. */
function follow(r: Road, k: number, step: 1 | -1, far: number): [number, number, number, number] {
  let [x, y, dx, dy] = [r.x[k], r.y[k], 0, 0];
  for (let i = k + step; i >= 0 && i < r.x.length; i += step) {
    const d = Math.hypot(r.x[i] - x, r.y[i] - y);
    if (d < 1e-3) continue;
    [dx, dy] = [(r.x[i] - x) / d, (r.y[i] - y) / d];
    if (d >= far) return [x + dx * far, y + dy * far, dx, dy];
    far -= d;
    [x, y] = [r.x[i], r.y[i]];
  }
  return [x, y, dx, dy];
}

interface Axis {
  r: Road;
  i: number;
  /** the nearest point of it, how far away that is, the way it is drawn, on which side of it we are: 1 = right */
  x: number;
  y: number;
  d: number;
  dx: number;
  dy: number;
  side: 1 | -1;
}
function axis(to: Around, x: number, y: number, yes: (r: Road) => boolean): Axis | null {
  let best: Axis | null = null;
  for (const [no, i] of to.roads) {
    const r = to.plan.roads[no];
    if (!yes(r)) continue;
    const [ax, ay] = [r.x[i - 1], r.y[i - 1]];
    const [ex, ey] = [r.x[i] - ax, r.y[i] - ay];
    const long = Math.hypot(ex, ey);
    if (long < 1e-3) continue;
    const t = Math.min(Math.max(((x - ax) * ex + (y - ay) * ey) / (long * long), 0), 1);
    const [px, py] = [ax + ex * t, ay + ey * t];
    const d = Math.hypot(x - px, y - py);
    if (best && d >= best.d) continue;
    best = { r, i, x: px, y: py, d, dx: ex / long, dy: ey / long, side: (x - px) * ey - (y - py) * ex >= 0 ? 1 : -1 };
  }
  return best;
}
const drives = (r: Road) => r.way <= WAY.aisle && !(r.flags & BRIDGE);

/** How far behind the kerb something `wide` metres thick may stand: not in the aryk. */
const behind = (off: number, wide: number, aryk: boolean) => (!aryk || off + wide <= DITCH[0] || off - wide >= DITCH[1] ? off : DITCH[0] - wide >= 0.35 ? DITCH[0] - wide : DITCH[1] + wide);
/** Beside a road: `off` metres behind its kerb, farther out where another road or a house is in the way. */
function beside(to: Around, a: Axis, side: 1 | -1, off: number, wide: number): [number, number] | null {
  const from = behind(off, wide, to.aryk(a.r));
  for (const along of [0, 3, -3, 6, -6, 9, -9]) {
    for (let more = 0; more <= 1.5; more += 0.25) {
      const o = (a.r.half + from + more) * side;
      const [x, y] = [a.x + a.dy * o + a.dx * along, a.y - a.dx * o + a.dy * along];
      if (to.road(x, y) < -from + 0.2 && to.wall(x, y) < -wide - 0.1 && !(more && !fits(to, x, y, wide))) return [x, y];
    }
  }
  return null;
}
/** Not in an aryk: they run beside the greater streets. */
function fits(to: Around, x: number, y: number, wide: number): boolean {
  const gap = -to.road(x, y);
  if (gap - wide >= DITCH[1] || gap + wide <= DITCH[0]) return true;
  const a = axis(to, x, y, drives);
  return !a || !to.aryk(a.r);
}
/** The nearest place where a circle of `wide` metres has room. */
function room(to: Around, x: number, y: number, wide: number, far: number, onPath: boolean): [number, number] | null {
  const free = (px: number, py: number) => to.road(px, py) < -Math.min(wide + 0.25, 7) && to.wall(px, py) < -Math.min(wide + 0.1, 5) && (onPath || to.walk(px, py) < -wide * 0.7) && fits(to, px, py, wide);
  if (free(x, y)) return [x, y];
  for (let d = 0.6; d <= far; d += 0.6) for (let k = 0; k < 14; k++) {
    const [px, py] = [x + Math.sin((k / 14) * 2 * Math.PI) * d, y + Math.cos((k / 14) * 2 * Math.PI) * d];
    if (free(px, py)) return [px, py];
  }
  return null;
}
/** Towards the middle of a road, a path or away from a wall. */
function uphill(f: (x: number, y: number) => number, x: number, y: number): number {
  for (const e of [0.6, 1.5, 3]) {
    const [gx, gy] = [f(x + e, y) - f(x - e, y), f(x, y + e) - f(x, y - e)];
    if (Math.hypot(gx, gy) > 0.02 * e) return Math.atan2(gx, gy);
  }
  return NaN;
}

interface Wall {
  /** the nearest point of it, the way out of the house */
  x: number;
  y: number;
  nx: number;
  ny: number;
  d: number;
  home: Home;
}
/** The nearest wall; `half` = how wide the thing is that needs a place on it. */
function wallAt(to: Around, x: number, y: number, far: number, half: number): Wall | null {
  let best: Wall | null = null;
  for (const home of to.homes) {
    const [x0, y0, x1, y1] = home.box;
    // a part that begins on the third floor has no door in the street
    if (x < x0 - far || x > x1 + far || y < y0 - far || y > y1 + far || (home.part && home.base - to.level(x, y) > 1.5)) continue;
    for (const ring of home.rings) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ex, ey] = [ring[i] - ring[j], ring[i + 1] - ring[j + 1]];
      const long = Math.hypot(ex, ey);
      if (long < 1) continue;
      const least = Math.min(half / long, 0.5);
      const t = Math.min(Math.max(((x - ring[j]) * ex + (y - ring[j + 1]) * ey) / (long * long), least), 1 - least);
      const [px, py] = [ring[j] + ex * t, ring[j + 1] + ey * t];
      const d = Math.hypot(x - px, y - py);
      if (d > far || (best && d >= best.d)) continue;
      let [nx, ny] = [ey / long, -ex / long];
      if (to.wall(px + nx * 0.6, py + ny * 0.6) > to.wall(px - nx * 0.6, py - ny * 0.6)) [nx, ny] = [-nx, -ny];
      // another house stands against it
      if (to.wall(px + nx, py + ny) > -0.5) continue;
      best = { x: px, y: py, nx, ny, d, home };
    }
  }
  return best;
}

/** A traffic light on the map becomes a pole at the right kerb for everybody who comes up to it. */
function lights(t: Thing, to: Around): Place[] {
  const map = corners(to.plan);
  const out: Place[] = [];
  /** a pole for drivers who go (hx, hy) and stop at (x, y) */
  const pole = (r: Road, x: number, y: number, hx: number, hy: number) => {
    for (const back of [0, 1.5, 3, 5, 7, 9]) for (const off of [0.75, 2.1]) {
      const o = r.half + behind(off, 0.17, to.aryk(r));
      const [px, py] = [x - hx * back + hy * o, y - hy * back - hx * o];
      if (to.road(px, py) > -0.45 || to.wall(px, py) > -0.4) continue;
      const { late, street } = lightAt(t.x, t.y, Math.atan2(hx, hy));
      out.push({ kind: 'signals', x: px, y: py, turn: Math.atan2(-hx, -hy), a: late, b: street + (r.half > 5.2 ? 2 : 0), room: 3.6 });
      return;
    }
  };
  const arms = map.get(keyOf(t.x, t.y));
  if (crossing(arms)) {
    const great = arms!.some((a) => a.r.way <= WAY.tertiary);
    for (const a of arms!) {
      if (a.r.way > (great ? WAY.tertiary : WAY.street) || !allowed(a.r, -a.step as 1 | -1)) continue;
      const wide = arms!.reduce((w, b) => (Math.abs(a.dx * b.dy - a.dy * b.dx) > 0.5 ? Math.max(w, b.r.half) : w), 3);
      const [x, y, dx, dy] = follow(a.r, a.k, a.step, wide + 2.5);
      pole(a.r, x, y, -dx, -dy);
    }
    return out;
  }
  const a = axis(to, t.x, t.y, (r) => r.way <= WAY.street && !(r.flags & BRIDGE));
  if (!a || a.d > 6) return out;
  /** metres to the next crossing */
  const ahead = (step: 1 | -1): number => {
    let [far, x, y] = [0, a.x, a.y];
    for (let k = step > 0 ? a.i : a.i - 1; k >= 0 && k < a.r.x.length && far < 45; k += step) {
      far += Math.hypot(a.r.x[k] - x, a.r.y[k] - y);
      [x, y] = [a.r.x[k], a.r.y[k]];
      if (crossing(map.get(keyOf(x, y)))) return far;
    }
    return 45;
  };
  const both = [1, -1].filter((s) => allowed(a.r, s as 1 | -1)) as (1 | -1)[];
  const near = both.map(ahead);
  both.forEach((step, k) => {
    // before a crossing it speaks to those who come up to it; in the middle of a street to everybody
    if (both.length > 1 && Math.min(...near) < 45 && near[k] > near[1 - k]) return;
    pole(a.r, a.x, a.y, a.dx * step, a.dy * step);
  });
  return out;
}

/** Where the map has a house for the metro already, its doors go into that wall; a column with an M stands wherever there is no room for a pavilion. */
function metro(t: Thing, to: Around): Place[] {
  const column = (x: number, y: number, turn: number): Place[] => {
    const at = room(to, x, y, 0.5, 5, false) ?? room(to, x, y, 0.4, 5, true);
    return at ? [{ kind: 'metro', x: at[0], y: at[1], turn: uphill(to.walk, ...at) || turn, a: 0, b: t.name, room: 1.5 }] : [];
  };
  const w = wallAt(to, t.x, t.y, 2, 2.6);
  if (w && to.wall(w.x + w.nx * 1.5, w.y + w.ny * 1.5) < -1 && to.road(w.x + w.nx * 2, w.y + w.ny * 2) < 0) {
    const turn = Math.atan2(w.nx, w.ny);
    return [{ kind: 'metro', x: w.x, y: w.y, turn, a: 2, b: t.name, room: 3.4 }, ...column(w.x + w.nx * 2.2 + w.ny * 3.6, w.y + w.ny * 2.2 - w.nx * 3.6, turn)];
  }
  let best: { turn: number; score: number } | null = null;
  for (let k = 0; k < 16; k++) {
    const turn = (k / 16) * 2 * Math.PI;
    const [fx, fy] = [Math.sin(turn), Math.cos(turn)];
    let least = 9;
    for (const s of [-1, 0, 1]) for (const d of [3, 0, -0.33, -0.66, -1]) {
      const deep = d > 0 ? d : d * HALL[1];
      const [x, y] = [t.x + fx * deep + (fy * s * HALL[0]) / 2, t.y + fy * deep - (fx * s * HALL[0]) / 2];
      least = Math.min(least, -to.wall(x, y) - 0.8, d > 0 ? 9 : -to.road(x, y) - 0.8);
    }
    const score = least + (to.walk(t.x + fx * 1.5, t.y + fy * 1.5) > 0 ? 1.5 : 0) - (to.walk(t.x - fx * 5, t.y - fy * 5) > 0 ? 1 : 0);
    if (least > 0 && (!best || score > best.score)) best = { turn, score };
  }
  if (best) return [{ kind: 'metro', x: t.x - (Math.sin(best.turn) * HALL[1]) / 2, y: t.y - (Math.cos(best.turn) * HALL[1]) / 2, turn: best.turn, a: 1, b: t.name, room: 6 }];
  return column(t.x, t.y, 0);
}

/** Everything about one thing of the map; `kind` = its model. */
export function settle(t: Thing, kind: string, to: Around): Place[] {
  const { x, y } = t;
  /** the same number for a whole park: its lamps, benches and bins are of one kind */
  const zone = 0.001 + 0.998 * chance(Math.round(x / 240), Math.round(y / 240), 63);
  const one = (p: Partial<Place>): Place[] => [{ kind, x, y, turn: Number.isNaN(t.turn) ? 0 : t.turn, a: t.name, b: t.spot, room: 0, ...p }];
  if (kind === 'signals') return lights(t, to);
  if (kind === 'metro') return metro(t, to);

  if (kind === 'gate' || kind === 'barrier') {
    const road = axis(to, x, y, (r) => r.way <= WAY.track && !(r.flags & BRIDGE));
    const path = axis(to, x, y, (r) => r.way >= WAY.pedestrian && r.way <= WAY.cycleway);
    const fence = axis(to, x, y, (r) => r.way >= WAY.fence && r.way <= WAY.retaining);
    // across the road; a gate without a road is part of its fence
    const on = road && road.d < road.r.half + 0.5 ? road : path && path.d < 1.5 && kind === 'gate' ? path : null;
    // cars go through all day: in a street it always stands open, in the yards more often than not
    const free = !!road && on === road && (road.r.way <= WAY.street || (kind === 'gate' && road.r.way <= WAY.aisle && chance(x, y, 71) < 0.6));
    if (on) return one({ x: on.x, y: on.y, turn: Math.atan2(on.dx, on.dy), a: on === road ? Math.max(2 * on.r.half, 2.8) : on.r.half * 2 < 1.7 ? 0 : on.r.half * 2, b: Number(free), room: 2 });
    if (kind === 'barrier') return [];
    if (fence && fence.d < 1) return one({ x: fence.x, y: fence.y, turn: Math.atan2(fence.dy, -fence.dx), a: 0, b: 0 });
    return to.road(x, y) < -0.5 && to.wall(x, y) < -0.4 ? one({ turn: uphill(to.road, x, y) || 0, a: 0, b: 0 }) : [];
  }
  if (kind === 'bollard') {
    const road = axis(to, x, y, drives);
    if (road && road.d < road.r.half + 0.3) return ([1, -1] as const).flatMap((s) => {
      const o = (road.r.half + 0.4) * s;
      return one({ x: road.x + road.dy * o, y: road.y - road.dx * o, turn: 0 });
    }).filter((p) => to.road(p.x, p.y) < -0.2 && to.wall(p.x, p.y) < -0.3);
    const on = axis(to, x, y, (r) => r.way >= WAY.pedestrian && r.way <= WAY.cycleway);
    if (!on || on.d > on.r.half + 0.5) return to.wall(x, y) < -0.3 ? one({ turn: 0 }) : [];
    const n = Math.max(Math.round((2 * on.r.half) / 1.4), 1);
    return Array.from({ length: n }, (_, k) => ((k + 0.5) / n - 0.5) * 2 * on.r.half).flatMap((o) => one({ x: on.x + on.dy * o, y: on.y - on.dx * o, turn: 0 }));
  }
  if (kind === 'door') {
    const near = wallAt(to, x, y, 2, 0.6);
    if (!near) return [];
    const off = (w: { x: number; y: number; dx: number; dy: number }) => Math.abs((near.x - w.x) * w.dy - (near.y - w.y) * w.dx) + Math.hypot(near.nx - w.dy, near.ny + w.dx);
    const w = wallsOf(near.home).reduce((a, b) => (off(b) < off(a) ? b : a));
    let at = (near.x - w.x) * w.dx + (near.y - w.y) * w.dy;
    // an iron one fits between two windows, a wide one of glass takes the place of a window; a staircase has none on the ground floor
    const iron = w.blind || (t.spot === SPOT.door && w.columns > 1 && w.wide - 2 * w.half > 1.2);
    const column = Math.min(Math.max(Math.floor(at / w.wide), 0), w.columns - 1);
    if (!w.blind) at = !iron || (w.stairs && columnOf(near.home, column) === 2) ? (column + 0.5) * w.wide : Math.min(Math.max(Math.round(at / w.wide), 1), w.columns - 1) * w.wide;
    const half = Math.min(iron ? 0.65 : 1.3, w.len / 2);
    at = Math.min(Math.max(at, half), w.len - half);
    const [px, py] = [w.x + w.dx * at, w.y + w.dy * at];
    // so high is the floor over the ground before it
    const step = near.home.base + near.home.rise - to.level(px + near.nx, py + near.ny);
    return one({ x: px, y: py, turn: Math.atan2(near.nx, near.ny), a: Math.max(step, 0), b: iron ? SPOT.door : SPOT.entry, room: 1.5 });
  }
  if (kind === 'stop') {
    const a = axis(to, x, y, (r) => r.way <= WAY.street && !(r.flags & BRIDGE)) ?? axis(to, x, y, drives);
    if (!a || a.d > a.r.half + 9) return room(to, x, y, 1.2, 3, true) ? one({ turn: uphill(to.road, x, y) || 0, a: 1 }) : [];
    // on the axis one cannot see for which side it is: the right one
    const side = a.d > 0.8 ? a.side : a.r.flags & BACKWARDS ? -1 : 1;
    const at = beside(to, a, side, 2.6, 0.9);
    const turn = (p: [number, number]) => Math.atan2(a.x - p[0] + a.dx * ((p[0] - a.x) * a.dx + (p[1] - a.y) * a.dy), a.y - p[1] + a.dy * ((p[0] - a.x) * a.dx + (p[1] - a.y) * a.dy));
    if (at) {
      // two of them for one stop: where the bus halts and where people wait
      const twin = to.things.some((o) => o !== t && o.spot === SPOT.stop && Math.hypot(o.x - x, o.y - y) < 14 && (o.x < x || (o.x === x && o.y < y)) && ((o.x - a.x) * a.dy - (o.y - a.y) * a.dx) * side > -0.8);
      return twin ? [] : one({ x: at[0], y: at[1], turn: turn(at), a: 0, room: 3.4 });
    }
    // no room for a shelter: only its sign
    const sign = beside(to, a, side, 0.7, 0.15);
    return sign ? one({ x: sign[0], y: sign[1], turn: turn(sign), a: 1, room: 1 }) : [];
  }

  const wide = SIZE[kind] ?? 0.4;
  if (kind === 'atm' || kind === 'parcel') {
    // with its back to a wall
    const w = wallAt(to, x, y, 5, wide);
    if (w) {
      const out = kind === 'atm' ? 0.36 : 0.34;
      const [px, py] = [w.x + w.nx * out, w.y + w.ny * out];
      return to.road(px, py) < -0.8 ? one({ x: px, y: py, turn: Math.atan2(w.nx, w.ny), room: 1.2 }) : [];
    }
  }
  const zoned = kind === 'parklamp' || kind === 'bench' || kind === 'bin';
  let at: [number, number] | null = null;
  if (to.road(x, y) > -wide - 0.3) {
    const a = axis(to, x, y, drives);
    if (a) at = beside(to, a, a.d > 0.5 ? a.side : 1, 1, wide);
  }
  at ??= room(to, x, y, wide, 3 + wide * 2, PUBLIC.has(kind));
  if (!at) return [];
  let { turn } = t;
  if (Number.isNaN(turn)) {
    // benches look at the path, boards and kiosks at whatever people walk or drive on
    const path = to.walk(...at) > -5 ? uphill(to.walk, ...at) : NaN;
    turn = kind === 'billboard' ? uphill(to.road, ...at) + Math.PI / 2 : Number.isNaN(path) ? uphill(to.road, ...at) : path;
    if (Number.isNaN(turn)) turn = chance(x, y, 61) * 2 * Math.PI;
  } else if (kind === 'billboard') {
    // seen by those who come, not by those who stand before it
    const a = axis(to, ...at, drives);
    if (a && a.d < a.r.half + 8) turn = Math.atan2(a.dx * a.side, a.dy * a.side) + Math.PI;
  }
  return one({ x: at[0], y: at[1], turn, a: zoned ? zone : t.name, room: kind === 'billboard' ? 7 : wide > 1 ? wide + 1.4 : 0 });
}

// ---------------------------------------------------------------- playgrounds and courts

/** Metres to the edge of an area, more than nothing inside. */
export function depth(rings: Float32Array[], x: number, y: number): number {
  let [inside, d] = [false, Infinity];
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const [ex, ey] = [r[i] - r[j], r[i + 1] - r[j + 1]];
    if (r[i + 1] > y !== r[j + 1] > y && x < (ex * (y - r[j + 1])) / ey + r[j]) inside = !inside;
    const t = Math.min(Math.max(((x - r[j]) * ex + (y - r[j + 1]) * ey) / (ex * ex + ey * ey || 1), 0), 1);
    d = Math.min(d, Math.hypot(x - r[j] - ex * t, y - r[j + 1] - ey * t));
  }
  return inside ? d : -d;
}
/** The longest edge says how a court lies. */
function lies(ring: Float32Array): [number, number] {
  let [best, dx, dy] = [0, 1, 0];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ex, ey] = [ring[i] - ring[j], ring[i + 1] - ring[j + 1]];
    const long = Math.hypot(ex, ey);
    if (long > best) [best, dx, dy] = [long, ex / long, ey / long];
  }
  return [dx, dy];
}
const TOYS = ['play', 'swing', 'slide', 'fitness', 'swing', 'play', 'slide'];
/** Hardly anybody has mapped the swings: what stands on a playground, and the ends of a court. */
export function toys(area: Area, things: Thing[]): Place[] {
  const { field, rings, box, random } = area;
  const [x0, y0, x1, y1] = box;
  if (field !== FIELD.playground && field !== FIELD.basketball && field !== FIELD.soccer) return [];
  const own = things.some((t) => t.spot >= SPOT.swing && t.spot <= SPOT.fitness && depth(rings, t.x, t.y) > -1);
  if (own) return [];
  const [dx, dy] = lies(rings[0]);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const at = (u: number, v: number): [number, number] => [cx + dx * u - dy * v, cy + dy * u + dx * v];
  if (field !== FIELD.playground) {
    // from the middle to both ends
    const out: Place[] = [];
    const kind = field === FIELD.basketball ? 'hoop' : 'goal';
    for (const s of [-1, 1]) {
      let far = 0;
      while (far < 70 && depth(rings, ...at(s * (far + 0.5), 0)) > (kind === 'hoop' ? 0.6 : 0.9)) far += 0.5;
      if (far > 5) {
        const [x, y] = at(s * far, 0);
        out.push({ kind, x, y, turn: Math.atan2(-dx * s, -dy * s), a: far, b: 0, room: 2 });
      }
    }
    return out;
  }
  const half = Math.hypot(x1 - x0, y1 - y0) / 2;
  const free: { x: number; y: number; d: number; dice: number }[] = [];
  const GAP = 5.4;
  for (let i = -Math.ceil(half / GAP); i * GAP <= half; i++) for (let j = -Math.ceil(half / GAP); j * GAP <= half; j++) {
    const [x, y] = at(i * GAP + (chance(i, j, 1 + Math.floor(random * 90)) - 0.5) * 0.8, j * GAP + (chance(i, j, 2 + Math.floor(random * 90)) - 0.5) * 0.8);
    const d = depth(rings, x, y);
    if (d > 2) free.push({ x, y, d, dice: chance(i, j, 3 + Math.floor(random * 90)) });
  }
  free.sort((a, b) => a.dice - b.dice);
  const turn = Math.atan2(dx, dy);
  const out: Place[] = free.slice(0, TOYS.length).map(({ x, y, dice }, k) => ({ kind: TOYS[k], x, y, turn: turn + Math.floor(dice * 997 % 4) * (Math.PI / 2) + (dice - 0.5) * 0.2, a: random, b: 0, room: 2.4 }));
  // parents sit at the edge
  for (const s of [-1, 1]) {
    let far = 0;
    while (far < 40 && depth(rings, ...at(0.8, s * (far + 0.5))) > 0.9) far += 0.5;
    if (far < 2.5) continue;
    const [x, y] = at(0.8, s * far);
    if (out.every((o) => Math.hypot(o.x - x, o.y - y) > 2.6)) out.push({ kind: 'bench', x, y, turn: Math.atan2(dy * s, -dx * s), a: random, b: 0, room: 0 });
  }
  return out;
}
