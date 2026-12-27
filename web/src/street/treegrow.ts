/**
 * Trees as triangles, grown when somebody first goes down to the street. Works without a graphics
 * card. A trunk and its limbs are tubes, thinner branches are strips that turn to the eye, and
 * everything finer hangs in the crown as a card with a picture from treesprays.ts.
 */
import { dice, type Spray, type SprayKind, type Sprays } from './treesprays.ts';

/** What a vertex belongs to; the shader in treeglsl.ts knows the same numbers. */
export const PART = { tube: 0, strip: 1, card: 2, bloom: 3, fruit: 4 } as const;

export interface Grown {
  species: number;
  /** metres, at size 1 */
  tall: number;
  /** the farthest it reaches from its axis */
  half: number;
  /** the crown as an egg: height of its middle, radius across, radius up */
  egg: [number, number, number];
  /** the middle of a strip or a corner of a card, metres from the foot */
  place: Float32Array<ArrayBuffer>;
  /** direction (1/127): of the bark, of the strip, of the crown around a card; part */
  face: Int8Array<ArrayBuffer>;
  /** tube: turns of the bark, metres up; strip: half width with a sign, metres along; card: place in the picture */
  run: Float32Array<ArrayBuffer>;
  /** random (tube: its radius, 1 = half a metre), light from the sky, how it gives way to the wind, 0 at the foot of a card and 1 at its tip */
  more: Uint8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  /** fewer triangles for the shadow */
  shade: Uint32Array<ArrayBuffer>;
}

type V3 = [number, number, number];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const apart = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const across = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const UP: V3 = [0, 0, 1];
/** Turned by a random way, k = how far. */
const shaken = (a: V3, k: number, r: () => number): V3 => unit([a[0] + (r() - 0.5) * 2 * k, a[1] + (r() - 0.5) * 2 * k, a[2] + (r() - 0.5) * 2 * k]);

/** A branch from where it leaves its parent to its end. */
interface Limb {
  p: V3[];
  r: number[];
}
interface Card {
  at: V3;
  /** along the twig, as long as the card */
  to: V3;
  /** across, as long as the card is wide */
  wide: V3;
  spray: Spray;
  part: number;
  random: number;
  give: number;
  /** its sides hang down like a roof: how far, as a share of its width */
  fold: number;
}
interface Plant {
  limbs: Limb[];
  cards: Card[];
  fruit: V3[];
  /** which way the crown bulges at a point: every bough has a bright and a dark side */
  bulge: (p: V3) => V3;
  bark: { round: number; flare: number; knots: number };
}

/** How many cards and how large: a phone gets fewer and larger ones. */
interface Rich {
  gap: number;
  size: number;
  sides: number;
}

// ------------------------------------------------------------ how they branch

/**
 * Branches grow towards points of light until all of them are taken (Runions, Lane and
 * Prusinkiewicz, "Modeling trees with a space colonization algorithm", 2007): a crown fills its
 * room evenly, and no two branches want the same place.
 */
function seek(trunk: V3[], lights: V3[], o: { step: number; kill: number; keep: number; shake: number; rise: number; from: number }, r: () => number): { p: V3[]; up: number[] } {
  const p = trunk.slice();
  const up = trunk.map((_, i) => i - 1);
  const [near, far] = [new Int32Array(lights.length), new Float32Array(lights.length).fill(1e9)];
  const alive = new Uint8Array(lights.length).fill(1);
  const look = (from: number) => {
    for (let a = 0; a < lights.length; a++) {
      if (!alive[a]) continue;
      const l = lights[a];
      for (let i = from; i < p.length; i++) {
        const d = (l[0] - p[i][0]) ** 2 + (l[1] - p[i][1]) ** 2 + (l[2] - p[i][2]) ** 2;
        if (d < far[a]) [far[a], near[a]] = [d, i];
      }
      if (far[a] < o.kill * o.kill) alive[a] = 0;
    }
  };
  // nobody sprouts from the foot
  look(Math.floor(trunk.length * o.from));
  const pulls = new Map<number, V3>();
  const kids = new Map<number, V3[]>();
  for (let round = 0; round < 90; round++) {
    pulls.clear();
    for (let a = 0; a < lights.length; a++) {
      if (!alive[a]) continue;
      const i = near[a];
      const d = Math.sqrt(far[a]) || 1;
      const sum = pulls.get(i) ?? [0, 0, 0];
      pulls.set(i, plus(sum, [lights[a][0] - p[i][0], lights[a][1] - p[i][1], lights[a][2] - p[i][2]], 1 / d));
    }
    if (!pulls.size) break;
    const first = p.length;
    for (const [i, sum] of pulls) {
      const was: V3 = up[i] >= 0 ? unit([p[i][0] - p[up[i]][0], p[i][1] - p[up[i]][1], p[i][2] - p[up[i]][2]]) : UP;
      const way = shaken(unit(plus(plus(unit(sum), was, o.keep), UP, o.rise)), o.shake, r);
      const at = plus(p[i], way, o.step);
      const own = kids.get(i) ?? [];
      // torn between two lights it would sprout at the same spot for ever
      if (own.length > 3 || own.some((k) => apart(k, at) < o.step * 0.55)) {
        for (let a = 0; a < lights.length; a++) if (alive[a] && near[a] === i) alive[a] = 0;
        continue;
      }
      own.push(at);
      kids.set(i, own);
      p.push(at);
      up.push(i);
    }
    look(first);
  }
  return { p, up };
}

