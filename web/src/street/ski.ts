/**
 * Down the runs of Shymbulak. The mountain pulls, the edges of the skis hold, and somebody only
 * decides where they point: across the slope to be slow, straight down to be fast.
 */
import { type PerspectiveCamera, Vector4 } from 'three';
import type { City } from '../city/city.ts';
import type { Names } from '../search.ts';
import type { Hands } from './hands.ts';
import { type Made, model, OWN } from './models-parts.ts';
import type { Mold, Point } from './mold.ts';
import type { Shadows } from './shadows.ts';
import { type Kind, Things } from './things.ts';
import { lens, look, type Mover, type Stand, turned } from './walk.ts';

const RAD = Math.PI / 180;
const G = 9.8;
/** Metres around somebody on skis that have to be free. */
const BODY = 0.42;
/** Nobody pushes with the poles faster than that, metres a second. */
const POLES = 4.6;
/** Uphill they step sideways. */
const CLIMB = 1.1;
/** Snow rubs: combed, deep; without any snow a ski does not slide at all. As shares of the weight. */
const [FIRM, DEEP, BARE] = [0.045, 0.1, 0.75];
/** The air: standing up, in a crouch. */
const [TALL, SMALL] = [0.0085, 0.0038];
/** Half of a run, metres. */
export const RUN = 15;

export interface Run {
  names: [ru: string, kk: string, en: string];
  /** 0 unknown, 1 for beginners … 4 for experts */
  hard: number;
  lit: boolean;
  /** x, y… from the top to the bottom */
  points: number[];
}

