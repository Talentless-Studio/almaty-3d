/**
 * Cars that drive on the streets of the map: they keep to the right, keep their distance, stop
 * at red lights and for somebody who stands on the road. Knows roads and numbers only; life.ts
 * draws what comes out of it.
 */
import { BACKWARDS, BRIDGE, ONEWAY, ROUND, STREET_TILE, WAY } from '../../../shared/street.ts';
import type { Obstacle } from './drive.ts';
import { PARKED } from './plan.ts';
import { type Vehicle, VEHICLES } from './vehicles.ts';

/** The roads of one street tile, as the worker sends them. */
export interface Net {
  /** NET numbers a road: way, half its width, flags, lanes, on which sides cars are parked (see parkingOf), how many points */
  roads: Float32Array<ArrayBuffer>;
  /** x, y of all of them */
  points: Float32Array<ArrayBuffer>;
  /** x, y of the traffic lights */
  signals: Float32Array<ArrayBuffer>;
}
export const NET = 6;

/** A piece of road between two crossings. */
interface Edge {
  no: number;
  way: number;
  half: number;
  oneway: boolean;
  bridge: boolean;
  /** lanes in each direction */
  lanes: number;
  /** width of a lane and where the first one begins, metres to the right of the middle */
  wide: number;
  first: number;
  /** how far cars that are parked on one side only push everybody to the right, seen along the way the edge is drawn */
  aside: number;
  x: number[];
  y: number[];
  /** metres from the start, for every point */
  run: number[];
  long: number;
  /** nodes at both ends */
  ends: [string, string];
  /** metres from the start at which a light stands */
  lights: { at: number; x: number; y: number }[];
}

interface Node {
  x: number;
  y: number;
  edges: { edge: Edge; from: boolean }[];
  light: boolean;
  /** who drives over it right now */
  busy: Car | null;
  since: number;
}

interface Turn {
  edge: Edge;
  way: 1 | -1;
  /** radians, to the left is more than nothing */
  bend: number;
  /** the lane there */
  lane: number;
  /** the lanes meet before the middle of the crossing or behind it: metres after the end of the old edge, and after the start of this one */
  out: number;
  into: number;
}

export interface Car {
  no: number;
  kind: Vehicle;
  tone: number;
  edge: Edge;
  /** 1 = the way the edge is drawn, -1 = against it */
  way: 1 | -1;
  lane: number;
  /** metres driven on this edge */
  s: number;
  v: number;
  /** what it takes next, far enough to stop in time: the crossing of two avenues is several short edges */
  path: Turn[];
  /** cars around it, looked up now and then */
  near: Car[];
  looked: number;
  /** its nose and its tail: the tail follows the nose as a trailer would */
  x: number;
  y: number;
  bx: number;
  by: number;
  /** where it looks, its middle and its bumper */
  dx: number;
  dy: number;
  mx: number;
  my: number;
  fx: number;
  fy: number;
  braking: boolean;
  /** how patient the driver is, 0..1 */
  mood: number;
  waited: number;
}

/** metres a second by the number in WAYS */
const SPEED: Record<number, number> = { [WAY.motorway]: 22, [WAY.trunk]: 18, [WAY.primary]: 14.5, [WAY.secondary]: 13, [WAY.tertiary]: 11.5, [WAY.street]: 8, [WAY.service]: 5 };
/** cars on a hundred metres of road at a busy hour */
const CROWD: Record<number, number> = { [WAY.motorway]: 3.2, [WAY.trunk]: 3.2, [WAY.primary]: 3.4, [WAY.secondary]: 2.4, [WAY.tertiary]: 1.3, [WAY.street]: 0.35 };