/** Thickness from the number of tips a branch feeds, then one limb after the other, each from its fork. */
function limbs({ p, up }: { p: V3[]; up: number[] }, trunk: number, tip: number, droop: number): Limb[] {
  const n = p.length;
  const tips = new Float32Array(n);
  const heir = new Int32Array(n).fill(-1);
  for (let i = n - 1; i > 0; i--) {
    if (!tips[i]) tips[i] = 1;
    tips[up[i]] += tips[i];
    if (heir[up[i]] < 0 || tips[i] > tips[heir[up[i]]]) heir[up[i]] = i;
  }
  const grow = Math.log(trunk / tip) / Math.log(Math.max(tips[0], 2));
  const r = Array.from(tips, (t) => tip * Math.max(t, 1) ** grow);
  // wood is stiff: a few rounds of straightening, more for thick branches
  for (let k = 0; k < 9; k++) for (let i = 1; i < n; i++) if (heir[i] > 0 && (k < 2 || r[i] > 0.035)) p[i] = across(p[i], across(p[up[i]], p[heir[i]], 0.5), 0.5);
  // thin ends hang
  const free = new Float32Array(n);
  const sunk = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    free[i] = r[i] < 0.03 ? free[up[i]] + 1 : 0;
    sunk[i] = sunk[up[i]] + droop * free[i];
  }
  for (let i = 1; i < n; i++) p[i] = [p[i][0], p[i][1], p[i][2] - sunk[i]];
  const out: Limb[] = [];
  const start = (from: number, first: number) => {
    const limb: Limb = from < 0 ? { p: [p[first]], r: [r[first]] } : { p: [p[from], p[first]], r: [Math.min(r[from], r[first] * 1.25), r[first]] };
    out.push(limb);
    for (let i = first; ; ) {
      const next = heir[i];
      if (next < 0) break;
      limb.p.push(p[next]);
      limb.r.push(r[next]);
      i = next;
    }
  };
  start(-1, 0);
  for (let i = 1; i < n; i++) if (heir[up[i]] !== i) start(up[i], i);
  return out;
}

/** Fewer joints where a branch is nearly straight. */
function straight({ p, r }: Limb, much: number): Limb {
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const cut = (a: number, b: number) => {
    const d = unit([p[b][0] - p[a][0], p[b][1] - p[a][1], p[b][2] - p[a][2]]);
    let [most, at] = [0, -1];
    for (let i = a + 1; i < b; i++) {
      const v: V3 = [p[i][0] - p[a][0], p[i][1] - p[a][1], p[i][2] - p[a][2]];
      const off = Math.hypot(...plus(v, d, -dot(v, d)));
      if (off > most) [most, at] = [off, i];
    }
    if (most <= much + 0.12 * r[at < 0 ? a : at]) return;
    keep[at] = 1;
    cut(a, at);
    cut(at, b);
  };
  cut(0, p.length - 1);
  return { p: p.filter((_, i) => keep[i]), r: r.filter((_, i) => keep[i]) };
}

const lengthOf = (p: V3[]) => p.reduce((sum, a, i) => (i ? sum + apart(a, p[i - 1]) : 0), 0);

/** Calls back every `gap` metres along a limb, from the first place that is thinner than `thin`. */
function along(limb: Limb, gap: number, thin: number, start: number, at: (p: V3, way: V3, left: number, i: number) => void): void {
  const { p, r } = limb;
  const all = lengthOf(p);
  let [run, next, i] = [0, start, 0];
  for (let k = 1; k < p.length; k++) {
    const l = apart(p[k], p[k - 1]);
    const way = unit([p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1], p[k][2] - p[k - 1][2]]);
    for (; next <= run + l; next += gap) {
      const t = (next - run) / (l || 1);
      if (r[k - 1] + (r[k] - r[k - 1]) * t <= thin) at(across(p[k - 1], p[k], t), way, all - next, i++);
    }
    run += l;
  }
}

