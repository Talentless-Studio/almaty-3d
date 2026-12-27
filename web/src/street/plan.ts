/**
 * The plan of a neighbourhood: a street tile and the houses of the same square kilometres,
 * unpacked into metres, with a quick answer to "what lies near this block".
 */
import { decode } from '../../../shared/container.ts';
import { FIELD, SPOT, WAY } from '../../../shared/street.ts';
import { type GroundData, groundAt } from '../city/ground.ts';
import { standing } from '../city/tiles.ts';

/** Side of a block, metres: what is built and thrown away in one piece. */
export const BLOCK = 125;
/** the pavilion of the metro, metres wide and long; its doors are in a narrow side */
export const HALL = [5.4, 9] as const;
/** what a parked car takes from the road, metres, with a little air */
export const PARKED = 2.12;
/** Things may reach this far into the next block. */
const REACH = 30;

export interface Road {
  no: number;
  way: number;
  /** half the width, metres */
  half: number;
  flags: number;
  surface: number;
  sides: number;
  lanes: number;
  /** index into `streets` + 1 */
  street: number;
  x: Float32Array;
  y: Float32Array;
  /** 0 = runs between blocks of flats, 1 = between private houses */
  homes: number;
  /** nobody lives along it: neither kerb nor pavement, gravel on both sides */
  country: boolean;
  /** up in the mountains, where no aryks run */
  high: boolean;
  /** roads that are the same street going on: no crossing where they meet */
  next: number[];
}

export interface Area {
  field: number;
  rings: Float32Array[];
  box: Box;
  /** the same for all blocks it touches */
  random: number;
}

export interface Thing {
  spot: number;
  x: number;
  y: number;
  /** radians clockwise from north, NaN = nobody has said */
  turn: number;
  /** index into `names` + 1 */
  name: number;
}

export interface Home {
  /** a landmark with a model of its own stands here */
  mark: boolean;
  slot: number;
  id: number;
  kind: number;
  /** 0..1, belongs to the house for good */
  random: number;
  base: number;
  /** on a slope the first floor begins so much higher, metres */
  rise: number;
  /** from there to the top */
  height: number;
  /** corners x, y; the outer ring runs counter-clockwise */
  rings: Float32Array[];
  box: Box;
  area: number;
  /** another part of it goes on above or below */
  part: boolean;
  /** RGB565 and material as written in OpenStreetMap, 0 = not said */
  wall: number;
  roof: number;
  shape: number;
}

type Box = [number, number, number, number];

export interface Names {
  ru: string;
  kk: string;
  en: string;
  trade: number;
}

export interface Plan {
  x: number;
  y: number;
  roads: Road[];
  areas: Area[];
  things: Thing[];
  streets: Names[];
  names: Names[];
  /** names of whole buildings, by slot */
  signs: Map<number, number>;
  homes: Home[];
  near: Index;
}

/** What touches a block of this tile, by its number: segments of roads (road, corner), areas, things, houses. */
interface Index {
  roads: [number, number][][];
  areas: number[][];
  things: number[][];
  homes: number[][];
}

/** metres; where nobody has measured, by the number in WAYS */
const WIDTH: Record<number, number> = {
  [WAY.motorway]: 14, [WAY.trunk]: 13, [WAY.primary]: 13, [WAY.secondary]: 11, [WAY.tertiary]: 9, [WAY.street]: 6.5, [WAY.service]: 4, [WAY.aisle]: 5.5, [WAY.track]: 2.8,
  [WAY.pedestrian]: 6, [WAY.footway]: 2, [WAY.sidewalk]: 2.4, [WAY.crossing]: 3.2, [WAY.path]: 1.1, [WAY.steps]: 2.2, [WAY.cycleway]: 2.4,
  [WAY.rail]: 3, [WAY.river]: 9, [WAY.stream]: 2.5, [WAY.canal]: 5, [WAY.ditch]: 0.6, [WAY.piste]: 30,
};

const names = (list: string[]): Names[] =>
  list.map((text) => {
    const [ru, kk, en, trade] = text.split('|');
    return { ru, kk: kk || ru, en: en || ru, trade: Number(trade ?? 0) };
  });

const boxOf = (ring: Float32Array): Box => {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    box[0] = Math.min(box[0], ring[i]);
    box[1] = Math.min(box[1], ring[i + 1]);
    box[2] = Math.max(box[2], ring[i]);
    box[3] = Math.max(box[3], ring[i + 1]);
  }
  return box;
};

const areaOf = (ring: Float32Array): number => {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += (ring[j] - ring[0]) * (ring[i + 1] - ring[1]) - (ring[i] - ring[0]) * (ring[j + 1] - ring[1]);
  return sum / 2;
};

