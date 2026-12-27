/**
 * What runs along a street: fences with all that carries them, gates, pipes of gas, wires from
 * pole to pole. Every line has a left and a right; whatever stands on it stands on `level`.
 */
import { tube, wire } from './models-parts.ts';
import type { Mold, Point, Stuff, Tone } from './mold.ts';
import type { Home } from './plan.ts';
import { along, length, type Line, split, thin } from './raster.ts';

export interface Site {
  still: Mold;
  level: (x: number, y: number) => number;
  /** metres inside a road, less than nothing beside it: a fence shows the street its good side */
  road: (x: number, y: number) => number;
}
/** x, y and the way the line goes on */
export type Station = [number, number, number, number];
type Made = readonly [Stuff, Tone, number?];

const ZINC: Made = ['steel', [0.33, 0.34, 0.35]];
const CONCRETE: Tone = [0.36, 0.35, 0.33];
const POST: Tone = [0.05, 0.047, 0.045];
/** how deep everything reaches into the ground; the shader knows it as well */
const ROOT = 0.2;

const back = (line: Line): Line => {
  const out: Line = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
  return out;
};
const ends = (line: Line): [Station, Station] => {
  const e = line.length;
  const way = (i: number, k: number): [number, number] => {
    const d = Math.hypot(line[k] - line[i], line[k + 1] - line[i + 1]) || 1;
    return [(line[k] - line[i]) / d, (line[k + 1] - line[i + 1]) / d];
  };
  return [[line[0], line[1], ...way(0, 2)], [line[e - 2], line[e - 1], ...way(e - 4, e - 2)]];
};
/** Both ends and as many between them as it takes to have one every `gap` metres. */
function stations(line: Line, gap: number): Station[] {
  const long = length(line);
  const step = long / Math.max(Math.round(long / gap), 1);
  const [first, last] = ends(line);
  const out = [first];
  along(line, step, (x, y, dx, dy, run) => void (run < long - step / 2 && out.push([x, y, dx, dy])), step);
  return [...out, last];
}

/**
 * What is left of a fence where roads, paths and gates go through it. `inside` = how deep a point lies
 * in one of them, metres; a fence that only touches the edge of a road, or runs along in it, stays whole.
 */
export function open(line: Line, inside: (x: number, y: number) => number): Line[] {
  const p = split(line, 0.4);
  const out: Line[] = [];
  let [piece, hole, deep]: [Line, Line, number] = [[], [], 0];
  const close = () => {
    if (hole.length && (deep < 0.5 || length(hole) > 14)) piece.push(...hole);
    else if (hole.length) {
      if (length(piece) > 0.3) out.push(piece);
      piece = [];
    }
    [hole, deep] = [[], 0];
  };
  for (let i = 0; i < p.length; i += 2) {
    const d = inside(p[i], p[i + 1]);
    if (d > 0) {
      hole.push(p[i], p[i + 1]);
      deep = Math.max(deep, d);
      continue;
    }
    close();
    piece.push(p[i], p[i + 1]);
  }
  close();
  if (length(piece) > 0.3) out.push(piece);
  return out.map((l) => thin(l, 0.02));
}

/** Both faces of something thin that follows the ground. What repeats every `period` metres does so at the same places on both. */
function faces({ still, level }: Site, line: Line, half: number, low: number, high: number, [stuff, tone, own]: Made, period = 1): void {
  const long = length(line);
  still.pull(line, [[-half, low], [-half, high]], level, stuff, tone, 0, own, false, low + ROOT);
  still.pull(back(line), [[-half, low], [-half, high]], level, stuff, tone, Math.ceil(long / period) * period - long, own, false, low + ROOT);
}
/** A bar that follows the ground, `off` metres to the right of the line. */
const bar = ({ still, level }: Site, line: Line, half: number, low: number, high: number, [stuff, tone, own]: Made, off = 0): void =>
  still.pull(line, [[off + half, low], [off - half, low], [off - half, high], [off + half, high], [off + half, low]], level, stuff, tone, 0, own, false, low + ROOT);