/** A card that hangs at a point; `face` = where its picture would like to look. */
function hang(at: V3, way: V3, face: V3, spray: Spray, size: number, give: number, r: () => number, part: number = PART.card): Card {
  const to = unit(way);
  const n = unit(plus(face, to, -dot(face, to)));
  const side = unit(cross(to, n));
  const flip = r() < 0.5 ? -1 : 1;
  return { at, to: [to[0] * spray.tall * size, to[1] * spray.tall * size, to[2] * spray.tall * size], wide: [side[0] * spray.wide * size * flip, side[1] * spray.wide * size * flip, side[2] * spray.wide * size * flip], spray, part, random: r(), give, fold: 0 };
}

// ------------------------------------------------------------ the kinds

interface Spread {
  /** height, half width, height of the lowest leaves, height of the fork */
  tall: number;
  half: number;
  low: number;
  fork: number;
  trunk: number;
  tip: number;
  /** boughs: how many, their radius; and points of light in all of them */
  boughs: number;
  bough: number;
  lights: number;
  step: number;
  keep: number;
  shake: number;
  /** from which share of the trunk on branches leave it, and how much they want to rise */
  from?: number;
  rise?: number;
  droop: number;
  /** half width by the height in the crown, 0..1 */
  shape: (t: number) => number;
  /** cards: metres between two, branches thinner than this carry them, how they hang */
  gap: number;
  thin: number;
  angle: number;
  hang: number;
  size: number;
  lean: number;
  bark: Plant['bark'];
}

/** Elm, oak and apple: a trunk that forks, and boughs with air between them. */
function spreading(o: Spread, pictures: Spray[], rich: Rich, seed: number): Plant {
  const r = dice(seed);
  const boughs: { c: V3; r: number }[] = [];
  for (let i = 0; i < o.boughs; i++) {
    const t = (i + 0.3 + 0.4 * r()) / o.boughs;
    const size = o.bough * (0.78 + 0.44 * r());
    const z = o.low + size * 0.8 + (o.tall - o.low - size * 1.75) * t;
    const a = i * 2.39996 + 0.9 * r();
    const d = Math.max(o.half * o.shape(t) - size, 0) * (0.8 + 0.25 * r());
    boughs.push({ c: [Math.cos(a) * d, Math.sin(a) * d, z], r: size });
  }
  const volume = boughs.reduce((sum, b) => sum + b.r ** 3, 0);
  const lights: V3[] = [];
  for (const b of boughs) {
    for (let k = Math.round((o.lights * b.r ** 3) / volume); k > 0; k--) {
      // more of them near the skin: inside of a bough there is too little light for leaves
      const way = unit([r() - 0.5, r() - 0.5, r() - 0.42]);
      lights.push(plus(b.c, way, b.r * r() ** 0.24));
    }
  }
  const lean: V3 = [(r() - 0.5) * o.lean, (r() - 0.5) * o.lean, 0];
  const n = Math.round(o.fork / o.step);
  const trunk = Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    return [lean[0] * t * t + 0.05 * o.trunk * Math.sin(t * 9 + seed), lean[1] * t * t + 0.05 * o.trunk * Math.cos(t * 7 + seed), t * o.fork];
  });
  const all = limbs(seek(trunk, lights, { step: o.step, kill: o.step * 1.35, keep: o.keep, shake: o.shake, rise: o.rise ?? 0, from: o.from ?? 0.72 }, r), o.trunk, o.tip, o.droop);
  const middle: V3 = [0, 0, o.low + (o.tall - o.low) * 0.42];
  const bulge = (p: V3): V3 => {
    let best = boughs[0];
    let least = Infinity;
    for (const b of boughs) {
      const d = apart(p, b.c) / b.r;
      if (d < least) [least, best] = [d, b];
    }
    const [own, whole] = [plus(p, best.c, -1), plus(p, middle, -1)];
    return unit(plus(plus(unit(own), unit(whole), 0.7), UP, 0.25));
  };
  const cards: Card[] = [];
  const pick = () => pictures[Math.floor(r() * pictures.length)];
  all.forEach((limb, l) => {
    if (!l) return;
    along(limb, o.gap * rich.gap, o.thin, o.gap * (0.3 + 0.7 * r()), (p, way, left, i) => {
      const out = bulge(p);
      let flat = cross(way, UP);
      if (Math.hypot(...flat) < 0.3) flat = shaken([1, 0, 0], 1, r);
      // to the left and to the right in turn, rolled a little
      const side = shaken(unit(flat), 0.45, r);
      const turn = o.angle * (0.75 + 0.5 * r());
      const to = plus(plus(plus([0, 0, 0], way, Math.cos(turn)), side, (i % 2 ? 1 : -1) * Math.sin(turn)), out, 0.35);
      cards.push(hang(p, plus(to, UP, -o.hang), shaken(plus(out, UP, 0.5), 0.75, r), pick(), o.size * rich.size * (0.55 + 0.6 * r()) * (left < 0.5 ? 0.85 : 1), 0.75, r));
    });
    const [end, before] = [limb.p[limb.p.length - 1], limb.p[limb.p.length - 2]];
    const way = unit(plus(end, before, -1));
    for (let k = 0; k < 2; k++) cards.push(hang(plus(end, way, -0.05), plus(shaken(way, 0.35, r), UP, -o.hang * 0.8), shaken(plus(bulge(end), UP, 0.4), 0.8, r), pick(), o.size * rich.size * (0.65 + 0.5 * r()), 1, r));
  });
  return { limbs: all, cards, fruit: [], bulge, bark: o.bark };
}

