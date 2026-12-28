/**
 * Things that should not be there: the ghost of a tram, a flying saucer, the beast of lake
 * Sayran. Models for things.ts, and where their parts are at any second.
 */
import { block, disc, face, lid, type Made, mold, tube } from './models-parts.ts';
import type { Mold, Point, Solid, Stuff, Tone } from './mold.ts';
import type { Kind, Model } from './things.ts';
import { type Corner, Shell, type Skin } from './vehicle-shell.ts';
import { GHOST, GLARE } from './wonder-glsl.ts';

/** Rows for Things.show, THING numbers each, by the name of the kind. */
export type Rows = Record<string, number[]>;
/** x and y in metres of the map, z over the sea, turned clockwise from north, radians. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  turn: number;
}

const [WHITE, BLACK]: Tone[] = [[1, 1, 1], [0, 0, 0]];
const made = (stuff: Stuff, part: number, tone = WHITE): Made => [stuff, tone, part / 255];
const skin = (stuff: Stuff, part: number, tone = WHITE): Skin => ({ stuff, tone, own: part / 255 });
const unit = ([x, y, z]: Point): Point => {
  const d = Math.hypot(x, y, z) || 1;
  return [x / d, y / d, z / d];
};
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

function join(...all: Solid[]): Solid {
  const sum = (count: (s: Solid) => number) => all.reduce((n, s) => n + count(s), 0);
  const to: Solid = { place: new Float32Array(sum((s) => s.place.length)), face: new Int8Array(sum((s) => s.face.length)), run: new Float32Array(sum((s) => s.run.length)), tone: new Uint8Array(sum((s) => s.tone.length)), index: new Uint32Array(sum((s) => s.index.length)) };
  let [n, k] = [0, 0];
  for (const s of all) {
    to.place.set(s.place, 3 * n);
    to.face.set(s.face, 4 * n);
    to.run.set(s.run, 2 * n);
    to.tone.set(s.tone, 4 * n);
    to.index.set(s.index.map((i) => i + n), k);
    n += s.place.length / 3;
    k += s.index.length;
  }
  return to;
}

/** Made when somebody sees it for the first time. */
function model(near: () => Solid, far: (() => Solid) | null, close: number, reach: number): Model {
  let [a, b]: (Solid | undefined)[] = [];
  return { close, reach, shade: false, get near() { return (a ??= near()); }, get far() { return far ? (b ??= far()) : undefined; } };
}

// ------------------------------------------------------------ light

/** A square that always looks at whoever looks at it. */
function sprite(m: Mold, [x, y, z]: Point, wide: number, tall: number, part: number, tone = WHITE): void {
  const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => m.vertex(x, y, z, wide / 4, tall / 4, 0, u, v, 'glare', tone, part / 255));
  m.triangle(k[0], k[1], k[2]);
  m.triangle(k[0], k[2], k[3]);
}

