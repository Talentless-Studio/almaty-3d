/**
 * Whoever is hidden in the city and moves about: where they are, when they are there and when
 * somebody has met them. What is said about them is in content/wonders.json, how they look in
 * folk-guests.ts, beasts.ts, wonder-things.ts and treats.ts.
 */
import type { PerspectiveCamera } from 'three';
import type { City } from '../city/city.ts';
import type { When } from '../city/climate.ts';
import { suits, type Wonder } from '../eggs.ts';
import { BEASTS, Beasts } from './beasts.ts';
import { PERSON } from './folk.ts';
import { type Guest, GUESTS } from './folk-guests.ts';
import { cabinAt, FLOOR, KOK_TOBE, type Lifts, type Rope } from './lifts.ts';
import type { Shadows } from './shadows.ts';
import { Things } from './things.ts';
import { Pacer, Trail } from './trail.ts';
import { Treats } from './treats.ts';
import { turned } from './walk.ts';
import type { Sight } from './watch.ts';
import { lifted, PROPS, sayran, type Spot, SWIM, WONDER_KINDS } from './wonder-things.ts';

const RAD = Math.PI / 180;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(Math.max(v, lo), hi);
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

/** What they have to know about the city. */
export interface Land {
  height: (x: number, y: number) => number;
  room: (x: number, y: number) => number;
  roof: (x: number, y: number) => number;
  /** the people on the pavements, PERSON numbers each */
  crowd?: { list: ArrayLike<number>; count: number };
}
export interface Eye {
  x: number;
  y: number;
  z: number;
  /** radians clockwise from north */
  turn: number;
}
/** What is drawn of them in one picture. */
interface Cast {
  guests: number[];
  beasts: number[];
  props: Record<string, number[]>;
}
type Kind = (typeof BEASTS)[number];

export interface Actor {
  /** its feet, and where it looks */
  readonly at: Spot;
  /** whoever it leads */
  readonly also?: Spot;
  /** how one looks at it: `from` is counted from where it goes when `goes` is set, else from north */
  readonly sight: Omit<Sight, 'at'>;
  readonly goes?: boolean;
  /** how near one has to come, metres */
  readonly reach: number;
  /** nobody sees it from farther away */
  readonly range: number;
  /** somebody has come into the neighbourhood: it may begin where they will meet it */
  wake?(eye: Eye): void;
  /** nobody is there any more */
  rest?(): void;
  /** false = right now there is nothing of it to see: under the water, or not yet out of the dark */
  there?(): boolean;
  step?(dt: number, eye: Eye, shown: boolean): void;
  draw(to: Cast, t: number, eye: Eye): void;
}

const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const guest = (to: Cast, who: Guest, { x, y, z, turn }: Spot, gone = 0, speed = 0, size = 1) => void to.guests.push(x, y, z, turn, size, 10 + GUESTS.indexOf(who), gone, speed);
const beast = (to: Cast, who: Kind, { x, y, z, turn }: Spot, gone = 0, speed = 0, pose = 0, dice = 0.5, size = 1) => void to.beasts.push(x, y, z, turn, size, BEASTS.indexOf(who), gone, speed, pose, dice);
/** Turns to whoever comes near, not at once. */
const greet = (at: Spot, eye: Eye, dt: number, home: number, near = 15) => {
  const want = far(at, eye) < near ? Math.atan2(eye.x - at.x, eye.y - at.y) : home;
  at.turn += turned(at.turn / RAD, want / RAD) * RAD * soft(dt, 2.2);
};
/** Room among the people as well: nobody runs into anybody. */
const between = ({ room, crowd }: Land) => (x: number, y: number) => {
  let least = room(x, y);
  for (let k = 0; crowd && k < crowd.count * PERSON; k += PERSON) least = Math.min(least, Math.hypot(crowd.list[k] - x, crowd.list[k + 1] - y) - 0.1);
  return least;
};
const ring = (x: number, y: number, wide: number, tall = wide, n = 20) => Array.from({ length: n }, (_, i) => [x + wide * Math.sin((i / n) * 2 * Math.PI), y + tall * Math.cos((i / n) * 2 * Math.PI)]).flat();

// ------------------------------------------------------------ who they are