/** Seconds a light takes to go round, and which half of them is green for which street. The lamps of the model run by the same clock. */
export const CYCLE = 56;
export interface Light {
  /** seconds it is late */
  late: number;
  /** which of the two streets it belongs to */
  street: 0 | 1;
}
/** The lights of a whole quarter change together: a great crossing has a dozen of them, and they agree without knowing of each other. `heading` = the way a driver looks. */
export function lightAt(x: number, y: number, heading: number): Light {
  const [i, j] = [Math.floor(x / STREET_TILE), Math.floor(y / STREET_TILE)];
  const late = ((((i * 37 + j * 61) % CYCLE) + CYCLE) % CYCLE) >> 0;
  return { late, street: Math.abs(Math.sin(heading)) > Math.SQRT1_2 ? 1 : 0 };
}
/** What a driver sees: false = he has to stop. The same steps as in the shader of the signals, see still.ts. */
export function green({ late, street }: Light, time: number): boolean {
  const t = (((time + late + 28 * street) % CYCLE) + CYCLE) % CYCLE;
  return t >= 28 && t < 53.5;
}

const dm = (v: number) => Math.round(v * 10);
const keyOf = (x: number, y: number) => `${dm(x)},${dm(y)}`;

export interface Setting {
  /** how many cars at a busy hour, at most */
  most: number;
  /** cars live between these distances from the walker */
  near: number;
  far: number;
}

export class Traffic {
  readonly cars: Car[] = [];
  private tiles = new Map<string, { edges: Edge[]; signals: Float32Array }>();
  private nodes = new Map<string, Node>();
  private setting: Setting;
  private random: () => number;
  private count = 0;
  private serial = 0;
  private filled = false;
  /** seconds since the first car */
  private now = 0;

  constructor(setting: Setting, random: () => number = Math.random) {
    [this.setting, this.random] = [setting, random];
  }

  has(key: string): boolean {
    return this.tiles.has(key);
  }

  get known(): string[] {
    return [...this.tiles.keys()];
  }

  /** The roads of a tile. Tiles overlap a little: each one keeps what lies inside of it. */
  add(key: string, net: Net): void {
    const [tx, ty] = key.split('_').map(Number);
    const inside = (x: number, y: number) => Math.floor(x / STREET_TILE) === tx && Math.floor(y / STREET_TILE) === ty;
    interface Piece {
      way: number;
      half: number;
      flags: number;
      lanes: number;
      parked: number;
      p: number[];
    }
    const pieces: Piece[] = [];
    for (let r = 0, at = 0; r < net.roads.length / NET; r++) {
      const [way, half, flags, lanes, parked, n] = net.roads.subarray(r * NET, (r + 1) * NET);
      let p: number[] = [];
      const flush = () => {
        if (p.length >= 4) pieces.push({ way, half, flags, lanes, parked, p });
        p = [];
      };
      for (let i = 1; i < n; i++) {
        const [ax, ay, bx, by] = net.points.subarray(2 * (at + i - 1), 2 * (at + i + 1));
        if (!inside((ax + bx) / 2, (ay + by) / 2)) flush();
        else {
          if (!p.length) p.push(ax, ay);
          p.push(bx, by);
        }
      }
      flush();
      at += n;
    }
    // where do they meet?
    const met = new Map<string, number>();
    for (const { p } of pieces) for (let i = 0; i < p.length; i += 2) met.set(keyOf(p[i], p[i + 1]), (met.get(keyOf(p[i], p[i + 1])) ?? 0) + (i && i < p.length - 2 ? 2 : 1));
    const edges: Edge[] = [];
    for (const { way, half, flags, lanes, parked, p } of pieces) {
      for (let from = 0, i = 2; i < p.length; i += 2) {
        if (i < p.length - 2 && (met.get(keyOf(p[i], p[i + 1])) ?? 0) < 3) continue;
        const points = p.slice(from, i + 2);
        from = i;
        if (flags & BACKWARDS) for (let a = 0, b = points.length - 2; a < b; a += 2, b -= 2) [points[a], points[a + 1], points[b], points[b + 1]] = [points[b], points[b + 1], points[a], points[a + 1]];
        const edge = edgeOf(this.count++, way, half, flags, lanes, flags & BACKWARDS ? ((parked & 1) << 1) | (parked >> 1) : parked, points);
        if (edge.long < 0.5) continue;
        edges.push(edge);
        edge.ends.forEach((k, end) => {
          const at = end ? points.length - 2 : 0;
          let node = this.nodes.get(k);
          if (!node) this.nodes.set(k, (node = { x: points[at], y: points[at + 1], edges: [], light: false, busy: null, since: 0 }));
          node.edges.push({ edge, from: !end });
        });
      }
    }
    // lights stand on the axis of a road
    const { signals } = net;
    for (let k = 0; k < signals.length; k += 2) {
      const [x, y] = [signals[k], signals[k + 1]];
      const node = this.nodes.get(keyOf(x, y));
      if (node) node.light = true;
      for (const e of edges) {
        const near = project(e, x, y);
        if (near.d > 1.5) continue;
        if (near.s > 1 && near.s < e.long - 1) e.lights.push({ at: near.s, x, y });
      }
    }
    this.tiles.set(key, { edges, signals });
  }