/** A straight piece from a to b that lies level: panels, courses of brick, slabs on top. r.x runs from u0 to u1, r.y is nothing at `zero`. */
function piece({ still }: Site, [ax, ay]: Station, [bx, by]: Station, half: number, low: number, high: number, [stuff, tone, own]: Made, u0: number, u1: number, zero = low, below = false): void {
  const d = Math.hypot(bx - ax, by - ay) || 1;
  const [dx, dy] = [(bx - ax) / d, (by - ay) / d];
  const at = (x: number, y: number, s: number, z: number): Point => [x + dy * s * half, y - dx * s * half, z];
  const [v0, v1] = [low - zero, high - zero];
  still.quad(at(ax, ay, 1, low), at(bx, by, 1, low), at(bx, by, 1, high), at(ax, ay, 1, high), [dy, -dx, 0], [u0, v0, u1, v1], stuff, tone, own);
  still.quad(at(bx, by, -1, low), at(ax, ay, -1, low), at(ax, ay, -1, high), at(bx, by, -1, high), [-dy, dx, 0], [u1, v0, u0, v1], stuff, tone, own);
  still.quad(at(ax, ay, 1, high), at(bx, by, 1, high), at(bx, by, -1, high), at(ax, ay, -1, high), [0, 0, 1], [u0, 0, u1, 2 * half], stuff, tone, own);
  still.quad(at(ax, ay, -1, low), at(ax, ay, 1, low), at(ax, ay, 1, high), at(ax, ay, -1, high), [-dx, -dy, 0], [0, v0, 2 * half, v1], stuff, tone, own);
  still.quad(at(bx, by, 1, low), at(bx, by, -1, low), at(bx, by, -1, high), at(bx, by, 1, high), [dx, dy, 0], [0, v0, 2 * half, v1], stuff, tone, own);
  if (below) still.quad(at(ax, ay, -1, low), at(bx, by, -1, low), at(bx, by, 1, low), at(ax, ay, 1, low), [0, 0, -1], [u0, 0, u1, 2 * half], stuff, tone, own);
}
const post = ({ still, level }: Site, [x, y, dx, dy]: Station, wide: number, deep: number, tall: number, [stuff, tone, own]: Made, off = 0): void =>
  still.box(x + dy * off, y - dx * off, level(x, y) - ROOT, wide, deep, tall + ROOT, dx, dy, stuff, tone, own);

/** A pillar with a hat, `tall` metres over the ground. */
export function pillar({ still, level }: Site, [x, y, dx, dy]: Station, tall: number, wide: number, tone: Tone, random: number): void {
  const foot = level(x, y);
  still.box(x, y, foot - ROOT, wide, wide, tall + ROOT, dx, dy, 'pillar', tone, random);
  const [w, up] = [wide / 2 + 0.05, wide * 0.3];
  still.box(x, y, foot + tall, 2 * w, 2 * w, 0.055, dx, dy, 'concrete', CONCRETE, random);
  const at = (a: number, b: number, z: number): Point => [x + (dx * a - dy * b) * w, y + (dy * a + dx * b) * w, foot + tall + 0.055 + z];
  const ring = [at(-1, -1, 0), at(1, -1, 0), at(1, 1, 0), at(-1, 1, 0)];
  const slope = Math.hypot(w, up);
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % 4];
    const n: Point = [((b[1] - a[1]) / (2 * w)) * (up / slope), ((a[0] - b[0]) / (2 * w)) * (up / slope), w / slope];
    still.triangle(still.vertex(...a, ...n, 0, 0, 'concrete', CONCRETE, random), still.vertex(...b, ...n, 2 * w, 0, 'concrete', CONCRETE, random), still.vertex(...at(0, 0, up), ...n, w, slope, 'concrete', CONCRETE, random));
  });
}

/** Elm, cut into a loaf. */
function hedge({ still, level }: Site, line: Line, tall: number, tone: Tone, random: number): void {
  const loaf: [number, number][] = [[-0.36, -0.1], [-0.45, tall * 0.5], [-0.38, tall * 0.86], [-0.17, tall], [0.17, tall], [0.38, tall * 0.86], [0.45, tall * 0.5], [0.36, -0.1]];
  still.pull(line, loaf, level, 'hedge', tone, 0, random, true);
  ends(line).forEach(([x, y, dx, dy], k) => {
    const [z, s] = [level(x, y), k ? 1 : -1];
    const ring = loaf.map(([o, h]) => still.vertex(x + dy * o, y - dx * o, z + h, dx * s, dy * s, 0, o, h, 'hedge', tone, random));
    for (let p = 2; p < ring.length; p++) still.triangle(ring[0], ring[p - (s > 0 ? 0 : 1)], ring[p - (s > 0 ? 1 : 0)]);
  });
}