/** The last tram went along Shevchenko street. Where the rails end it is gone, and comes back. */
const LINE = [467, 969, 188, 942, 118, 935, 48, 927, -92, 913, -239, 900, -809, 847, -943, 835];
function tram({ height }: Land): Actor {
  const trail = new Trail(LINE);
  const it = new Pacer(trail, 7.2, 3, trail.long * 0.4);
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  return {
    at, goes: true, reach: 45, range: 900,
    sight: { middle: 1.9, from: 20, far: 14.5, high: 2.2, sway: 8, least: 5, wide: 12 },
    wake(eye) {
      const { s } = trail.beside(eye.x, eye.y);
      const way = s > trail.long / 2 ? 1 : -1;
      it.from(clamp(s - way * 170, 1, trail.long - 1), way);
    },
    step(dt) {
      it.step(dt);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
    },
    there: () => Math.min(it.s, trail.long - it.s) > 14,
    draw(to, t, eye) {
      const much = clamp(Math.min(it.s, trail.long - it.s) / 40);
      Object.assign(to.props, PROPS.tram(at, t, it.gone, clamp(1.2 - far(at, eye) / 50), much * much * (3 - 2 * much)));
    },
  };
}

function saiga(land: Land): Actor {
  const { height } = land;
  const room = between(land);
  const trail = new Trail([8, 2674, -390, 2633]);
  const it = new Pacer(trail, 9, 2.5, 60);
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  return {
    at, goes: true, reach: 32, range: 420,
    sight: { middle: 0.75, from: 48, far: 5.6, high: 1.35, sway: 24, least: 2.5 },
    wake(eye) {
      const { s } = trail.beside(eye.x, eye.y);
      const way = s > trail.long / 2 ? 1 : -1;
      it.from(clamp(s - way * 110, 1, trail.long - 1), way);
    },
    step(dt) {
      it.step(dt, room, 0.7);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
    },
    draw: (to) => beast(to, 'saiga', at, it.gone, it.speed),
  };
}

/** One of the two that take turns on the column. */
function golden(land: Land): Actor {
  const { height } = land;
  const room = between(land);
  const it = new Pacer(new Trail(ring(-7, 62, 27), true), 0.85, 0, 60);
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  return {
    at, goes: true, reach: 20, range: 300,
    sight: { middle: 1.2, from: 24, far: 4.4, high: 1.5, sway: 16, least: 1.8 },
    step(dt) {
      it.step(dt, room);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
    },
    draw: (to) => guest(to, 'golden', at, it.gone, it.speed),
  };
}

/** Rides along with whoever takes the cable car to Kok-Tobe. To be shown it gets a cabin of its own. */
function ram(_: Land, lifts: Lifts | null): Actor {
  const rope: Rope | undefined = lifts?.ropes.find((r) => KOK_TOBE.test(r.names.ru));
  const at = { x: 1098, y: 483, z: 900, turn: 0 };
  let lent = false;
  const sit = () => {
    const taken = lifts?.taken;
    if (!rope || taken?.rope !== rope) return false;
    const { x, y, z, heading } = cabinAt(rope, lifts!.where(rope, taken.cabin));
    // on the bench at the back, its nose out of the window
    const h = heading * RAD;
    Object.assign(at, { x: x - Math.sin(h) * 0.93, y: y - Math.cos(h) * 0.93, z: z - FLOOR + 0.45, turn: h + Math.PI / 2 });
    return true;
  };
  return {
    at, goes: true, reach: 3, range: 1e9,
    sight: { middle: 0.7, from: 64, far: 4, high: 1.25, sway: 20, least: 2 },
    rest() {
      if (lent && lifts) lifts.taken = null;
      lent = false;
    },
    step(_dt, _eye, shown) {
      if (shown && rope && lifts && !lifts.taken) {
        // the one that goes up and has the whole city behind it
        const loop = 2 * rope.length;
        const count = Math.round(loop / rope.gap);
        const place = (i: number) => Math.abs(lifts.where(rope, i) - rope.length * 0.42);
        const cabin = Array.from({ length: count }, (_x, i) => i).reduce((a, b) => (place(b) < place(a) ? b : a));
        lifts.taken = { rope, cabin };
        lent = true;
      } else if (!shown) this.rest!();
      sit();
    },
    there: sit,
    draw(to, t) {
      if (sit()) beast(to, 'ram', { ...at, turn: at.turn + 0.12 * Math.sin(t * 0.4) }, 0, 0, 0, 0.5);
    },
  };
}