  remove(key: string): void {
    const tile = this.tiles.get(key);
    if (!tile) return;
    const gone = new Set(tile.edges);
    this.tiles.delete(key);
    for (const e of tile.edges) {
      for (const k of e.ends) {
        const node = this.nodes.get(k);
        if (!node) continue;
        node.edges = node.edges.filter((n) => !gone.has(n.edge));
        if (!node.edges.length) this.nodes.delete(k);
      }
    }
    this.keep((c) => !gone.has(c.edge) && !c.path.some((t) => gone.has(t.edge)));
  }

  private keep(yes: (c: Car) => boolean): void {
    let n = 0;
    for (const c of this.cars) {
      if (yes(c)) this.cars[n++] = c;
      else for (const node of [this.nodes.get(c.edge.ends[0]), this.nodes.get(c.edge.ends[1])]) if (node?.busy === c) node.busy = null;
    }
    this.cars.length = n;
  }

  clear(): void {
    this.cars.length = 0;
    this.filled = false;
    for (const n of this.nodes.values()) n.busy = null;
  }

  /** `crowd` = 0 at four in the morning, 1 when everybody goes home; `time` = the clock of the lights. */
  step(dt: number, time: number, x: number, y: number, crowd: number, stop: Obstacle | null): void {
    const { near, far, most } = this.setting;
    this.now += dt;
    this.keep((c) => Math.hypot(c.x - x, c.y - y) < far * 1.08);
    this.fill(x, y, this.filled ? near : 18, far, Math.round(most * crowd), crowd);
    const { cars } = this;
    cars.forEach((c, i) => {
      this.plan(c);
      if (this.now < c.looked) return;
      c.looked = this.now + 0.4 + 0.01 * (i % 20);
      c.near = cars.filter((o) => o !== c && Math.abs(o.mx - c.mx) < 72 && Math.abs(o.my - c.my) < 72);
    });
    const pace = cars.map((c) => this.wish(c, time, stop));
    cars.forEach((c, i) => {
      c.braking = pace[i] < -0.6 || (c.v < 0.3 && c.mood > 0.4);
      c.v = Math.max(c.v + pace[i] * dt, 0);
      c.waited = c.v < 0.2 ? c.waited + dt : 0;
      c.s += c.v * dt;
      this.pass(c);
      this.pose(c, dt);
    });
  }