export function readHomes(bytes: Uint8Array, ground: GroundData, hidden: Set<number>): Home[] {
  const { header, raw } = decode(bytes);
  const [ox, oy] = header.origin as [number, number];
  const [id, info, rings, corners, x, y, height, raise, wall, roof, shape] = ['id', 'info', 'rings', 'corners', 'x', 'y', 'height', 'raise', 'wall', 'roof', 'shape'].map(raw);
  const { base, rise } = standing({ rings, corners, x, y, raise }, ox, oy, ground);
  const homes: Home[] = [];
  for (let b = 0, ring = 0, c = 0; b < id.length; b++) {
    const own: Float32Array[] = [];
    for (let r = 0; r < rings[b]; r++, ring++) {
      const points = new Float32Array(corners[ring] * 2);
      for (let i = 0; i < corners[ring]; i++, c++) {
        points[2 * i] = ox + x[c] / 10;
        points[2 * i + 1] = oy + y[c] / 10;
      }
      own.push(points);
    }
    homes.push({ mark: hidden.has(id[b]), slot: b, id: id[b], kind: info[b] >> 4, random: Math.floor(((Math.abs(id[b]) * 0.6180339887498949) % 1) * 256) / 255, base: base[b], rise: rise[b], height: height[b] / 10, rings: own, box: boxOf(own[0]), area: Math.abs(areaOf(own[0])), part: (info[b] & 8) !== 0 || raise[b] > 0, wall: wall[b], roof: roof[b], shape: shape[b] });
  }
  return homes;
}

export function readPlan(bytes: Uint8Array | null, homes: Home[], tx: number, ty: number, size: number, ground: GroundData): Plan {
  const plan: Plan = { x: tx * size, y: ty * size, roads: [], areas: [], things: [], streets: [], names: [], signs: new Map(), homes, near: { roads: [], areas: [], things: [], homes: [] } };
  if (bytes) {
    const { header, raw } = decode(bytes);
    const [ox, oy] = header.origin as [number, number];
    plan.streets = names(header.streets as string[]);
    plan.names = names(header.names as string[]);
    const [way, width, flags, surface, sides, lanes, street, points, x, y] = ['way', 'width', 'flags', 'surface', 'sides', 'lanes', 'street', 'points', 'x', 'y'].map(raw);
    for (let l = 0, at = 0; l < way.length; at += points[l], l++) {
      const w = way[l];
      const wide = width[l] && w < WAY.fence ? width[l] / 4 : lanes[l] && w < WAY.service ? Math.min(Math.max(lanes[l] * 3.4 + 1, 5), 24) : (WIDTH[w] ?? 0);
      plan.roads.push({ no: l, way: w, half: w >= WAY.fence && w !== WAY.piste ? width[l] / 4 : wide / 2, flags: flags[l], surface: surface[l], sides: sides[l], lanes: lanes[l], street: street[l], x: Float32Array.from({ length: points[l] }, (_, i) => ox + x[at + i] / 10), y: Float32Array.from({ length: points[l] }, (_, i) => oy + y[at + i] / 10), homes: 0, country: false, high: false, next: [] });
    }
    join(plan.roads);
    const [field, rings, corners, fx, fy] = ['field', 'rings', 'corners', 'fx', 'fy'].map(raw);
    for (let f = 0, ring = 0, at = 0; f < field.length; f++) {
      const own: Float32Array[] = [];
      for (let r = 0; r < rings[f]; r++, ring++) {
        const p = new Float32Array(corners[ring] * 2);
        for (let i = 0; i < corners[ring]; i++, at++) {
          p[2 * i] = ox + fx[at] / 10;
          p[2 * i + 1] = oy + fy[at] / 10;
        }
        own.push(p);
      }
      plan.areas.push({ field: field[f], rings: own, box: boxOf(own[0]), random: (Math.abs(Math.sin(own[0][0] * 12.9898 + own[0][1] * 78.233)) * 43758.5453) % 1 });
    }
    const [spot, turn, name, sx, sy] = ['spot', 'turn', 'name', 'sx', 'sy'].map(raw);
    for (let i = 0; i < spot.length; i++) plan.things.push({ spot: spot[i], x: ox + sx[i] / 10, y: oy + sy[i] / 10, turn: turn[i] ? ((turn[i] - 1) / 254) * 2 * Math.PI : NaN, name: name[i] });
    const [slot, sign] = ['signSlot', 'signName'].map(raw);
    slot.forEach((s, i) => plan.signs.set(s, sign[i]));
  }

  // ---- what is near which block
  const across = Math.round(size / BLOCK);
  const lists = <T>() => Array.from({ length: across * across }, () => [] as T[]);
  plan.near = { roads: lists(), areas: lists(), things: lists(), homes: lists() };
  const touch = ([x0, y0, x1, y1]: Box, reach: number, put: (k: number) => void) => {
    const [i0, i1] = [Math.max(Math.floor((x0 - reach - plan.x) / BLOCK), 0), Math.min(Math.floor((x1 + reach - plan.x) / BLOCK), across - 1)];
    const [j0, j1] = [Math.max(Math.floor((y0 - reach - plan.y) / BLOCK), 0), Math.min(Math.floor((y1 + reach - plan.y) / BLOCK), across - 1)];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) put(j * across + i);
  };
  for (const r of plan.roads) for (let i = 1; i < r.x.length; i++) touch([Math.min(r.x[i - 1], r.x[i]), Math.min(r.y[i - 1], r.y[i]), Math.max(r.x[i - 1], r.x[i]), Math.max(r.y[i - 1], r.y[i])], REACH, (k) => plan.near.roads[k].push([r.no, i]));
  plan.areas.forEach((a, no) => touch(a.box, REACH / 2, (k) => plan.near.areas[k].push(no)));
  plan.things.forEach((t, no) => touch([t.x, t.y, t.x, t.y], REACH, (k) => plan.near.things[k].push(no)));
  homes.forEach((h, no) => touch(h.box, REACH / 2, (k) => plan.near.homes[k].push(no)));

  // ---- who lives along a road
  const built = new Float32Array(across * across);
  for (const h of homes) {
    const [i, j] = [Math.floor(((h.box[0] + h.box[2]) / 2 - plan.x) / BLOCK), Math.floor(((h.box[1] + h.box[3]) / 2 - plan.y) / BLOCK)];
    if (i >= 0 && j >= 0 && i < across && j < across) built[j * across + i] += h.area;
  }
  /** Which part of the ground lies under houses, in five by five blocks. */
  const town = (i: number, j: number): number => {
    let [sum, n] = [0, 0];
    for (let v = Math.max(j - 2, 0); v <= Math.min(j + 2, across - 1); v++) for (let u = Math.max(i - 2, 0); u <= Math.min(i + 2, across - 1); u++) [sum, n] = [sum + built[v * across + u], n + 1];
    return sum / n / BLOCK ** 2;
  };
  for (const r of plan.roads) {
    if (r.way > WAY.track) continue;
    let [small, all, dense, long, count] = [0, 0, 0, 0, 0];
    const seen = new Set<number>();
    for (let i = 1; i < r.x.length; i++) {
      const steps = Math.ceil(Math.hypot(r.x[i] - r.x[i - 1], r.y[i] - r.y[i - 1]) / 40);
      for (let s = 0; s < steps; s++) {
        const [px, py] = [r.x[i - 1] + ((r.x[i] - r.x[i - 1]) * (s + 0.5)) / steps, r.y[i - 1] + ((r.y[i] - r.y[i - 1]) * (s + 0.5)) / steps];
        const [bi, bj] = [Math.floor((px - plan.x) / BLOCK), Math.floor((py - plan.y) / BLOCK)];
        if (bi < 0 || bj < 0 || bi >= across || bj >= across) continue;
        dense += town(bi, bj);
        count++;
        long += Math.hypot(r.x[i] - r.x[i - 1], r.y[i] - r.y[i - 1]) / steps;
        for (const no of plan.near.homes[bj * across + bi]) {
          const h = homes[no];
          if (seen.has(no) || h.box[0] > px + 45 || h.box[2] < px - 45 || h.box[1] > py + 45 || h.box[3] < py - 45) continue;
          seen.add(no);
          all += h.area;
          if (h.height < 9.5 && h.area < 330 && h.kind !== 2 && h.kind !== 3) small += h.area;
        }
      }
    }
    r.homes = all > 120 ? small / all : r.way === WAY.track ? 1 : 0.5;
    const middle = r.x.length >> 1;
    r.high = groundAt(ground, r.x[middle], r.y[middle]) > 1250;
    // square metres of houses on a metre of the way
    r.country = count > 0 && all / long < (r.high ? 5 : 1.2) && dense / count < (r.high ? 0.03 : 0.02);
  }
  return plan;
}