function yurt({ height }: Land): Actor {
  const at = { x: 2468, y: -742, z: height(2468, -742), turn: 0 };
  // its door is open to the north-east, with light inside
  return { at, reach: 24, range: 200, sight: { middle: 2.1, from: 34, far: 14, high: 1.9, sway: 14, least: 8.5, wide: 9 }, step: () => void (at.z = height(at.x, at.y)), draw() {} };
}

/** Round and round over the Square, and once in every round down on it, on its hind legs. */
function tulpar({ height }: Land): Actor {
  const trail = new Trail(ring(2, 16, 46, 32, 40), true);
  const { long } = trail;
  const at = { x: 2, y: 48, z: 0, turn: 0 };
  /** metres along the ring to where nothing stands in its way, seconds that it stays there */
  const [HERE, STAY] = [16, 6.5];
  let [s, gone, speed, time, pose, stood, led] = [HERE + 60, 0, 11, 0, 0, 0, false];
  return {
    at, goes: true, reach: 120, range: 900,
    sight: { middle: 1.4, from: -60, far: 9.5, high: 0.9, sway: 26, least: 4, wide: 5 },
    rest: () => void (led = false),
    step(dt, _eye, shown) {
      // whoever is led there sees it come down
      if (shown && !led) [s, speed, pose, stood, led] = [HERE - 52, 11, 0, 0, true];
      time += dt;
      // metres to go, and metres since it was there
      const [left, past] = [(((HERE - s) % long) + long) % long, (((s - HERE) % long) + long) % long];
      const stays = stood < STAY && (left < 0.6 || past < 3);
      if (stays) stood += dt;
      else if (past > 40 && left > 60) stood = 0;
      // 0 in the air, 1 on the ground
      const down = stood < STAY ? clamp(1 - (left - 5) / 34) : clamp(1 - (past - 2) / 30);
      speed += ((stays ? 0 : stood < STAY ? clamp(left * 0.6 + 0.7, 0, 11) : 4 + 7 * (1 - down)) - speed) * soft(dt, stays ? 8 : 2.4);
      pose += ((stays && stood > 0.5 && stood < STAY - 0.7 ? 1 : 0) - pose) * soft(dt, 3);
      s += speed * dt;
      gone += speed * dt;
      const p = trail.at(s);
      const soar = 12 + 4 * Math.sin(time * 0.35);
      Object.assign(at, { x: p.x, y: p.y, z: height(p.x, p.y) + soar * (1 - down * down * (3 - 2 * down)) });
      at.turn += turned(at.turn / RAD, p.turn / RAD) * RAD * soft(dt, 3);
    },
    draw: (to) => beast(to, 'tulpar', at, gone, speed < 0.3 ? 0 : speed, pose),
  };
}

/** Whoever comes near is fed. */
function apa({ height }: Land, _: Lifts | null, treats: () => Treats): Actor {
  const at = { x: 45, y: 1002, z: 0, turn: Math.PI };
  let fed = 0;
  return {
    at, reach: 11, range: 220,
    sight: { middle: 1.15, from: 180, far: 3.7, high: 1.5, sway: 16, least: 1.9 },
    step(dt, eye, shown) {
      at.z = height(at.x, at.y);
      greet(at, eye, dt, Math.PI);
      fed -= dt;
      if (fed > 0 || !(far(at, eye) < 6.5 || (shown && far(at, eye) < 12))) return;
      treats().baursaks(7);
      fed = 16;
    },
    draw: (to) => guest(to, 'apa', at),
  };
}