const elm = (s: Sprays, rich: Rich, n: number): Plant =>
  spreading(
    {
      tall: n ? 14.4 : 16, half: n ? 7.2 : 6.4, low: n ? 3.5 : 4.3, fork: n ? 2.8 : 3.7, trunk: n ? 0.33 : 0.29, tip: 0.0065, boughs: n ? 15 : 16, bough: n ? 2.6 : 2.45, lights: 760, step: 0.44, keep: 0.75, shake: 0.13, droop: 0.026,
      shape: (t) => 0.62 + 0.42 * Math.sin(Math.PI * (0.12 + 0.8 * t)) - 0.32 * t * t, gap: 0.27, thin: 0.02, angle: 0.95, hang: 0.34, size: 0.88, lean: 1.1, bark: { round: 2, flare: 0.42, knots: n ? 2 : 1 },
    },
    s.of.elm, rich, 11 + n * 5,
  );

const oak = (s: Sprays, rich: Rich, n: number): Plant =>
  spreading(
    {
      tall: n ? 14.4 : 15.8, half: n ? 6.9 : 6.3, low: n ? 2.7 : 3.2, fork: n ? 2.5 : 3.1, trunk: n ? 0.35 : 0.31, tip: 0.008, boughs: 18, bough: 2.5, lights: 800, step: 0.46, keep: 0.4, shake: 0.24, droop: 0.004,
      shape: (t) => 0.78 + 0.3 * Math.sin(Math.PI * (0.1 + 0.75 * t)) - 0.42 * t ** 3, gap: 0.27, thin: 0.022, angle: 1.05, hang: 0.02, size: 0.88, lean: 0.7, bark: { round: 2, flare: 0.5, knots: 1 },
    },
    s.of.oak, rich, 23 + n * 7,
  );

/** Birch: a slender trunk almost to the top, branches that rise, and twigs that hang from them in strings. */
const birch = (s: Sprays, rich: Rich, n: number): Plant =>
  spreading(
    {
      tall: n ? 12.6 : 14.6, half: n ? 3.3 : 3, low: n ? 2.5 : 3.1, fork: n ? 10.4 : 12.2, from: 0.27, rise: 0.8, trunk: n ? 0.15 : 0.165, tip: 0.0042, boughs: 21, bough: 1.15, lights: 560, step: 0.34, keep: 0.5, shake: 0.13, droop: 0.014,
      shape: (t) => 0.4 + 0.68 * Math.sin(Math.PI * (0.12 + 0.72 * t)) - 0.3 * t ** 3, gap: 0.27, thin: 0.018, angle: 0.6, hang: 1.15, size: 0.8, lean: 0.9, bark: { round: 1, flare: 0.35, knots: 0 },
    },
    s.of.birch, rich, 71 + n * 4,
  );