/** Finds the pairs of roads that go on into each other without a turn. */
function join(roads: Road[]): void {
  const ends = new Map<string, { r: Road; dx: number; dy: number }[]>();
  for (const r of roads) {
    if (r.way > WAY.aisle) continue;
    const n = r.x.length;
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) {
      const d = Math.hypot(r.x[j] - r.x[i], r.y[j] - r.y[i]) || 1;
      const key = `${Math.round(r.x[i] * 10)},${Math.round(r.y[i] * 10)}`;
      const list = ends.get(key) ?? [];
      if (!list.length) ends.set(key, list);
      list.push({ r, dx: (r.x[j] - r.x[i]) / d, dy: (r.y[j] - r.y[i]) / d });
    }
  }
  for (const list of ends.values()) {
    for (const a of list) for (const b of list) if (a !== b && a.r !== b.r && a.dx * b.dx + a.dy * b.dy < -0.8 && !a.r.next.includes(b.r.no)) a.r.next.push(b.r.no);
  }
}

export const isGreen = (field: number) => field === FIELD.park || field === FIELD.lawn || field === FIELD.wood || field === FIELD.scrub || field === FIELD.cemetery || field === FIELD.flowers;
export const isDoor = (spot: number) => spot === SPOT.stair || spot === SPOT.door || spot === SPOT.entry || spot === SPOT.shopdoor;