  /** Where somebody can get into a car: the nearest lane, the way that suits where they look (degrees). */
  lane(x: number, y: number, heading: number, far = 140): { x: number; y: number; heading: number } | null {
    const [hx, hy] = [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180)];
    let least = far;
    let best: { edge: Edge; s: number } | null = null;
    for (const { edges } of this.tiles.values()) {
      for (const edge of edges) {
        if (edge.bridge || edge.way > WAY.service || edge.long < 10) continue;
        const near = project(edge, x, y);
        // rather a street than a yard
        const d = near.d * (edge.way === WAY.service ? 1.8 : 1);
        if (d < least) [least, best] = [d, { edge, s: near.s }];
      }
    }
    if (!best) return null;
    const { edge, s } = best;
    const [, , dx, dy] = place(edge, 1, 0, s);
    const way = edge.oneway || dx * hx + dy * hy >= 0 ? 1 : -1;
    for (const off of [0, 6, -6, 12, -12, 18, -18]) {
      const at = Math.min(Math.max((way > 0 ? s : edge.long - s) + off, 4), edge.long - 4);
      const [px, py, wx, wy] = place(edge, way, edge.lanes - 1, at);
      if (this.cars.every((c) => Math.hypot((c.x + c.bx) / 2 - px, (c.y + c.by) / 2 - py) > 7)) return { x: px, y: py, heading: (Math.atan2(wx, wy) * 180) / Math.PI };
    }
    return null;
  }

  /** New cars where nobody looks: at the edge of what is there. */
  private fill(x: number, y: number, near: number, far: number, want: number, crowd: number): void {
    if (this.cars.length >= want) return void (this.filled = this.filled || this.cars.length > 0);
    const lots: { edge: Edge; weight: number }[] = [];
    let all = 0;
    for (const { edges } of this.tiles.values()) {
      for (const edge of edges) {
        const crowdHere = CROWD[edge.way] ?? 0;
        if (!crowdHere) continue;
        const m = edge.x.length >> 1;
        const d = Math.hypot(edge.x[m] - x, edge.y[m] - y);
        if (d > far + edge.long / 2) continue;
        const weight = crowdHere * edge.long * edge.lanes * (edge.oneway ? 1 : 2) ** 0.5;
        all += weight;
        lots.push({ edge, weight });
      }
    }
    if (!all) return;
    // a quiet quarter does not fill up with the cars of an avenue
    const target = Math.min(want, Math.ceil((all / 100) * (0.25 + 0.75 * crowd)));
    for (let tries = 0; this.cars.length < target && tries < (this.filled ? 6 : target * 6); tries++) {
      let dice = this.random() * all;
      const lot = lots.find((l) => (dice -= l.weight) < 0) ?? lots[lots.length - 1];
      const { edge } = lot;
      const way = edge.oneway || this.random() < 0.5 ? 1 : -1;
      const s = this.random() * edge.long;
      const lane = Math.floor(this.random() * edge.lanes);
      const [px, py, dx, dy] = place(edge, way, lane, s);
      const d = Math.hypot(px - x, py - y);
      if (d < near || d > far || this.cars.some((c) => Math.hypot(c.x - px, c.y - py) < 11)) continue;
      const kind = choose(this.random(), edge.way);
      const v = (SPEED[edge.way] ?? 8) * 0.8;
      this.cars.push({ no: this.serial++, kind, tone: this.random(), edge, way, lane, s, v, path: [], near: [], looked: 0, x: px + (dx * kind.base) / 2, y: py + (dy * kind.base) / 2, bx: px - (dx * kind.base) / 2, by: py - (dy * kind.base) / 2, dx, dy, mx: px, my: py, fx: px + (dx * kind.length) / 2, fy: py + (dy * kind.length) / 2, braking: false, mood: this.random(), waited: 0 });
    }
    this.filled = true;
  }

  /** Plans the way as far as somebody looks ahead. */
  private plan(c: Car): void {
    const { path } = c;
    let far = -c.s;
    for (let i = 0; i < 5; i++) {
      const last = i ? path[i - 1] : c;
      far += last.edge.long;
      if (path[i]) continue;
      if (far > 45) return;
      const turn = this.route(last.edge, last.way, last.lane);
      if (!turn) return;
      path.push(turn);
    }
  }

  /** Where to go at the end of an edge: mostly straight on, seldom into a yard. */
  private route(edge: Edge, way: 1 | -1, lane: number): Turn | null {
    const node = this.nodes.get(edge.ends[way > 0 ? 1 : 0]);
    if (!node) return null;
    const [px, py, ax, ay] = place(edge, way, lane, edge.long);
    const ways: (Turn & { weight: number })[] = [];
    const ahead = node.edges.some(({ edge: e, from }) => {
      const [, , bx, by] = place(e, from ? 1 : -1, 0, 0);
      return e !== edge && (from || !e.oneway) && e.way !== WAY.service && ax * bx + ay * by > 0.88;
    });
    let all = 0;
    for (const { edge: e, from } of node.edges) {
      const w = from ? 1 : -1;
      if (e === edge || (e.oneway && w < 0)) continue;
      const [, , bx, by] = place(e, w, 0, 0);
      const sin = ax * by - ay * bx;
      const bend = Math.atan2(sin, ax * bx + ay * by);
      if (Math.abs(bend) > 2.6) continue;
      let weight = (SPEED[e.way] ?? 2) ** 2 * (Math.abs(bend) < 0.5 ? 5 : bend < 0 ? 1.2 : 0.8) * (e.way === WAY.service ? 0.02 : 1);
      // to the right from the right lane, to the left from the left one; where nothing goes on ahead they share the lanes
      const right = edge.lanes - 1 - lane;
      if (Math.abs(bend) > 0.5 && (bend < 0 ? right : lane) > (ahead ? 0 : (edge.lanes - 1) / 2)) weight *= 0.004;
      const there = bend < -0.5 ? Math.max(e.lanes - 1 - right, 0) : Math.min(lane, e.lanes - 1);
      let [out, into] = [0, 0];
      if (Math.abs(sin) > 0.35) {
        const [qx, qy] = place(e, w, there, 0);
        const [dx, dy] = [qx - px, qy - py];
        const limit = (v: number, long: number) => Math.min(Math.max(v, -Math.min(16, long * 0.6)), Math.min(16, long * 0.6));
        out = limit((dx * by - dy * bx) / sin, edge.long);
        into = limit((dx * ay - dy * ax) / sin, e.long);
      }
      ways.push({ edge: e, way: w, bend, weight, lane: there, out, into });
      all += weight;
    }
    let dice = this.random() * all;
    for (const w of ways) if ((dice -= w.weight) < 0) return w;
    return ways[0] ?? null;
  }

  /** How hard to push: metres a second squared, by the distance to whatever is ahead (Treiber's driver model). */
  private wish(c: Car, time: number, stop: Obstacle | null): number {
    const { edge, kind, path } = c;
    const next = path[0];
    const top = (SPEED[edge.way] ?? 8) * (0.85 + 0.3 * c.mood) * (edge.half < 2.4 ? 0.7 : 1);
    const left = edge.long + (next?.out ?? 0) - c.s;
    let want = top;
    const brake = 2.4;
    // slowly round a corner, and to the end of a road that ends
    let far = left;
    for (const t of path) {
      const corner = Math.abs(t.bend) > 0.35 ? Math.max(3.6, 9 - 4.2 * Math.abs(t.bend)) : (SPEED[t.edge.way] ?? 8) * 1.1;
      if (far < 60) want = Math.min(want, Math.sqrt(corner * corner + 2 * brake * Math.max(far - 2, 0)));
      far += t.edge.long - t.into;
    }
    if (!next && left < 60) want = Math.min(want, Math.sqrt(2.25 + 2 * brake * Math.max(left - 2, 0)));
    const free = 1 - (c.v / Math.max(want, 0.5)) ** 4;
    let push = 1.7 * Math.max(free, -2);
    const behind = (gap: number, v: number) => {
      const need = 2.1 + Math.max(c.v * (1.1 + 0.5 * (1 - c.mood)) + (c.v * (c.v - v)) / (2 * Math.sqrt(1.7 * brake)), 0);
      push = Math.min(push, 1.7 * (Math.min(free, 1) - (need / Math.max(gap, 0.4)) ** 2));
    };
    // the first place beyond the crossing where a car can stand without being in the way
    const exit = path.findIndex((t) => t.edge.long > 24);
    let full = false;
    for (const o of c.near) {
      let gap = NaN;
      if (o.edge === edge && o.way === c.way && o.lane === c.lane) {
        if (o.s < c.s || (o.s === c.s && o.no < c.no)) continue;
        gap = o.s - c.s;
      } else {
        let run = left;
        for (let i = 0; i < path.length; i++) {
          const t = path[i];
          if (o.edge === t.edge && o.way === t.way && o.lane === t.lane) {
            gap = run + o.s - t.into;
            if (o.v < 1.2 && (i < exit || (i === exit && o.s - o.kind.length / 2 < kind.length + 2.5))) full = true;
            break;
          }
          run += t.edge.long - t.into + (path[i + 1]?.out ?? 0);
        }
      }
      if (gap === gap) {
        gap -= (o.kind.length + kind.length) / 2;
        if (gap < 70) behind(Math.max(gap, 0.1), o.v);
        continue;
      }
      const near = meet(c, o);
      if (near !== near) continue;
      // both in the way of each other: whoever is nearer goes first, and nobody waits for ever
      const other = meet(o, c);
      if (other > near || (other === near && c.no < o.no) || (c.waited > 7 && o.v < 0.3 && c.no < o.no)) continue;
      behind(Math.max(near - 0.4, 0.1), Math.max(o.v * (c.dx * o.dx + c.dy * o.dy), 0));
    }
    // ---- lights, crossings, somebody on the road
    for (const l of edge.lights) {
      const at = c.way > 0 ? l.at : edge.long - l.at;
      const gap = at - c.s - kind.length / 2 - 1;
      if (gap > -1.5 && gap < 55 && ((full && gap > -0.5) || !this.may(c, l.x, l.y, at, time, gap))) behind(Math.max(gap, 0.1), 0);
    }
    const node = this.nodes.get(edge.ends[c.way > 0 ? 1 : 0]);
    if (node && node.edges.length > 2) {
      const wide = node.edges.reduce((w, n) => (n.edge === edge || path.some((t) => t.edge === n.edge) ? w : Math.max(w, n.edge.half)), 3);
      const gap = edge.long - c.s - wide - 3 - kind.length / 2;
      if (gap > -2.5 && gap < 55) {
        if (node.light) {
          if ((full && gap > -0.5) || !this.may(c, node.x, node.y, edge.long, time, gap)) behind(Math.max(gap, 0.1), 0);
        } else if (!edge.lights.length && gap < 14) {
          // one after the other; nobody waits for ever
          const mine = node.edges.reduce((w, n) => Math.min(w, n.edge.way), 9);
          if ((full && gap > -0.5) || (node.busy && node.busy !== c && this.now - node.since < 6) || (edge.way > mine && c.waited < 5 && this.coming(node, c))) behind(Math.max(gap, 0.1), 0);
        }
      }
    }
    if (stop) {
      const [dx, dy] = [c.x - c.bx, c.y - c.by];
      const d = Math.hypot(dx, dy) || 1;
      const [rx, ry] = [stop.x - c.x, stop.y - c.y];
      const ahead = (rx * dx + ry * dy) / d;
      const beside = Math.abs(rx * dy - ry * dx) / d;
      if (ahead > -1 && ahead < 34 && beside < kind.wide / 2 + stop.half + 0.45) behind(Math.max(ahead - 1.35 - stop.long, 0.1), Math.max((stop.vx * dx + stop.vy * dy) / d, 0));
    }
    return Math.max(push, -7);
  }

  /** Whether the light lets this car go; one that could not stop any more drives on. */
  private may(c: Car, x: number, y: number, at: number, time: number, gap: number): boolean {
    const [, , dx, dy] = place(c.edge, c.way, 0, Math.max(at - 2, 0));
    return green(lightAt(x, y, Math.atan2(dx, dy)), time) || gap < (c.v * c.v) / 9 - 1;
  }

  /** Somebody on the greater road is about to cross. */
  private coming(node: Node, c: Car): boolean {
    for (const o of this.cars) {
      if (o === c || o.edge.way >= c.edge.way || o.v < 1) continue;
      if (this.nodes.get(o.edge.ends[o.way > 0 ? 1 : 0]) === node && o.edge.long - o.s < 5 + o.v * 2.2) return true;
    }
    return false;
  }

  /** Over a crossing and onto the next edge. */
  private pass(c: Car): void {
    const { edge } = c;
    const ahead = this.nodes.get(edge.ends[c.way > 0 ? 1 : 0]);
    const back = this.nodes.get(edge.ends[c.way > 0 ? 0 : 1]);
    if (ahead && ahead.edges.length > 2 && !ahead.busy && edge.long - c.s < 7) [ahead.busy, ahead.since] = [c, this.now];
    if (back?.busy === c && c.s > 7) back.busy = null;
    if (c.s < edge.long + (c.path[0]?.out ?? 0)) return;
    const next = c.path.shift();
    if (!next) {
      // the end of what is known, or of a dead end: turn round
      if (edge.oneway) c.s = edge.long + 1e6;
      else {
        c.way = c.way > 0 ? -1 : 1;
        c.s = 0;
        c.v = 0;
      }
      return;
    }
    if (back?.busy === c) back.busy = null;
    const over = c.s - edge.long - next.out + next.into;
    c.edge = next.edge;
    c.way = next.way;
    c.s = Math.min(over, next.edge.long);
    c.lane = next.lane;
    if (ahead?.busy === c) ahead.since = this.now - 3;
  }

  private pose(c: Car, dt: number): void {
    if (c.s > c.edge.long + 1e5) return void ([c.x, c.y] = [1e9, 1e9]);
    const [tx, ty] = place(c.edge, c.way, c.lane, c.s + c.kind.base / 2);
    const soft = 1 - Math.exp(-dt * (1.6 + c.v * 0.42));
    c.x += (tx - c.x) * soft;
    c.y += (ty - c.y) * soft;
    const [dx, dy] = [c.x - c.bx, c.y - c.by];
    const d = Math.hypot(dx, dy) || 1;
    [c.dx, c.dy] = [dx / d, dy / d];
    c.bx = c.x - c.dx * c.kind.base;
    c.by = c.y - c.dy * c.kind.base;
    [c.mx, c.my] = [(c.x + c.bx) / 2, (c.y + c.by) / 2];
    [c.fx, c.fy] = [c.mx + (c.dx * c.kind.length) / 2, c.my + (c.dy * c.kind.length) / 2];
  }
}