/** The steel band along a fast road: two waves on posts, on the side of the cars. */
function guard(to: Site, line: Line): void {
  const [[x, y, dx, dy]] = ends(line);
  const s = to.road(x + dy, y - dx) > to.road(x - dy, y + dx) ? 1 : -1;
  const wave: [number, number][] = [[0.05, 0.63], [0.12, 0.68], [0.12, 0.72], [0.06, 0.77], [0.06, 0.81], [0.12, 0.86], [0.12, 0.9], [0.05, 0.95]];
  to.still.pull(line, wave.map(([o, z]): [number, number] => [o * s, z]), to.level, ...ZINC);
  for (const p of stations(line, 2.5)) post(to, p, 0.06, 0.1, 0.9, ZINC);
}

/**
 * A fence of `tall` metres along a line in pieces of a few metres. Where a pillar of a gate stands
 * at one of its ends it needs none of its own. Gives back half of its thickness, for feet.
 */
export function fence(to: Site, line: Line, tall: number, stuff: Stuff, tone: Tone, random: number, first = true, last = true): number {
  if (line.length < 4 || length(line) < 0.3) return 0;
  const { level } = to;
  const made: Made = [stuff, tone, random];
  // a number of its own that has nothing to do with its colour
  const luck = (random * 7.31 + tone[0] * 3.7) % 1;
  /** Steps down the hill: every piece between two stations lies level. */
  const steps = (at: Station[], visit: (a: Station, b: Station, top: number, k: number) => void) => at.slice(1).forEach((b, k) => visit(at[k], b, Math.max(level(at[k][0], at[k][1]), level(b[0], b[1])) + tall, k));

  if (stuff === 'hedge') {
    hedge(to, line, tall, tone, random);
    return 0.42;
  }
  if (stuff === 'rail') {
    guard(to, line);
    return 0.1;
  }
  if (stuff === 'diamond') {
    // panels of four metres; where two of them meet they stand in a block of concrete
    const at = stations(line, 4);
    steps(at, (a, b, top, k) => {
      const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
      piece(to, a, b, 0.08, top - tall - 0.3, top, made, 4 * k, 4 * k + (wide > 3 ? 4 : wide), top - tall - ROOT);
    });
    for (const p of at) post(to, p, 0.55, 0.42, 0.16, ['concrete', CONCRETE, random]);
    return 0.12;
  }
  if (stuff === 'brick' || (stuff === 'plaster' && luck < 0.7) || (stuff === 'sheet' && luck < 0.34)) {
    // between pillars; sheets stand on a low wall there
    const at = stations(line, 3.2);
    const clay: Tone = stuff === 'brick' ? tone : luck < 0.2 ? [0.3, 0.13, 0.08] : CONCRETE;
    const low = stuff === 'sheet' ? 0.4 : tall;
    let run = 0;
    steps(at, (a, b, top) => {
      const [foot, next] = [top - tall, run + Math.hypot(b[0] - a[0], b[1] - a[1])];
      piece(to, a, b, 0.1, foot - 0.35, foot + low, stuff === 'sheet' ? ['pillar', clay, random] : made, run, next, foot - ROOT);
      if (stuff === 'sheet') {
        piece(to, a, b, 0.012, foot + low, top - 0.04, made, run, next, foot - ROOT);
        piece(to, a, b, 0.03, top - 0.04, top, ['steel', tone, random], run, next, foot - ROOT);
      } else piece(to, a, b, 0.15, top, top + 0.06, ['concrete', CONCRETE, random], run, next, top, true);
      run = next;
    });
    at.forEach((p, k) => void ((k || first) && (k < at.length - 1 || last) && pillar(to, p, tall + 0.16, 0.36, clay, random)));
    return 0.16;
  }
  if (stuff === 'plaster' || stuff === 'granite' || stuff === 'concrete') {
    faces(to, line, 0.12, -ROOT, tall, made);
    bar(to, line, 0.17, tall, tall + 0.07, ['concrete', CONCRETE, random]);
    return 0.14;
  }
  // everything else hangs on posts, and these stand on the side of the yard
  const at = stations(line, 2.5);
  const [x, y, dx, dy] = at[0];
  const yard = to.road(x + dy * 2, y - dx * 2) > to.road(x - dy * 2, y + dx * 2) ? -1 : 1;
  if (stuff === 'sheet') {
    const sill = luck < 0.75 ? 0.12 + 0.2 * random : 0.05;
    if (sill > 0.1) {
      faces(to, line, 0.08, -ROOT, sill, ['concrete', CONCRETE, random]);
      to.still.pull(line, [[-0.08, sill], [0.08, sill]], level, 'concrete', CONCRETE, 0, random, false, sill + ROOT);
    }
    faces(to, line, 0.012, sill, tall - 0.02, made);
    bar(to, line, 0.026, tall - 0.04, tall + 0.005, ['steel', tone, random]);
    for (const p of stations(line, 3)) post(to, p, 0.06, 0.06, tall - 0.06, ['steel', POST, random], 0.05 * yard);
    return 0.08;
  }
  if (stuff === 'wood') {
    // painted green or blue once, or never
    const paint: Tone = luck < 0.3 ? [0.045, 0.105, 0.065] : luck < 0.45 ? [0.055, 0.1, 0.15] : tone;
    const old: Made = ['wood', [paint[0] * 0.8, paint[1] * 0.8, paint[2] * 0.8], random];
    faces(to, line, 0.014, 0.04, tall, ['wood', paint, random], 0.12);
    to.still.pull(line, [[-0.014, tall], [0.014, tall]], level, stuff, paint, 0, random, false, tall + ROOT);
    for (const z of [0.38, tall - 0.42]) bar(to, line, 0.03, z, z + 0.09, old, 0.044 * yard);
    for (const p of at) post(to, p, 0.1, 0.1, tall - 0.12, old, 0.12 * yard);
    return 0.08;
  }
  // bars and nets are as thin as paper, what holds them is not
  const frame: Made = ['steel', tone, random];
  to.still.pull(line, [[0, 0.05], [0, tall]], level, stuff, tone, 0, random, false, 0.05 + ROOT);
  if (stuff === 'bars') for (const z of [0.12, tall - 0.26]) bar(to, line, 0.018, z, z + 0.036, frame);
  else bar(to, line, 0.012, tall - 0.012, tall + 0.012, frame);
  for (const p of at) {
    post(to, p, 0.06, 0.06, tall + 0.04, frame);
    if (stuff === 'bars') to.still.box(p[0], p[1], level(p[0], p[1]) + tall + 0.04, 0.085, 0.085, 0.022, p[2], p[3], ...frame);
  }
  return 0.05;
}