/** Along the east wall of the Green Bazaar and back beside the trees: a way that both of them fit through. */
const BAZAAR = [844.6, 2835.6, 845.9, 2835.8, 847.4, 2835.8, 847.7, 2835.7, 847.8, 2835.4, 847.6, 2833, 847.8, 2828.7, 847.8, 2826, 847.6, 2824.8, 846.8, 2822.3, 846.6, 2820.5, 846.6, 2801.8, 846.9, 2791.8, 847.3, 2790, 848.3, 2787, 848.6, 2785.3, 848.6, 2768.3, 848.4, 2766.3, 848.1, 2765.7, 847.4, 2765.5, 846.1, 2765.6, 844.7, 2766, 843.9, 2766.5, 843.5, 2767, 843.3, 2767.6, 843.1, 2768.5, 843.1, 2801.8, 842.6, 2807.3, 842.6, 2817.3, 842.7, 2819.3, 843.4, 2821.8, 843.5, 2823, 843.6, 2833.5, 843.7, 2834.6, 844, 2835.2];
/** The donkey goes where he has gone. */
function aldar({ height }: Land): Actor {
  const trail = new Trail(BAZAAR, true);
  const it = new Pacer(trail, 0.95, 0, 30);
  const donkey = { x: 0, y: 0, z: 0, turn: 0 };
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  return {
    at, also: donkey, goes: true, reach: 16, range: 260,
    sight: { middle: 1.05, from: 52, far: 5.2, high: 1.55, sway: 22, least: 2.4 },
    step(dt) {
      it.step(dt);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
      const p = trail.at(it.s - 1.75);
      Object.assign(donkey, { x: p.x, y: p.y, z: height(p.x, p.y) });
      donkey.turn += turned(donkey.turn / RAD, p.turn / RAD) * RAD * soft(dt, 3);
    },
    draw(to) {
      guest(to, 'aldar', at, it.gone, it.speed);
      beast(to, 'donkey', donkey, it.gone, it.speed);
    },
  };
}

/** Always a little ahead, however fast somebody runs after him, and gone where the alley ends. */
function black(land: Land): Actor {
  const { height } = land;
  const room = between(land);
  const trail = new Trail([362, 591, 348, 756, 347, 775, 331, 945, 328, 970, 296, 1321, 294, 1342, 277, 1512]);
  const it = new Pacer(trail, 1.35, 1e9, trail.long * 0.32);
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  let [was, closing] = [Infinity, 0];
  return {
    at, goes: true, reach: 48, range: 200,
    sight: { middle: 1.25, from: 180, far: 6.4, high: 1.75, sway: 9, least: 4 },
    wake(eye) {
      const { s } = trail.beside(eye.x, eye.y);
      const way = Math.cos(eye.turn - trail.at(s).turn) >= 0 ? 1 : -1;
      it.from(clamp(s + way * 34, 1, trail.long - 1), way);
      was = Infinity;
    },
    step(dt, eye, shown) {
      const d = far(at, eye);
      if (dt > 0 && was < Infinity) closing += (clamp((was - d) / dt, 0, 14) - closing) * soft(dt, 3);
      was = d;
      const pressed = shown ? 0 : clamp((26 - d) / 14);
      it.pace = 1.35 + pressed * (closing + it.speed - 1.35 + 0.4 * pressed);
      it.pace = clamp(it.pace, 1.35, 9);
      it.step(dt, room, 0.75);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
    },
    there: () => it.s > 0.5 && it.s < trail.long - 0.5,
    draw(to) {
      if (this.there!()) guest(to, 'black', at, it.gone, it.speed);
    },
  };
}

/** Looks up and down the street for his rocket. */
function cosmonaut({ height }: Land): Actor {
  const at = { x: -1426, y: 177, z: 0, turn: -1.2 };
  let time = 0;
  return {
    at, reach: 15, range: 220,
    sight: { middle: 1.15, from: 292, far: 4.3, high: 1.4, sway: 18, least: 1.9 },
    step(dt, eye) {
      time += dt;
      at.z = height(at.x, at.y);
      greet(at, eye, dt, -1.17 + 0.6 * Math.sin(time * 0.35) * Math.abs(Math.sin(time * 0.17)), 9);
    },
    draw: (to) => guest(to, 'cosmonaut', at),
  };
}