/**
 * Metres that are left until one car runs into another that is not simply ahead on the same lane:
 * it stands across the way, squeezes in from the side, or drives towards the same point. NaN =
 * nothing to fear.
 */
function meet(c: Car, o: Car): number {
  const [rx, ry] = [o.mx - c.mx, o.my - c.my];
  const far = 9 + c.v * 2.4;
  if (rx * rx + ry * ry > far * far) return NaN;
  const same = c.dx * o.dx + c.dy * o.dy;
  // the ones that come towards it have their own side of the road
  if (same < -0.6) return NaN;
  const along = rx * c.dx + ry * c.dy;
  const side = Math.sqrt(Math.max(1 - same * same, 0));
  const off = Math.abs(rx * c.dy - ry * c.dx);
  if (along > 0 && off < (o.kind.length * side + (o.kind.wide * Math.abs(same) + c.kind.wide)) / 2 + 0.2) return along - (c.kind.length + o.kind.length * Math.abs(same) + o.kind.wide * side) / 2;
  const cross = c.dx * o.dy - c.dy * o.dx;
  if (side < 0.45 || o.v < 1 || c.v < 0.5) return NaN;
  const [px, py] = [o.fx - c.fx, o.fy - c.fy];
  const [mine, theirs] = [(px * o.dy - py * o.dx) / cross, (px * c.dy - py * c.dx) / cross];
  if (mine < 0 || mine > far || theirs < -o.kind.length || theirs > 7 + o.v * 2.4) return NaN;
  const [when, then] = [mine / c.v, theirs / o.v];
  if (Math.abs(when - then) > 1.6 || c.edge.way < o.edge.way || (c.edge.way === o.edge.way && when < then)) return NaN;
  return mine - o.kind.wide / 2 - 0.6;
}