export interface Slope {
  height: (x: number, y: number) => number;
  /** metres to the next thing in the way */
  room: (x: number, y: number) => number;
  /** what lies there: a combed run, deep snow, none */
  snow: (x: number, y: number) => 'firm' | 'deep' | 'none';
}

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** The nearest run: metres to its middle line, and where it goes from there, degrees. */
export function runAt(runs: readonly Run[], x: number, y: number): { run: Run; far: number; heading: number } | null {
  let best: { run: Run; far: number; heading: number } | null = null;
  for (const run of runs) {
    const p = run.points;
    for (let i = 2; i < p.length; i += 2) {
      const [dx, dy] = [p[i] - p[i - 2], p[i + 1] - p[i - 1]];
      const t = clamp(((x - p[i - 2]) * dx + (y - p[i - 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const far = Math.hypot(x - p[i - 2] - dx * t, y - p[i - 1] - dy * t);
      if (!best || far < best.far) best = { run, far, heading: (Math.atan2(dx, dy) / RAD + 360) % 360 };
    }
  }
  return best;
}
/** The place on a run so many metres from its top. */
export function placeOn({ points: p }: Run, metres: number): { x: number; y: number; heading: number } {
  for (let i = 2, left = metres; ; i += 2) {
    const [dx, dy] = [p[i] - p[i - 2], p[i + 1] - p[i - 1]];
    const d = Math.hypot(dx, dy) || 1;
    if (left <= d || i + 2 >= p.length) return { x: p[i - 2] + (dx * left) / d, y: p[i - 1] + (dy * left) / d, heading: (Math.atan2(dx, dy) / RAD + 360) % 360 };
    left -= d;
  }
}
export const namesOf = ({ names: [ru, kk, en] }: Run): Names | null => (ru ? { ru, kk: kk || ru, en: en || ru } : null);
export const lengthOf = ({ points: p }: Run): number => p.reduce((sum, _, i) => (i > 1 && !(i & 1) ? sum + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) : sum), 0);

export class Ski implements Mover {
  /** where somebody is and where they look; the skis have a direction of their own */
  at: Stand = { x: 0, y: 0, heading: 0, pitch: -8 };
  heading = 0;
  /** 0..1: how hard the edges work, for the sound of them */
  edge = 0;
  /** they have hit something, or come down after a jump; metres a second */
  onHit = (_v: number) => {};
  private v = { x: 0, y: 0, z: 0 };
  private z = 0;
  private turn = 0;
  private crouch = 0;
  private bank = 0;
  /** seconds until somebody who fell stands again */
  private fallen = 0;
  /** nobody slides away before they have pushed for the first time */
  private held = true;
  private air = false;
  private aside = { heading: 0, pitch: 0, since: 9 };
  private hands: Hands;
  private slope: Slope;
  private calm: boolean;

  constructor(hands: Hands, slope: Slope, calm: boolean) {
    [this.hands, this.slope, this.calm] = [hands, slope, calm];
  }

  get moving(): boolean {
    return this.hands.busy || this.speed > 0.04 || this.air || this.fallen > 0 || Math.abs(turned(this.at.heading, this.heading + this.aside.heading)) > 0.3;
  }

  /** Metres a second. */
  get speed(): number {
    return Math.hypot(this.v.x, this.v.y);
  }

  /** Metres over the snow: somebody is in the air. */
  get lift(): number {
    return this.air ? Math.max(this.z - this.slope.height(this.at.x, this.at.y), 0) : 0;
  }

  /** Metres over the sea, and which way the skis point: for those who draw them. */
  get feet(): { x: number; y: number; z: number; heading: number } {
    return { x: this.at.x, y: this.at.y, z: this.z, heading: this.heading };
  }

  start(to: { x: number; y: number; heading: number }): void {
    this.heading = to.heading;
    Object.assign(this.at, { x: to.x, y: to.y, heading: to.heading });
    this.v = { x: 0, y: 0, z: 0 };
    this.z = this.slope.height(to.x, to.y);
    this.turn = this.crouch = this.bank = this.edge = this.fallen = 0;
    this.held = true;
    this.air = false;
    this.aside = { heading: 0, pitch: 0, since: 9 };
  }

  jump(): void {
    if (this.air || this.fallen > 0) return;
    this.air = true;
    this.v.z = this.climb() + 3.4;
  }

  /** How fast the ground rises under them. */
  private climb(): number {
    const [east, north] = this.lean();
    return east * this.v.x + north * this.v.y;
  }
  /** How the ground rises to the east and to the north. */
  private lean(): [number, number] {
    const { height } = this.slope;
    const { x, y } = this.at;
    return [(height(x + 1, y) - height(x - 1, y)) / 2, (height(x, y + 1) - height(x, y - 1)) / 2];
  }

  step(dt: number): void {
    const { at, hands, v, aside, slope } = this;
    const { stick } = hands;
    this.fallen = Math.max(this.fallen - dt, 0);
    const up = this.fallen > 0 ? 0 : clamp(stick.y * 1.2 + Number(hands.has('KeyW', 'ArrowUp')) - Number(hands.has('KeyS', 'ArrowDown')), -1, 1);
    const right = this.fallen > 0 ? 0 : clamp(stick.x * 1.15 + Number(hands.has('KeyD', 'ArrowRight', 'KeyE')) - Number(hands.has('KeyA', 'ArrowLeft', 'KeyQ')), -1, 1);
    if (up > 0.15) this.held = false;
    const before = this.speed;

    // ---- they point the skis; the faster they are, the wider the bend
    const most = before < 1.5 ? 105 : Math.max(125 / Math.sqrt(before), 34);
    this.turn += (right * most * (this.air ? 0.35 : 1) - this.turn) * (1 - Math.exp(-dt * (right ? 5 : 8)));
    this.heading = (((this.heading + this.turn * dt) % 360) + 360) % 360;
    const [sin, cos] = [Math.sin(this.heading * RAD), Math.cos(this.heading * RAD)];
    const [east, north] = this.lean();
    const rise = east * sin + north * cos;
    const snow = slope.snow(at.x, at.y);

    let bite = 0;
    if (!this.air) {
      let along = v.x * sin + v.y * cos;
      let across = v.x * cos - v.y * sin;
      // edges: what goes sideways turns into speed along the skis, a little of it is lost
      const slid = across * Math.exp(-dt * 5.5);
      along = Math.sign(along || 1) * Math.sqrt(along * along + (across * across - slid * slid) * 0.86);
      bite = clamp(Math.abs(across) / 2.6, 0, 1);
      across = slid;

      const flat = 1 + east * east + north * north;
      let pull = (-G * rise) / flat;
      if (up > 0) {
        if (along < POLES) pull += 3.4 * up * (1 - Math.max(along, 0) / POLES);
        // the first steps of somebody who goes up again
        if (along < CLIMB && rise > 0) pull = Math.max(pull, (CLIMB * up - along) * 5);
      }
      const rub = snow === 'firm' ? FIRM : snow === 'deep' ? DEEP : BARE;
      const crouched = up > 0 && along > POLES;
      const plough = up < 0 ? -up * 5.2 : 0;
      if (plough) bite = Math.max(bite, plough * 0.13 * clamp(along / 4, 0, 1));
      let next = along + pull * dt;
      const brake = (rub * G + plough) * dt + (crouched ? SMALL : TALL) * next * next * dt;
      next = Math.abs(next) <= brake ? 0 : next - Math.sign(next) * brake;
      // whoever has stopped with the plough stands until the next push
      if (up < 0 && Math.abs(next) < 0.35) this.held = true;
      if (this.held) next = up < 0 && Math.abs(next) > 0.35 ? next : 0;
      if (this.held && !next) across = 0;
      [v.x, v.y] = [sin * next + cos * across, cos * next - sin * across];
      this.crouch += ((crouched ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 4));
    }
    this.edge += (bite - this.edge) * (1 - Math.exp(-dt * 10));

    // ---- in pieces short enough not to jump over a tree
    const way = this.speed * dt;
    const n = Math.max(Math.ceil(way / 0.2), 1);
    const climb = this.climb();
    for (let i = 0; i < n; i++) if (!this.slide((v.x * dt) / n, (v.y * dt) / n)) break;
    const floor = slope.height(at.x, at.y);
    if (this.air) {
      v.z -= G * dt;
      this.z += v.z * dt;
      if (this.z <= floor) {
        const hard = this.climb() - v.z;
        this.air = false;
        this.z = floor;
        if (hard > 2.2) this.onHit(hard * 0.6);
      }
    } else {
      // over an edge of the slope they fly on
      const free = this.z + climb * dt - (G * dt * dt) / 2;
      if (this.speed > 7 && free > floor + 0.02) {
        this.air = true;
        v.z = climb;
        this.z = free;
      } else this.z = floor;
    }

    // ---- eyes: wherever they are dragged, and back to the way down after a while
    const drag = hands.look();
    if (drag.x || drag.y) aside.since = 0;
    else aside.since += dt;
    aside.heading = clamp(aside.heading - drag.x, -170, 170);
    aside.pitch = clamp(aside.pitch + drag.y, -40, 60);
    if (aside.since > 1.6 && this.speed > 1.5) {
      const back = Math.exp(-dt * 2);
      aside.heading *= back;
      aside.pitch *= back;
    }
    at.heading = (((at.heading + turned(at.heading, this.heading + aside.heading) * (1 - Math.exp(-dt * (aside.since < 0.3 ? 30 : 6)))) % 360) + 360) % 360;
    at.pitch += (clamp(-6 + (Math.atan(rise) / RAD) * 0.72, -26, 10) + aside.pitch - at.pitch) * (1 - Math.exp(-dt * (aside.since < 0.3 ? 30 : 4)));
    const tilt = this.calm ? 0 : this.fallen > 0 ? 38 * Math.min(this.fallen, 1) : clamp((this.speed * this.turn * RAD) / G, -0.5, 0.5) * 24;
    this.bank += (tilt - this.bank) * (1 - Math.exp(-dt * 6));
  }

  /** One small piece of the way; false = something was in it. */
  private slide(dx: number, dy: number): boolean {
    const { at, v } = this;
    const { room } = this.slope;
    const [x, y] = [at.x + dx, at.y + dy];
    const left = room(x, y);
    if (left >= BODY || left > room(at.x, at.y)) {
      [at.x, at.y] = [x, y];
      return true;
    }
    const e = 0.35;
    const [gx, gy] = [room(x + e, y) - room(x - e, y), room(x, y + e) - room(x, y - e)];
    const g = Math.hypot(gx, gy) || 1;
    const into = -(v.x * gx + v.y * gy) / g;
    if (into > 5) {
      // a tree is stronger
      this.onHit(into);
      this.fallen = 1.7;
      this.v = { x: 0, y: 0, z: 0 };
      this.held = true;
      return false;
    }
    // along it, and a little away from it
    if (into > 0) {
      v.x = (v.x + (gx / g) * into) * 0.9;
      v.y = (v.y + (gy / g) * into) * 0.9;
    }
    const out = Math.min(BODY - left, 0.15) + 0.01;
    const [px, py] = [at.x + (gx / g) * out, at.y + (gy / g) * out];
    if (room(px, py) >= room(at.x, at.y)) [at.x, at.y] = [px, py];
    return true;
  }

  place(c: PerspectiveCamera): void {
    const { at, slope, calm, fallen } = this;
    // a step behind the boots: the tips of the skis can be seen
    const [bx, by] = [at.x - Math.sin(at.heading * RAD) * 1.1, at.y - Math.cos(at.heading * RAD) * 1.1];
    const low = calm ? 0 : 0.34 * this.crouch + 0.95 * Math.min(fallen, 1);
    const z = this.z + (slope.height(bx, by) - slope.height(at.x, at.y)) * 0.6 + 1.72 - low;
    look(c, bx, by, z, at.heading, at.pitch, this.bank);
    lens(c, this.hands.zoom, calm ? 0 : clamp((this.speed - 4) * 0.75, 0, 15));
  }
}

// ------------------------------------------------------------ what one sees of them

const EDGE: Made = ['steel', [0.32, 0.33, 0.34]];
const BINDING: Made = ['steel', [0.03, 0.03, 0.034]];
/** One ski: narrow under the boot, wide at the tip, and the tip looks up. */
function board(m: Mold, x: number): void {
  const plan: [y: number, half: number, z: number][] = [[-0.72, 0.043, 0.035], [-0.66, 0.056, 0.022], [-0.1, 0.038, 0.03], [0.62, 0.05, 0.022], [0.98, 0.062, 0.028], [1.12, 0.06, 0.05], [1.22, 0.048, 0.088], [1.29, 0.026, 0.13], [1.31, 0.004, 0.146]];
  const [stuff, tone, own] = OWN;
  for (let i = 1; i < plan.length; i++) {
    const [[y0, w0, z0], [y1, w1, z1]] = [plan[i - 1], plan[i]];
    const long = Math.hypot(y1 - y0, z1 - z0);
    const n: Point = [0, -(z1 - z0) / long, (y1 - y0) / long];
    m.quad([x - w0, y0, z0], [x + w0, y0, z0], [x + w1, y1, z1], [x - w1, y1, z1], n, [0, y0, 2 * w0, y1], stuff, tone, own);
    for (const s of [-1, 1]) {
      const a: Point = [x + s * w0, y0, z0];
      const b: Point = [x + s * w1, y1, z1];
      const [p, q]: [Point, Point] = [[a[0], a[1], a[2] - 0.018], [b[0], b[1], b[2] - 0.018]];
      if (s > 0) m.quad(p, q, b, a, [1, 0, 0], [0, 0, long, 0.018], ...EDGE);
      else m.quad(q, p, a, b, [-1, 0, 0], [0, 0, long, 0.018], ...EDGE);
    }
  }
  for (const [y, long] of [[0.2, 0.12], [-0.16, 0.14]]) {
    const [a, b, z] = [y - long / 2, y + long / 2, 0.075];
    m.quad([x - 0.035, a, z], [x + 0.035, a, z], [x + 0.035, b, z], [x - 0.035, b, z], [0, 0, 1], [0, 0, 0.07, long], ...BINDING);
    m.quad([x + 0.035, b, 0.03], [x - 0.035, b, 0.03], [x - 0.035, b, z], [x + 0.035, b, z], [0, 1, 0], [0, 0, 0.07, 0.045], ...BINDING);
  }
}
const COATS: [number, number, number][] = [[0.62, 0.03, 0.022], [0.012, 0.19, 0.42], [0.68, 0.36, 0.01], [0.02, 0.27, 0.16]];
const pair: Kind = {
  models: [model((m) => [-0.17, 0.17].forEach((x) => board(m, x)), null, 40, 60)],
  colour: (tone) => COATS[Math.min(Math.floor(tone * COATS.length), COATS.length - 1)],
};

/** The pair of skis under somebody's feet. */
export class Pair {
  private things: Things;
  private tone = Math.random();
  private slant: [east: number, north: number] = [0, 0];
  private surface: (x: number, y: number) => number;

  constructor(city: City, shadows: Shadows, uniforms: Record<string, { value: unknown }>, surface: (x: number, y: number) => number) {
    this.surface = surface;
    // they slide: whatever falls on them does not stay, so for them it never snows
    this.things = new Things(city, shadows, { ...uniforms, uGrass: { value: new Vector4(0, 0, 0, 1e5) } }, { pair: { ...pair, leans: () => this.slant } }, true);
  }

  show(ski: Ski | null, camera: PerspectiveCamera): void {
    const list: number[] = [];
    if (ski) {
      const { x, y, z, heading } = ski.feet;
      const [sin, cos] = [Math.sin(heading * RAD), Math.cos(heading * RAD)];
      const at = (far: number, right: number) => this.surface(x + sin * far + cos * right, y + cos * far - sin * right);
      // a board does not bend: from end to end on the snow as it is drawn, over every hollow in between
      const along = (at(1, 0) - at(-0.7, 0)) / 1.7;
      const across = (at(0, 0.3) - at(0, -0.3)) / 0.6;
      this.slant = [along * sin + across * cos, along * cos - across * sin];
      const over = ski.lift > 0 ? 0 : Math.max(...[-0.7, -0.35, 0, 0.35, 0.7, 1].flatMap((far) => [-0.2, 0.2].map((right) => at(far, right) - z - along * far - across * right)));
      list.push(x, y, z + over + 0.02, heading * RAD, 1, this.tone, 0, 0);
    }
    this.things.show({ pair: Float32Array.from(list) });
    this.things.update(camera);
  }
}