/** Sits where the stairs up the dam of Medeu end. Whoever comes too near sees it walk away along the crest, and come back later. */
function leopard({ height }: Land): Actor {
  const trail = new Trail([9499.5, -9682, 9512, -9676, 9530, -9678, 9552, -9673, 9580, -9671]);
  const it = new Pacer(trail, 0);
  const at = { x: it.x, y: it.y, z: 0, turn: 0.05 };
  const home = 0.05;
  let [pose, away] = [1, 0];
  return {
    at, reach: 24, range: 320,
    sight: { middle: 0.55, from: 168, far: 4.4, high: 1.3, sway: 26, least: 2.2 },
    step(dt, eye, shown) {
      const d = far(at, eye);
      if (!shown && d < 7.5) away = 16;
      else away -= dt;
      const goes = away > 0;
      if (goes || it.s > 0.3) pose += (0 - pose) * soft(dt, 3.5);
      else pose += (1 - pose) * soft(dt, 1.6);
      it.way = goes ? 1 : -1;
      it.pace = pose > 0.12 ? 0 : goes ? (d < 14 ? 3.4 : 1.5) : 1.3;
      it.step(dt);
      if (!goes && it.s < 0.3) {
        it.s = 0;
        it.speed = 0;
        greet(at, eye, dt, home, 40);
      } else at.turn += turned(at.turn / RAD, it.turn / RAD) * RAD * soft(dt, 3);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y) });
    },
    there: () => it.s < trail.long - 0.5,
    draw(to) {
      if (this.there!()) beast(to, 'leopard', at, it.gone, it.speed < 0.1 ? 0 : it.speed, pose < 0.03 ? 0 : pose);
    },
  };
}

function yeti({ height }: Land): Actor {
  const at = { x: 13520, y: -13900, z: 0, turn: 0.6 };
  return {
    at, reach: 40, range: 500,
    sight: { middle: 1.35, from: 34, far: 5.6, high: 1.6, sway: 22, least: 2.4 },
    step(dt, eye) {
      at.z = height(at.x, at.y);
      greet(at, eye, dt, 0.6, 60);
    },
    draw: (to) => guest(to, 'yeti', at, 0, 0, 1.35),
  };
}

/** Comes down from the stars when somebody is there. The ram that was to show them the way is still in the light. */
function saucer({ height }: Land): Actor {
  const at = { x: 2118, y: -20064, z: 0, turn: 0 };
  let much = 0;
  return {
    at, reach: 170, range: 5000,
    sight: { middle: 9.5, from: 20, far: 30, high: 2.2, sway: 26, least: 14, wide: 17 },
    rest: () => void (much = 0),
    step(dt, eye) {
      at.z = height(at.x, at.y);
      if (far(at, eye) < 900) much = Math.min(much + dt / 5, 1);
    },
    there: () => much > 0.4,
    draw(to, t, eye) {
      const near = clamp(1.25 - far(at, eye) / 90);
      Object.assign(to.props, PROPS.saucer(at, t, 0, near, much));
      if (much > 0.95) beast(to, 'ram', lifted(at, t), 0, 0, 0, 0.5, 1.4);
    },
  };
}

/** Along the promenade of lake Sayran, under the water and up again. */
function monster(): Actor {
  const trail = new Trail(SWIM, true);
  // it begins where the sun is on it, with trees behind
  const it = new Pacer(trail, 1.9, 0, trail.long * 0.27);
  const at: Spot = { x: it.x, y: it.y, z: sayran(it.x, it.y), turn: it.turn, water: sayran };
  let [time, much] = [0, 0];
  return {
    at, goes: true, reach: 100, range: 1200,
    sight: { middle: 1.5, from: 40, far: 13, high: 2.4, sway: 26, least: 7, wide: 8 },
    wake: (eye) => it.from(trail.beside(eye.x, eye.y).s - 60),
    rest: () => void ([time, much] = [0, 0]),
    step(dt, _eye, shown) {
      time += dt;
      // 34 seconds up, 9 seconds nobody has seen anything
      const up = shown || time % 43 < 34;
      much = clamp(much + (up ? dt : -dt) / 2.6);
      it.step(dt);
      Object.assign(at, { x: it.x, y: it.y, z: sayran(it.x, it.y), turn: it.turn });
    },
    there: () => much > 0.4,
    draw(to, t, eye) {
      if (much > 0.01) Object.assign(to.props, PROPS.monster(at, t, it.gone, clamp(1.2 - far(at, eye) / 160), much * much * (3 - 2 * much)));
    },
  };
}