const apple = (s: Sprays, rich: Rich, n: number): Plant => {
  const plant = spreading(
    {
      tall: n ? 4.5 : 5, half: n ? 2.5 : 2.3, low: n ? 1.15 : 1.35, fork: n ? 0.8 : 1.05, trunk: n ? 0.115 : 0.105, tip: 0.005, boughs: 10, bough: 1.05, lights: 330, step: 0.24, keep: 0.35, shake: 0.3, droop: 0.003,
      shape: (t) => 0.8 + 0.25 * Math.sin(Math.PI * (0.15 + 0.7 * t)) - 0.4 * t ** 3, gap: 0.24, thin: 0.016, angle: 0.95, hang: 0.02, size: 0.86, lean: 0.5, bark: { round: 1, flare: 0.3, knots: 1 },
    },
    s.of.apple, rich, 41 + n * 3,
  );
  const r = dice(90 + n);
  // flowers open all over the outside, apples hang inside of the skin
  const outer = plant.cards.filter(() => r() < 0.6);
  for (const c of outer) plant.cards.push({ ...c, at: plus(c.at, plant.bulge(c.at), 0.06), spray: s.of.bloom[0], part: PART.bloom, random: r() });
  for (const c of plant.cards) if (c.part === PART.card && r() < 0.17) plant.fruit.push(plus(plus(c.at, c.to, 0.25 + 0.5 * r()), UP, -0.07));
  return plant;
};

/** Points along an arc that starts one way and gives in to another. */
function arc(from: V3, way: V3, long: number, n: number, pull: V3, much: number, r: () => number, shake: number): V3[] {
  const p = [from];
  let d = unit(way);
  for (let i = 0; i < n; i++) {
    d = shaken(unit(plus(d, pull, much / n)), shake, r);
    p.push(plus(p[i], d, long / n));
  }
  return p;
}
const taper = (n: number, from: number, to: number, k = 1) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * (i / n) ** k);

/** Pyramidal poplar: dozens of branches that hug the trunk. */
function poplar(s: Sprays, rich: Rich, no: number): Plant {
  const r = dice(57 + no * 9);
  const [tall, half, low] = no ? [21.5, 1.75, 1.5] : [24.5, 1.95, 1.9];
  const all: Limb[] = [];
  const N = 16;
  const stem = Array.from({ length: N + 1 }, (_, i): V3 => [0.12 * Math.sin(i * 0.9 + no) * (i / N), 0.12 * Math.cos(i * 0.7) * (i / N), ((tall - 0.6) * i) / N]);
  all.push({ p: stem, r: taper(N, no ? 0.27 : 0.3, 0.012, 0.85) });
  const on = (z: number): V3 => {
    const t = Math.min((z / (tall - 0.6)) * N, N - 0.001);
    return across(stem[Math.floor(t)], stem[Math.floor(t) + 1], t % 1);
  };
  const shape = (t: number) => half * (0.42 + 0.72 * Math.sin(Math.PI * Math.min(0.12 + t * 0.72, 1))) * (1 - t) ** 0.42 * 1.12;
  const cards: Card[] = [];
  const bulge = (p: V3): V3 => {
    const c = on(p[2]);
    // tongues of a flame: folds that run upwards
    const a = Math.atan2(p[1] - c[1], p[0] - c[0]);
    const fold = 0.55 * Math.sin(a * 5 + p[2] * 0.9 + no * 2);
    return unit([p[0] - c[0] - Math.sin(a) * fold, p[1] - c[1] + Math.cos(a) * fold, 0.3]);
  };
  const count = 74;
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5 * r()) / count) ** 1.06;
    const z = low + (tall - low - 1.6) * t;
    const a = i * 2.39996 + 0.5 * r();
    const wide = shape(t) * (0.72 + 0.4 * r());
    const long = Math.min(wide * (2.1 + 0.9 * r()), tall - z);
    const out: V3 = [Math.cos(a), Math.sin(a), 0];
    const p = arc(on(z), plus(out, UP, 0.75), long, 5, UP, 2.4, r, 0.05);
    const limb = { p, r: taper(5, 0.022 + 0.02 * (1 - t), 0.006) };
    all.push(limb);
    along(limb, 0.34 * rich.gap, 1, 0.45 + 0.3 * r(), (at, way, left) => {
      const face = shaken(plus(out, UP, 0.1), 0.8, r);
      const to = shaken(plus(plus(way, UP, 0.5), out, 0.25), 0.3, r);
      cards.push(hang(at, to, face, s.of.poplar[Math.floor(r() * 2)], rich.size * (0.78 + 0.35 * r()) * (left < 0.6 ? 0.8 : 1), 0.7, r));
    });
  }
  for (let k = 0; k < 5; k++) cards.push(hang(on(tall - 1.5 + 0.2 * k), shaken(UP, 0.12, r), shaken([1, 0, 0], 1, r), s.of.poplar[k % 2], 0.8, 1, r));
  return { limbs: all, cards, fruit: [], bulge, bark: { round: 2, flare: 0.5, knots: 0 } };
}