/** Two leaves for a car, hung level between two pillars; a door for people is cut into one of them. */
export function gateway({ still, level, road }: Site, line: Line, tall: number, tone: Tone, random: number): void {
  const [[ax, ay], [bx, by]] = ends(line);
  const wide = Math.hypot(bx - ax, by - ay);
  const [dx, dy] = [(bx - ax) / (wide || 1), (by - ay) / (wide || 1)];
  const [low, top] = [Math.max(level(ax, ay), level(bx, by)) + 0.07, Math.max(level(ax, ay), level(bx, by)) + tall];
  const to: Site = { still, level, road };
  const at = (t: number): Station => [ax + dx * t, ay + dy * t, dx, dy];
  const frame: Made = ['steel', tone, random];
  const stile = (t: number, high = top) => still.box(ax + dx * t, ay + dy * t, low, 0.055, 0.052, high - low, dx, dy, ...frame);
  const middle = wide / 2;
  for (const [s, e] of [[0.24, middle - 0.03], [middle + 0.03, wide - 0.24]]) {
    piece(to, at(s), at(e), 0.008, low + 0.03, top - 0.03, ['sheet', tone, random], s, e, low - ROOT);
    for (const z of [low, low + (top - low) * 0.48, top - 0.06]) piece(to, at(s), at(e), 0.026, z, z + 0.06, frame, s, e, low - ROOT);
    stile(s);
    stile(e);
  }
  const s = to.road(ax + dy * 2, ay - dx * 2) > to.road(ax - dy * 2, ay + dx * 2) ? 1 : -1;
  const [door, lock] = random % 0.2 < 0.1 ? [middle + 0.95, middle + 0.87] : [middle - 0.95, middle - 0.87];
  stile(door);
  const beside = (t: number): Station => [ax + dx * t + dy * s * 0.03, ay + dy * t - dx * s * 0.03, dx, dy];
  for (const [t, z, w, h] of [[lock, low + 0.86, 0.09, 0.2], [middle, low + 1.02, 0.05, 0.12]]) piece(to, beside(t - w / 2), beside(t + w / 2), 0.015, z, z + h, ['steel', POST, random], 0, w, low - ROOT);
}

const GAS: Made = ['yellow', [0.5, 0.27, 0.018]];
/**
 * The yellow pipe that runs along the fences of every such street, on posts of its own, and climbs
 * over the gates. `gaps` = where they are, metres from the start of the line, none of them at its ends.
 */