/** Five of them in a row, the white one first. */
function caravan({ height, room }: Land): Actor {
  const trail = new Trail(ring(-6325, 10880, 92, 150, 36), true);
  const it = new Pacer(trail, 1.05, 0, 40);
  const at = { x: it.x, y: it.y, z: 0, turn: it.turn };
  const others = [1, 2, 3, 4].map(() => ({ x: 0, y: 0, z: 0, turn: NaN }));
  return {
    at, goes: true, reach: 70, range: 700,
    sight: { middle: 1.35, from: -38, far: 10.5, high: 1.9, sway: 20, least: 4, wide: 9 },
    wake: (eye) => it.from(trail.beside(eye.x, eye.y).s - 30),
    step(dt) {
      it.step(dt, room);
      Object.assign(at, { x: it.x, y: it.y, z: height(it.x, it.y), turn: it.turn });
      others.forEach((c, i) => {
        const p = trail.at(it.s - 4.3 * (i + 1), 0.25 * Math.sin(i * 2.1));
        Object.assign(c, { x: p.x, y: p.y, z: height(p.x, p.y) });
        c.turn = Number.isNaN(c.turn) ? p.turn : c.turn + turned(c.turn / RAD, p.turn / RAD) * RAD * soft(dt, 2);
      });
    },
    draw(to) {
      beast(to, 'camel', at, it.gone, it.speed, 0, 0.1);
      others.forEach((c, i) => beast(to, 'camel', c, it.gone + i * 0.7, it.speed, 0, 0.3 + i * 0.17, [1, 0.96, 1.03, 0.72][i]));
    },
  };
}

/** Over the Square, for whoever has said the word. */
function salute({ height }: Land, _: Lifts | null, treats: () => Treats): Actor {
  const at = { x: 8, y: -62, z: height(8, -62), turn: 0 };
  /** seconds: the first rocket rises when whoever comes down can look up */
  const FIRST = 1.2;
  let wait = FIRST;
  return {
    at, reach: 0, range: 3000,
    sight: { middle: 92, from: 2.5, far: 236, high: 5, sway: 5, least: 90 },
    rest: () => void (wait = FIRST),
    step(dt, _eye, shown) {
      at.z = height(at.x, at.y);
      if (shown) wait -= dt;
      if (!shown || wait > 0) return;
      treats().salute(at.x, at.y, 40);
      wait = 40;
    },
    draw() {},
  };
}

const ROLES: Record<string, (land: Land, lifts: Lifts | null, treats: () => Treats) => Actor> = { tram, saiga, golden, ram, yurt, tulpar, apa, aldar, black, cosmonaut, bars: leopard, yeti, saucer, monster, caravan, salute };

/** For the tests as well: they go through the real city without anybody to draw them. */
export function engage(wonders: Wonder[], land: Land, lifts: Lifts | null, treats: () => Treats): Map<string, Actor> {
  return new Map(wonders.filter((w) => ROLES[w.id]).map((w) => [w.id, ROLES[w.id](land, lifts, treats)]));
}

// ------------------------------------------------------------ all of them

interface Stage extends Land {
  uniforms: Record<string, { value: unknown }>;
  shadows: Shadows;
  life: { guests: number[]; crowd: NonNullable<Land['crowd']> };
}

export class Wonders {
  /** the ones that a guide shows: they are there at any time, see show() */
  shown: string[] = [];
  readonly treats: () => Treats;
  private actors: Map<string, Actor>;
  private wonders: Wonder[];
  private stage: Stage;
  private beasts: Beasts;
  private props: Things;
  private made: Treats | null = null;
  private awake = new Set<string>();
  private time = 0;
  private eye: Eye = { x: 1e9, y: 0, z: 0, turn: 0 };

  constructor(city: City, stage: Stage, wonders: Wonder[], lifts: Lifts | null, phone: boolean) {
    [this.stage, this.wonders] = [stage, wonders];
    this.treats = () => (this.made ??= new Treats(city, stage.uniforms, phone ? 2600 : 6000));
    this.beasts = new Beasts(city, stage.uniforms);
    this.props = new Things(city, stage.shadows, stage.uniforms, WONDER_KINDS, true);
    this.treats();
    this.actors = engage(wonders, { height: (x, y) => stage.height(x, y), room: (x, y) => stage.room(x, y), roof: (x, y) => stage.roof(x, y), crowd: stage.life.crowd }, lifts, this.treats);
  }