/** The spruce of the Tien Shan: hardly wider than a poplar, and its branches start at the ground. */
function spruce(s: Sprays, rich: Rich, no: number): Plant {
  const r = dice(83 + no * 6);
  const [tall, half] = no ? [15.5, 2] : [19.5, 2.2];
  const all: Limb[] = [{ p: Array.from({ length: 9 }, (_, i): V3 => [0, 0, ((tall - 0.25) * i) / 8]), r: taper(8, no ? 0.17 : 0.2, 0.012) }];
  const cards: Card[] = [];
  const shape = (t: number) => half * (1 - t ** 1.7) ** 0.95 * (0.82 + 0.3 * Math.sin(Math.PI * Math.min(0.15 + t * 1.6, 1)));
  const pick = () => s.of.spruce[Math.floor(r() * 2)];
  let ring = 0;
  for (let z = 0.3; z < tall - 0.5; z += 0.25 * rich.gap * (0.8 + 0.4 * r()) * (1.15 - 0.5 * (z / tall)), ring++) {
    const t = z / tall;
    const n = t > 0.88 ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (r() - 0.5)) / n) * 2 * Math.PI + ring * 2.1;
      // the tip is thin: twigs of this year, short and steep
      const young = Math.max((t - 0.8) / 0.2, 0);
      const long = Math.max(shape(t) * (0.66 + 0.5 * r()), 0.3 - 0.14 * young);
      const out: V3 = [Math.cos(a), Math.sin(a), 0];
      // young ones at the top rise, old ones sink under their own weight, the lowest until they lie on the ground
      const rise = Math.max(0.8 * t ** 1.8 - 0.38 + 0.2 * (r() - 0.5) + 0.7 * young, (0.25 - z) / long);
      const way = unit(plus(out, UP, rise));
      const spray = pick();
      const at: V3 = [out[0] * 0.05, out[1] * 0.05, z];
      const side = unit(cross(way, UP));
      cards.push({ ...hang(at, way, unit(plus(unit(cross(side, way)), side, (r() - 0.5) * 0.6)), spray, Math.max(long / spray.tall, 0.36 - 0.18 * young), 0.35, r), fold: 0.16 + 0.12 * r() });
      // twigs that hang from it like a curtain, near the trunk and farther out in turn
      if (t < 0.88 && (i + ring) % 2) {
        const p = plus(at, way, long * (ring % 3 ? 0.42 + 0.3 * r() : 0.16 + 0.1 * r()));
        cards.push(hang(p, plus(plus([0, 0, 0], UP, -1), out, 0.45), shaken(out, 0.4, r), pick(), rich.size * (0.4 + 0.22 * r()) * Math.min(0.45 + long / 2.2, 1.1, p[2] * 1.2), 0.6, r));
      }
    }
  }
  // short ones around the trunk: nobody sees the wood through them
  for (let z = 0.7, k = 0; z < tall * 0.85; z += 0.13 * rich.gap, k++) {
    const a = k * 2.4 + 0.5 * r(), out: V3 = [Math.cos(a), Math.sin(a), 0];
    cards.push(hang(plus([0, 0, z], out, 0.2 + 0.14 * r()), plus([0, 0, -1], out, 0.3 + 0.3 * r()), shaken(out, 0.3, r), pick(), rich.size * (0.34 + 0.14 * r()), 0.2, r));
  }
  for (let k = 0; k < 4; k++) cards.push(hang([0, 0, tall - 0.75 + 0.12 * k], shaken(plus(UP, [Math.cos(k * 1.6), Math.sin(k * 1.6), 0], 0.16), 0.05, r), shaken([Math.cos(k * 1.6), Math.sin(k * 1.6), 0], 0.2, r), s.of.spruce[k % 2], 0.36 - 0.04 * k, 0.5, r));
  // every storey is brighter at its rim
  const bulge = (p: V3): V3 => unit([p[0], p[1], 0.55]);
  return { limbs: all, cards, fruit: [], bulge, bark: { round: 1, flare: 0.3, knots: 0 } };
}

// ------------------------------------------------------------ triangles