export function gasline({ still, level, road }: Site, fenced: Line, gaps: [number, number][]): void {
  const line = thin(fenced, 0.05);
  const long = length(line);
  if (long < 6) return;
  const [[ax, ay, tx, ty]] = ends(line);
  const s = road(ax + ty * 2, ay - tx * 2) > road(ax - ty * 2, ay + tx * 2) ? 0.3 : -0.3;
  const [low, high] = [2.35, 4.3];
  const run: Point[] = [];
  /** `far` metres from the start, `up` over the ground */
  const to = (far: number, up: number) => along(line, 1e9, (x, y, dx, dy) => run.push([x + dy * s, y - dx * s, level(x, y) + up]), Math.min(Math.max(far, 0.01), long - 0.01));
  const free = (far: number) => !gaps.some(([a, b]) => far > a - 0.4 && far < b + 0.4);
  // round the corners with the fence, up before a gate, level over it, down behind it
  const stops: [number, number][] = [[0, low], [long, low], ...gaps.flatMap(([a, b]): [number, number][] => [[a - 0.35, low], [a - 0.349, high], [b + 0.349, high], [b + 0.35, low]])];
  for (let i = 2, far = 0; i < line.length - 2; i += 2) {
    far += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    if (free(far)) stops.push([far, low]);
  }
  for (const [far, up] of stops.sort((a, b) => a[0] - b[0])) to(far, up);
  tube(still, run, 0.03, 6, GAS);
  along(line, 5.5, (x, y, dx, dy, far) => void (free(far) && still.box(x + dy * s, y - dx * s, level(x, y) - ROOT, 0.05, 0.05, low + ROOT, dx, dy, ...GAS)), 1.5);
}

/** The four wires of such a pole: metres to the left of it, over the ground, how much they sag. */
const WIRES = [[-0.56, 6.8, 0.5], [-0.28, 6.8, 0.42], [0.28, 6.8, 0.55], [0.56, 6.8, 0.46]] as const;
/**
 * Wires along the poles of a street of private houses. Where the block ends (`cut`) they are cut at
 * their lowest point: the block next door comes to the same point from its side.
 */
export function wires({ still, level }: Site, line: Line, poles: Station[], cut: (x: number, y: number) => boolean): void {
  if (!poles.length) return;
  // the crossarm lies across the street, which is on the left
  const hook = ([x, y, dx, dy]: Station, side: number, high: number): Point => [x - dy * side, y + dx * side, level(x, y) + high];
  const [start, end] = ends(line);
  for (const [side, high, sag] of WIRES) {
    poles.slice(1).forEach((b, i) => {
      const far = Math.hypot(b[0] - poles[i][0], b[1] - poles[i][1]);
      if (far < 90) wire(still, hook(poles[i], side, high), hook(b, side, high), sag * Math.min((far / 38) ** 2, 2.4), 0.013, undefined, 14);
    });
    for (const [e, pole] of [[start, poles[0]], [end, poles[poles.length - 1]]]) {
      if (!cut(e[0], e[1])) continue;
      const [a, b] = [hook(pole, side, high), hook(e, side, high - sag)];
      wire(still, a, b, (a[2] - b[2]) / 4, 0.013, undefined, 7);
    }
  }
}

/** And from the nearest pole to every house. */
export function supply({ still, level }: Site, poles: Station[], homes: Home[]): void {
  for (const h of homes) {
    if (h.part || h.area < 30 || h.area > 450) continue;
    const [ring, x, y] = [h.rings[0], (h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2];
    let [pole, least]: [Station | null, number] = [null, 34];
    for (const p of poles) {
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < least) [pole, least] = [p, d];
    }
    if (!pole) continue;
    let [px, py, near] = [0, 0, 28];
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ex, ey] = [ring[i] - ring[j], ring[i + 1] - ring[j + 1]];
      const t = Math.min(Math.max(((pole[0] - ring[j]) * ex + (pole[1] - ring[j + 1]) * ey) / (ex * ex + ey * ey || 1), 0.12), 0.88);
      const [qx, qy] = [ring[j] + ex * t, ring[j + 1] + ey * t];
      const d = Math.hypot(pole[0] - qx, pole[1] - qy);
      if (d < near) [px, py, near] = [qx, qy, d];
    }
    if (near > 27 || near < 2) continue;
    wire(still, [pole[0], pole[1], level(pole[0], pole[1]) + 6.62], [px, py, h.base + h.rise + Math.min(2.75, h.height - 0.3)], 0.2 + near * 0.012, 0.011);
  }
}