/** A cone of light from a to b without its ends. */
function cone(m: Mold, a: Point, b: Point, r0: number, r1: number, sides: number, rings: number[], part: number, tone: Tone): void {
  const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const right = unit(cross(way, Math.abs(way[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const up = cross(right, way);
  let before: number[] = [];
  rings.forEach((t, j) => {
    const r = mix(r0, r1, t);
    const ring = Array.from({ length: sides + 1 }, (_, k) => {
      const [c, s] = [Math.cos((k / sides) * 2 * Math.PI), Math.sin((k / sides) * 2 * Math.PI)];
      const n = [0, 1, 2].map((i) => right[i] * c + up[i] * s) as Point;
      return m.vertex(mix(a[0], b[0], t) + n[0] * r, mix(a[1], b[1], t) + n[1] * r, mix(a[2], b[2], t) + n[2] * r, ...n, k / sides, t, 'glare', tone, part / 255);
    });
    for (let k = 0; j && k < sides; k++) {
      m.triangle(before[k], before[k + 1], ring[k + 1]);
      m.triangle(before[k], ring[k + 1], ring[k]);
    }
    before = ring;
  });
}

// ------------------------------------------------------------ the tram

/** Metres from its middle: end of the straight sides, half of its width, height of the sills, of the windowsills and of the gutters. */
const TRAM = { straight: 6, half: 1.3, sill: 0.32, belt: 1.64, gutter: 2.8 } as const;
/** How far ahead the front is at a height, and half of its width; the rear is less raked. */
const nose = (z: number, end: number) => (z < TRAM.belt ? 7.56 - (0.1 * (z - 0.55)) / 1.09 : 7.46 - ((end > 0 ? 0.28 : 0.15) * (z - TRAM.belt)) / 1.12);
const width = (z: number) => (z < TRAM.belt ? 1.02 : 1.02 - (0.07 * (z - TRAM.belt)) / 1.12);
/** Where the pantograph touches the wire. */
const TOUCH: Point = [0, 2.8, 5.66];
/** The round lamps: metres to each side, height. */
const [LAMP_X, LAMP_Z] = [0.72, 0.99];
const PLAIN = made('ghost', GHOST.plain);

/** Its skin. Windows, doors and ribs are drawn by the shader. `tone` says whether it is meant from outside or from inside. */
function tramSkin(tone: Tone): Solid {
  const s = new Shell();
  const { straight, half, sill, belt, gutter } = TRAM;
  const ghost = (part: number) => skin('ghost', part, tone);
  for (const [part, x] of [[GHOST.right, 1], [GHOST.left, -1]] as const) {
    for (const [low, high, a, b] of [[sill, belt, half, half], [belt, gutter, half, 1.245]] as const) {
      const at = (y: number, top: boolean): Corner => [x * (top ? b : a), y * x, top ? high : low, y * x, top ? high : low];
      s.face(ghost(part), at(-straight, false), at(straight, false), at(straight, true), at(-straight, true));
    }
  }
  const crown = [[0, 3.09], [0.5, 3.075], [0.95, 3.02], [1.19, 2.92], [1.245, gutter]] as const;
  for (const end of [1, -1]) {
    const put = (part: number, ...c: Corner[]) => s.face(ghost(part), ...(end > 0 ? c : c.reverse()));
    for (const [low, high] of [[0.55, belt], [belt, 2.76]] as const) {
      const front = (x: number, z: number): Corner => [x * width(z), nose(z, end) * end, z, x * width(z), z];
      put(end > 0 ? GHOST.front : GHOST.rear, front(1, low), front(-1, low), front(-1, high), front(1, high));
      for (const x of [1, -1]) {
        // the corner itself, then the side of the cab, which runs inwards to the front
        const edge = (z: number, k: number): Corner => [x * (width(z) + 0.07 * k), (nose(z, end) - 0.1 * k) * end, z, 0, z];
        const back = (z: number): Corner => [x * mix(half, 1.245, Math.max((z - belt) / (gutter - belt), 0)), straight * end, z, 1.5, z];
        const side = (z: number): Corner => [...(edge(z, 1).slice(0, 3) as Point), 0.02, z];
        const foot = low === belt ? belt : sill;
        const corner = [edge(low, 1), edge(low, 0), edge(high, 0), edge(high, 1)];
        const cab = [back(foot), side(foot), side(high), back(high)];
        put(GHOST.plain, ...(x > 0 ? corner : corner.reverse()));
        put(GHOST.cab, ...(x > 0 ? cab : cab.reverse()));
      }
    }
    // what is left open under the roof
    const arch = (x: number) => crown.map(([w, z]): Corner => [x * w * 0.82, 7.18 * end, z, 0, z]);
    put(GHOST.plain, [0.95, 7.18 * end, 2.76, 0, 2.76], [-0.95, 7.18 * end, 2.76, 0, 2.76], ...arch(-1).slice(1).reverse(), ...arch(1));
  }
  const from = s.size;
  s.sheet(ghost(GHOST.roof), [[7.18, 0.82], [straight, 1], [-straight, 1], [-7.18, 0.82]].map(([y, k]) => crown.map(([x, z]): Corner => [x * k, y, z, x * k, y])));
  s.mirror(from);
  return s.done();
}

function pantograph(m: Mold, fine: boolean): void {
  const y = TOUCH[1];
  const sides = fine ? 5 : 3;
  const bar = (r: number, ...points: Point[]) => tube(m, points, r, sides, PLAIN);
  for (const e of [1, -1]) {
    const [foot, knee, head] = [y + 0.5 * e, y + 1.02 * e, y + 0.13 * e];
    bar(0.035, [0, foot, 3.2], [0, knee, 4.42]);
    bar(0.022, [-0.62, knee, 4.42], [0.62, knee, 4.42]);
    for (const x of [-1, 1]) bar(0.018, [x * 0.58, knee, 4.42], [x * 0.38, head, 5.56]);
    // a bow with horns, so that it never gets caught in the wire
    bar(0.02, [-0.95, head, 5.36], [-0.78, head, 5.54], [-0.55, head, 5.63], [0.55, head, 5.63], [0.78, head, 5.54], [0.95, head, 5.36]);
    if (!fine) continue;
    for (const x of [-1, 1]) bar(0.012, [x * 0.58, knee, 4.42], [-x * 0.38, head, 5.56]);
    bar(0.03, [-0.52, foot, 3.2], [0.52, foot, 3.2]);
    for (const x of [-0.5, 0.5]) block(m, x, foot, 3.02, 0.09, 0.09, 0.2, PLAIN, 'fblrt');
  }
  for (const x of fine ? [-0.5, 0.5] : []) bar(0.025, [x, y - 0.6, 3.22], [x, y + 0.6, 3.22]);
}

function tramWheels(m: Mold, sides: number): void {
  for (const y of [3.75, -3.75]) {
    for (const x of [1, -1]) {
      for (const d of [0.97, -0.97]) disc(m, [x * 0.82, y + d, 0.35], [x, 0, 0], 0.36, sides, made('ghost', GHOST.wheel));
      block(m, x * 0.98, y, 0.36, 0.1, 2.7, 0.17, PLAIN, x > 0 ? 'rtd' : 'ltd');
      if (sides > 6) for (const d of [0.97, -0.97]) block(m, x * 1.02, y + d, 0.27, 0.12, 0.26, 0.2, PLAIN);
    }
  }
}

function tramLamps(m: Mold, sides: number): void {
  const y = nose(LAMP_Z, 1);
  for (const x of [LAMP_X, -LAMP_X]) {
    disc(m, [x, y + 0.055, LAMP_Z], [0, 1, 0], 0.115, sides, made('ghost', GHOST.lamp));
    if (sides < 9) continue;
    const ring = Array.from({ length: 17 }, (_, k): Point => [x + 0.128 * Math.cos((k / 8) * Math.PI), y + 0.04, LAMP_Z + 0.128 * Math.sin((k / 8) * Math.PI)]);
    tube(m, ring, 0.024, 5, PLAIN);
  }
}

/** Everything in it and on it that is not its skin. */
function tramInside(m: Mold): void {
  const [SEAT, STRAP] = [made('ghost', GHOST.seat), made('ghost', GHOST.strap)];
  lid(m, -1.2, -7.1, 1.2, 7.1, 0.92, made('ghost', GHOST.floor));
  lid(m, -1.12, -7, 1.12, 7, 2.73, made('ghost', GHOST.ceiling), true);
  for (const x of [-0.62, 0.62]) for (let y = -5.8; y < 6; y += 1.45) block(m, x, y, 2.665, 0.09, 1.12, 0.05, made('ghost', GHOST.tube), 'fblrd');
  const seat = (x: number, y: number) => {
    block(m, x, y, 0.92, 0.16, 0.26, 0.42, SEAT, 'fblr');
    block(m, x, y, 1.34, 0.42, 0.4, 0.05, SEAT);
    block(m, x, y - 0.21, 1.37, 0.42, 0.05, 0.43, SEAT);
    tube(m, [[x - 0.17, y - 0.21, 1.79], [x - 0.14, y - 0.22, 1.91], [x + 0.14, y - 0.22, 1.91], [x + 0.17, y - 0.21, 1.79]], 0.014, 4, SEAT);
  };
  for (let y = -5.6; y < 5.4; y += 0.76) seat(-0.94, y);
  for (const e of [-1, 1]) for (let y = 1.3; y < 4.5; y += 0.76) seat(0.94, e > 0 ? y : y - 5.7);
  // where nobody drives: a seat, a desk, a lever
  seat(-0.15, 6.35);
  block(m, 0, 7.0, 0.92, 1.7, 0.42, 0.62, SEAT, 'fblrt');
  tube(m, [[-0.35, 6.95, 1.54], [-0.35, 6.93, 1.66], [-0.48, 6.86, 1.72]], 0.016, 4, SEAT);
  for (const x of [-0.44, 0.44]) {
    tube(m, [[x, -6.6, 2.47], [x, 5.7, 2.47]], 0.015, 4, SEAT);
    for (let y = -6.2; y < 5.6; y += 0.5) {
      const at = y + 0.11 * Math.sin(y * 7 + x);
      face(m, [x, at - 0.013, 2.29], [x, at + 0.013, 2.29], [x, at + 0.013, 2.47], [x, at - 0.013, 2.47], STRAP);
      tube(m, Array.from({ length: 8 }, (_, k): Point => [x, at + 0.058 * Math.sin((k / 7) * 2 * Math.PI), 2.232 + 0.062 * Math.cos((k / 7) * 2 * Math.PI)]), 0.011, 4, STRAP);
    }
  }
  for (const y of [4.72, 0.82, -0.82, -4.72]) tube(m, [[0.62, y, 0.92], [0.62, y, 2.73]], 0.019, 6, SEAT);
  tube(m, [[-0.62, 5.75, 0.92], [-0.62, 5.75, 2.73]], 0.019, 6, SEAT);
}

function tramOutside(m: Mold): void {
  // the brow over the windscreen, bumpers, what it is coupled with
  block(m, 0, 7.2, 2.76, 1.98, 0.34, 0.2, PLAIN);
  for (let x = -0.78; x < 0.8; x += 0.078) block(m, x, 7.375, 2.81, 0.028, 0.02, 0.1, PLAIN, 'flrt');
  for (const e of [1, -1]) {
    block(m, 0, 7.6 * e, 0.55, 2.14, 0.13, 0.19, PLAIN);
    block(m, 0, 7.6 * e, 0.36, 0.26, 0.34, 0.13, PLAIN);
    for (const x of [-0.9, 0.9]) block(m, x, 7.42 * e, 0.34, 0.1, 0.2, 0.22, PLAIN);
  }
  for (const x of [-1, 1]) {
    tube(m, [[x * 1.0, 7.18, 2.52], [x * 1.3, 7.36, 2.5], [x * 1.33, 7.38, 2.34]], 0.014, 4, PLAIN);
    block(m, x * 1.33, 7.38, 1.96, 0.17, 0.05, 0.38, PLAIN);
    tube(m, [[x * 1.262, -TRAM.straight, 2.83], [x * 1.262, TRAM.straight, 2.83]], 0.026, 4, PLAIN);
  }
}

/** Its lamps, the mist it stands in, the spark and what is left of the wire. */
function tramLight(m: Mold): void {
  const y = nose(LAMP_Z, 1);
  const beam: Tone = [1, 0.86, 0.62];
  for (const x of [LAMP_X, -LAMP_X]) {
    cone(m, [x, y + 0.06, LAMP_Z], [x * 1.5, y + 12, 0.12], 0.1, 1.55, 22, [0, 0.1, 0.3, 1], GLARE.beam, beam);
    sprite(m, [x, y + 0.16, LAMP_Z], 1.15, 1.15, GLARE.flare, beam);
  }
  const road = (x: number, d: number) => m.vertex(x, y + d, 0.03, 0, 0, 1, x, d, 'glare', beam, GLARE.road / 255);
  let last = [road(-7, 0.2), road(7, 0.2)];
  for (const d of [5, 10, 15, 21]) {
    const next = [road(-7, d), road(7, d)];
    m.triangle(last[0], last[1], next[1]);
    m.triangle(last[0], next[1], next[0]);
    last = next;
  }
  // thickest where the wheels are, and long behind it
  for (let i = 0; i < 46; i++) {
    const [a, b, c] = [chance(i), chance(i + 50), chance(i + 100)];
    const at = i < 30 ? mix(-7.4, 7.6, (i + a) / 30) : mix(-14, -7, (i - 30 + a) / 16);
    const thick = i < 30 ? 1 : mix(0.35, 1, (at + 14) / 7);
    sprite(m, [(i % 2 ? 1 : -1) * mix(0.7, 1.75, b), at, mix(0.12, 0.5, c)], mix(1.5, 2.4, b), mix(0.5, 0.95, c), GLARE.mist, [1, a, thick]);
  }
  sprite(m, TOUCH, 1.5, 1.5, GLARE.spark);
  for (const [dx, dz] of [[0.014, 0], [0, 0.014]] as const) {
    const wire = (d: number, k: number) => m.vertex(TOUCH[0] + dx * k, TOUCH[1] + d, TOUCH[2] + dz * k, dz ? 1 : 0, 0, dx ? 1 : 0, d, k, 'glare', WHITE, GLARE.wire / 255);
    const k = [wire(-11, -1), wire(11, -1), wire(11, 1), wire(-11, 1)];
    m.triangle(k[0], k[1], k[2]);
    m.triangle(k[0], k[2], k[3]);
  }
}

/** How much of it is there goes into its colour: the shader reads it from there. */
const there = (much: number) => [much, much, much] as const;

export const WONDER_KINDS: Record<string, Kind> = {
  tram: {
    models: [model(
      () => mold((m) => {
        tramInside(m);
        tramOutside(m);
        tramWheels(m, 14);
        tramLamps(m, 18);
        pantograph(m, true);
      }),
      () => mold((m) => {
        lid(m, -1.12, -7, 1.12, 7, 2.73, made('ghost', GHOST.ceiling), true);
        tramWheels(m, 6);
        tramLamps(m, 8);
        pantograph(m, false);
      }), 60, 900)],
    leans: true,
    colour: there,
  },
  tramSkin: { models: [model(() => join(tramSkin(BLACK), tramSkin(WHITE), mold(tramLight)), null, 0, 900)], leans: true, light: true, colour: there },
};

/** Now and then the pantograph loses the wire: how bright the spark is, 0..1. Never more than two flashes in two seconds. */
function sparkAt(t: number): number {
  const span = 2.6;
  const i = Math.floor(t / span);
  const age = t - span * i - chance(i + 0.5) * 1.8;
  if (chance(i) > 0.6 || age < 0 || age > 0.6) return 0;
  return Math.min(Math.exp(-age / 0.06) + (age > 0.17 ? 0.75 * Math.exp(-(age - 0.17) / 0.09) : 0), 0.99);
}

/** Two numbers from 0 to 1 in one, for the shader. */
const two = (whole: number, rest: number) => Math.round(Math.min(Math.max(whole, 0), 1) * 100) + Math.min(Math.max(rest, 0), 0.99);

/**
 * Where every part of it is at second t. `gone` = metres it has driven, `near` 0..1 = how close
 * the visitor is, `much` 0..1 = how much of it is there: it may come out of nothing and go back.
 */
export const PROPS: Record<'tram', (at: Spot, t: number, gone: number, near: number, much?: number) => Rows> = {
  tram: ({ x, y, z, turn }, t, gone, near, much = 1) => {
    const row = [x, y, z + 0.012 * Math.sin(t * 2.2) + 0.01 * Math.sin(gone * 0.9), turn + 0.0025 * Math.sin(t * 1.4), 1, much, gone, two(near, sparkAt(t))];
    return { tram: row, tramSkin: row };
  },
};