/** How much of the sky every card sees, from the leaves that stand in the way: 0..1. */
function skyOver(cards: Card[], tall: number, half: number): (p: V3) => number {
  const CELL = Math.max(tall / 16, half / 6, 0.3);
  const [nx, nz] = [Math.ceil((half * 2) / CELL) + 2, Math.ceil(tall / CELL) + 2];
  const full = new Float32Array(nx * nx * nz);
  const cell = (p: V3) => {
    const [i, j, k] = [Math.floor(p[0] / CELL + nx / 2), Math.floor(p[1] / CELL + nx / 2), Math.floor(p[2] / CELL)];
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= nx || k >= nz ? -1 : (k * nx + j) * nx + i;
  };
  for (const c of cards) {
    const k = cell(plus(c.at, c.to, 0.5));
    if (k >= 0) full[k] += Math.hypot(...c.to) * Math.hypot(...c.wide) * 0.2;
  }
  const ways: [V3, number][] = [[UP, 0.32], ...[0, 1, 2, 3].map((i): [V3, number] => [unit([Math.cos(i * 1.5708 + 0.4), Math.sin(i * 1.5708 + 0.4), 0.55]), 0.17])];
  return (p) => {
    let sum = 0;
    for (const [d, share] of ways) {
      let thick = 0;
      for (let s = 0.7; s < 9; s++) {
        const k = cell(plus(p, d, s * CELL));
        if (k < 0) break;
        thick += full[k];
      }
      sum += share * Math.exp((-thick / (CELL * CELL)) * 0.85);
    }
    return sum;
  };
}