  /** `comes` = where somebody will stand who is still on the way down: what waits for them begins near to that place. */
  step(dt: number, camera: PerspectiveCamera, sky: When, comes?: { x: number; y: number; heading: number }): void {
    const { eye, awake, shown, stage } = this;
    const e = camera.matrixWorld.elements;
    Object.assign(eye, comes ? { x: comes.x, y: comes.y, z: stage.height(comes.x, comes.y) + 1.7, turn: comes.heading * RAD } : { x: camera.position.x, y: camera.position.y, z: camera.position.z, turn: Math.atan2(-e[8], -e[9]) });
    const slow = Math.min(dt, 0.1);
    this.time += slow;
    const cast: Cast = { guests: [], beasts: [], props: {} };
    for (const w of this.wonders) {
      const a = this.actors.get(w.id);
      if (!a) continue;
      const mine = shown.includes(w.id);
      const there = (mine || suits(w.when, sky)) && (mine || far(a.at, eye) < a.range);
      if (!there) {
        if (awake.delete(w.id)) a.rest?.();
        continue;
      }
      if (!awake.has(w.id)) {
        awake.add(w.id);
        if (!mine) a.wake?.(eye);
      }
      a.step?.(slow, eye, mine);
      a.draw(cast, this.time, eye);
      [w.x, w.y] = [a.at.x, a.at.y];
    }
    stage.life.guests = cast.guests;
    this.beasts.draw(Float32Array.from(cast.beasts), cast.beasts.length / 10);
    this.props.show(Object.fromEntries(Object.entries(cast.props).map(([k, v]) => [k, Float32Array.from(v)])));
    this.props.update(camera);
    this.made?.update(camera, slow);
  }

  hide(): void {
    for (const id of this.awake) this.actors.get(id)!.rest?.();
    this.awake.clear();
    this.stage.life.guests = [];
    this.beasts.draw(new Float32Array(0), 0);
    this.props.clear();
    this.made?.clear();
  }

  /** Somebody is led there: it is in its place before they come. */
  show(ids: string[]): void {
    this.shown = ids;
    for (const id of ids) this.actors.get(id)?.step?.(0, this.eye, true);
  }

  /** How somebody is shown it. */
  sight(id: string): Sight {
    const a = this.actors.get(id)!;
    return { ...a.sight, at: () => ({ x: a.at.x, y: a.at.y, z: a.at.z, ...(a.goes && { turn: a.at.turn }) }) };
  }

  /** From how far one still hears what is said about it. */
  reach(id: string): number {
    return this.actors.get(id)?.reach ?? 0;
  }

  /** Whoever somebody has come close to and has in the picture, the nearest first. */
  met(camera: PerspectiveCamera): Wonder | null {
    const { eye } = this;
    const { x, y, z } = camera.position;
    const m = camera.matrixWorld.elements;
    const wide = Math.tan((camera.fov * RAD) / 2);
    let [best, least]: [Wonder | null, number] = [null, Infinity];
    for (const w of this.wonders) {
      const a = this.actors.get(w.id);
      if (!a?.reach || !this.here(w.id, a)) continue;
      const [dx, dy, dz] = [a.at.x - x, a.at.y - y, a.at.z + a.sight.middle - z];
      const d = Math.hypot(dx, dy, dz);
      if (d > a.reach || d >= least) continue;
      const [right, up, deep] = [0, 4, 8].map((k) => m[k] * dx + m[k + 1] * dy + m[k + 2] * dz);
      const ahead = -deep;
      if (ahead < 0.2 || Math.abs(up) > ahead * wide * 0.95 || Math.abs(right) > ahead * wide * camera.aspect * 0.92) continue;
      if (this.hidden(eye, dx, dy, dz, d)) continue;
      [best, least] = [w, d];
    }
    return best;
  }

  /** A house stands between them. */
  private hidden(eye: Eye, dx: number, dy: number, dz: number, d: number): boolean {
    const { stage } = this;
    for (let k = 3; k < d - 2; k += 3) {
      const [x, y, z] = [eye.x + (dx * k) / d, eye.y + (dy * k) / d, eye.z + (dz * k) / d];
      const high = z - stage.height(x, y);
      if (high < -0.5 || stage.roof(x, y) > high + 0.5) return true;
    }
    return false;
  }

  private here(id: string, a: Actor | undefined): boolean {
    return !!a?.reach && this.awake.has(id) && (a.there?.() ?? true);
  }

  /** Those that are there right now, the nearest first. */
  around(reach: number): { wonder: Wonder; d: number }[] {
    const { eye } = this;
    return this.wonders
      .filter((w) => this.here(w.id, this.actors.get(w.id)))
      .map((wonder) => ({ wonder, d: far(wonder, eye) }))
      .filter(({ d }) => d < reach)
      .sort((a, b) => a.d - b.d);
  }
}