/**
 * Who drives on a road of this kind. Buses and lorries stay out of the small streets, couriers and scooters ride on the
 * pavement (life.ts), and a trolleybus needs wires that nobody has hung here.
 */
export function choose(dice: number, way: number): Vehicle {
  const share = (v: Vehicle) => (v.name === 'trolleybus' || v.wide < 0.7 || (v.length > 7 && way > WAY.tertiary) ? 0 : v.share);
  let left = dice * VEHICLES.reduce((sum, v) => sum + share(v), 0);
  return VEHICLES.find((v) => (left -= share(v)) < 0) ?? VEHICLES[0];
}

function edgeOf(no: number, way: number, half: number, flags: number, lanes: number, parked: number, points: number[]): Edge {
  const [x, y, run] = [[] as number[], [] as number[], [0]];
  for (let i = 0; i < points.length; i += 2) {
    x.push(points[i]);
    y.push(points[i + 1]);
    if (i) run.push(run[run.length - 1] + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]));
  }
  const oneway = (flags & (ONEWAY | ROUND)) !== 0;
  const all = Math.max(lanes || (way <= WAY.primary ? 4 : 2), oneway ? 1 : 2);
  const mine = oneway ? all : Math.max(Math.floor(all / 2), 1);
  const [left, right] = [parked & 1 ? PARKED : 0, parked & 2 ? PARKED : 0];
  const wide = Math.min((2 * half - left - right) / (oneway ? mine : 2 * mine), 4);
  const n = x.length - 1;
  return { no, way, half, oneway, bridge: (flags & BRIDGE) !== 0, lanes: mine, wide, first: oneway ? -(mine * wide) / 2 : 0, aside: (left - right) / 2, x, y, run, long: run[n], ends: [keyOf(x[0], y[0]), keyOf(x[n], y[n])], lights: [] };
}

/** A point of a lane, `s` metres after the start of the way, and the way it runs there. */
export function place(e: Edge, way: 1 | -1, lane: number, s: number): [number, number, number, number] {
  const at = way > 0 ? s : e.long - s;
  let i = 1;
  while (i < e.run.length - 1 && e.run[i] < at) i++;
  const len = e.run[i] - e.run[i - 1] || 1;
  const t = (at - e.run[i - 1]) / len;
  const [dx, dy] = [((e.x[i] - e.x[i - 1]) / len) * way, ((e.y[i] - e.y[i - 1]) / len) * way];
  const off = e.first + (lane + 0.5) * e.wide + e.aside * way;
  return [e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t + dy * off, e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t - dx * off, dx, dy];
}

function project(e: Edge, x: number, y: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < e.x.length; i++) {
    const [dx, dy] = [e.x[i] - e.x[i - 1], e.y[i] - e.y[i - 1]];
    const long = dx * dx + dy * dy || 1;
    const t = Math.min(Math.max(((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / long, 0), 1);
    const d = Math.hypot(x - e.x[i - 1] - dx * t, y - e.y[i - 1] - dy * t);
    if (d < best.d) best = { s: e.run[i - 1] + t * Math.sqrt(long), d };
  }
  return best;
}