function build(plant: Plant, species: number, rich: Rich): Grown {
  const { limbs: all, cards, fruit, bulge, bark } = plant;
  const place: number[] = [];
  const face: number[] = [];
  const run: number[] = [];
  const more: number[] = [];
  const index: number[] = [];
  const shade: number[] = [];
  let n = 0;
  let [tall, half] = [0, 0];
  for (const c of cards) {
    const end = plus(c.at, c.to);
    tall = Math.max(tall, c.at[2], end[2]);
    half = Math.max(half, Math.hypot(end[0], end[1]));
  }
  const sky = skyOver(cards, tall, half);
  const vertex = (p: V3, d: V3, part: number, u: number, v: number, random: number, light: number, give: number, end: number) => {
    place.push(p[0], p[1], p[2]);
    face.push(Math.round(d[0] * 127), Math.round(d[1] * 127), Math.round(d[2] * 127), part);
    run.push(u, v);
    more.push(Math.round(random * 255), Math.round(Math.min(light, 1) * 255), Math.round(give * 255), Math.round(end * 255));
    return n++;
  };

  // ---- wood
  const r = dice(species * 31 + 5);
  const knots = Array.from({ length: bark.knots }, (_, i) => ({ z: 1.5 + 0.9 * i + 0.8 * r(), a: r() * 6.28, big: 0.05 + 0.06 * r() }));
  all.forEach((whole, l) => {
    const limb = l ? straight(whole, 0.04) : whole;
    const { p } = limb;
    const thick = limb.r;
    let run_ = 0;
    // tubes as long as the round side can be seen, strips after that
    let last = 0;
    if (thick[0] > 0.05) {
      const sides = Math.max(Math.round((l ? 5 + thick[0] * 14 : 11) * rich.sides), 4);
      let e = unit(cross(unit(plus(p[1], p[0], -1)), [0.31, 0.95, 0.02]));
      const rings: number[] = [];
      // the foot spreads into the roots: more rings there
      const path: { p: V3; r: number }[] = [];
      p.forEach((q, i) => {
        if (!l && !i) for (const z of [-0.35, 0, 0.12, 0.35]) path.push({ p: [q[0], q[1], z], r: thick[0] });
        else if (i === 0 || path[path.length - 1].r > 0.045) path.push({ p: q, r: thick[i] });
      });
      last = path.length - (l ? 0 : 3) - 1;
      path.forEach(({ p: q, r: R }, i) => {
        const [a, b] = [path[Math.max(i - 1, 0)].p, path[Math.min(i + 1, path.length - 1)].p];
        const d = unit(plus(b, a, -1));
        e = unit(plus(e, d, -dot(e, d)));
        const f = cross(d, e);
        if (i) run_ += apart(q, path[i - 1].p);
        const light = Math.max(sky(q), 0.25);
        const first = n;
        for (let k = 0; k <= sides; k++) {
          const w = ((k % sides) / sides) * 2 * Math.PI;
          let fat = R;
          if (!l) {
            const high = Math.max(q[2], 0);
            fat *= 1 + bark.flare * Math.exp(-high / 0.22) * (1 + 0.45 * Math.cos(w * 3 + species) * Math.exp(-high / 0.4) + 0.3 * Math.cos(w * 5 + 1.7)) + 0.05 * Math.cos(w * 2 + q[2]);
            for (const s of knots) fat += R * s.big * 2 * Math.exp(-(((q[2] - s.z) / 0.45) ** 2) - ((Math.atan2(Math.sin(w - s.a), Math.cos(w - s.a)) / 0.8) ** 2));
          }
          const out: V3 = plus([e[0] * Math.cos(w), e[1] * Math.cos(w), e[2] * Math.cos(w)], f, Math.sin(w));
          vertex(plus(q, out, fat), out, PART.tube, (k / sides) * (l ? 1 : bark.round), run_, Math.min(R * 2, 1), light, Math.min(q[2] / 40, 0.2), 0);
        }
        rings.push(first);
        if (i) {
          for (let k = 0; k < sides; k++) {
            const [a0, b0] = [rings[i - 1] + k, first + k];
            for (const list of [index, shade]) list.push(a0, a0 + 1, b0 + 1, a0, b0 + 1, b0);
          }
        }
      });
    }
    if (last >= p.length - 1) return;
    const strong = thick[last] > 0.012;
    let before = -1;
    for (let i = last; i < p.length; i++) {
      const [a, b] = [p[Math.max(i - 1, 0)], p[Math.min(i + 1, p.length - 1)]];
      const d = unit(plus(b, a, -1));
      if (i > last) run_ += apart(p[i], p[i - 1]);
      const light = Math.max(sky(p[i]), 0.25);
      const give = Math.min(0.01 / thick[i], 1) * 0.8;
      const first = vertex(p[i], d, PART.strip, -thick[i], run_, 0, light, give, 0);
      vertex(p[i], d, PART.strip, thick[i], run_, 0, light, give, 0);
      if (before >= 0) for (const list of strong ? [index, shade] : [index]) list.push(before, before + 1, first + 1, before, first + 1, first);
      before = first;
    }
  });

  // ---- leaves
  let [sum, out, up, weight] = [0, 0, 0, 0];
  cards.forEach((c, k) => {
    const middle = plus(c.at, c.to, 0.5);
    const light = sky(middle);
    const d = bulge(middle);
    const wide = Math.hypot(...c.wide);
    const [u0, v0, u1, v1] = c.spray.box;
    const first = n;
    const down = unit(cross(c.wide, c.to));
    const sink = (down[2] > 0 ? -1 : 1) * c.fold * wide;
    for (const y of [0, 1]) {
      for (const x of c.fold ? [0, 0.5, 1] : [0, 1]) {
        vertex(plus(plus(plus(c.at, c.wide, x - 0.5), c.to, y), down, x === 0.5 ? 0 : sink), d, c.part, u0 + (u1 - u0) * x, y ? v1 : v0, c.random, light, c.give * (0.45 + 0.55 * y), y);
      }
    }
    const row = c.fold ? 3 : 2;
    for (const list of c.part === PART.card && (k % 2 === 0 || species === 4) ? [index, shade] : [index]) {
      for (let i = first; i < first + row - 1; i++) list.push(i, i + 1, i + row + 1, i, i + row + 1, i + row);
    }
    if (c.part === PART.card) {
      weight++;
      sum += middle[2];
    }
  });
  const centre = sum / (weight || 1);
  for (const c of cards) {
    const m = plus(c.at, c.to, 0.5);
    out += m[0] * m[0] + m[1] * m[1];
    up += (m[2] - centre) ** 2;
  }
  // a ball with the same spread would be so large
  const egg: Grown['egg'] = [centre, Math.sqrt((out / cards.length) * 2.5) + 0.35, Math.sqrt((up / cards.length) * 5) + 0.35];
  for (const q of fruit) {
    const light = sky(q);
    const first = n;
    for (let i = 0; i < 4; i++) vertex(q, bulge(q), PART.fruit, (i & 1) * 2 - 1, (i >> 1) * 2 - 1, r(), light, 0.6, 0);
    index.push(first, first + 1, first + 3, first, first + 3, first + 2);
  }
  return { species, tall, half, egg, place: Float32Array.from(place), face: Int8Array.from(face), run: Float32Array.from(run), more: Uint8Array.from(more), index: Uint32Array.from(index), shade: Uint32Array.from(shade) };
}

const KINDS: [SprayKind, (s: Sprays, rich: Rich, no: number) => Plant][] = [['elm', elm], ['poplar', poplar], ['oak', oak], ['birch', birch], ['spruce', spruce], ['apple', apple]];
/** Different shapes of one species; mirrored, turned and stretched they make a whole street. */
export const SHAPES = 2;

/** Shape `no` of a species, by the numbers in SPECIES (trees.ts). */
export function grow(species: number, no: number, pictures: Sprays, phone: boolean): Grown {
  const rich: Rich = phone ? { gap: 1.9, size: 1.35, sides: 0.7 } : { gap: 1, size: 1, sides: 1 };
  return build(KINDS[species][1](pictures, rich, no), species, rich);
}
