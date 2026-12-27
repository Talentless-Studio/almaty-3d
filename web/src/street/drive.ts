/** Somebody at the wheel: a car with two axles that holds the road, scrapes along walls and feels the hills of the city. */
import type { PerspectiveCamera } from 'three';
import type { Hands } from './hands.ts';
import type { Car } from './traffic.ts';
import { type Vehicle, VEHICLES } from './vehicles.ts';
import { type Ground, lens, look, type Mover, type Stand, turned } from './walk.ts';

const RAD = Math.PI / 180;
/** Metres a second: about a hundred kilometres an hour, and backwards. A bus is slower, a kick scooter much slower. */
const [FAST, BACK] = [27, 4.5];
const fastest = ({ wide, length }: Vehicle) => (wide < 0.7 ? 8 : length > 7 ? 19 : FAST);
/** what a visitor may drive; a trolleybus would need wires */
const PARK = VEHICLES.filter((v) => v.name !== 'trolleybus');
/** What the tyres hold in a bend, metres a second squared. */
const GRIP = 6.8;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** What others on the road have to know about somebody who stands or drives there. */
export interface Obstacle {
  x: number;
  y: number;
  /** its way, metres a second */
  vx: number;
  vy: number;
  /** half its length and half its width */
  long: number;
  half: number;
}

export class Drive implements Mover {
  /** where the car is and where its driver looks */
  at: Stand = { x: 0, y: 0, heading: 180, pitch: 0 };
  /** the car stands somewhere, with or without a driver */
  there = false;
  kind: Vehicle = VEHICLES[0];
  tone = 0.4;
  /** where its nose points, degrees */
  heading = 180;
  /** metres a second, less than nothing backwards */
  speed = 0;
  braking = false;
  /** 0..1: how hard the engine works, for its sound */
  effort = 0;
  /** something has been hit; how hard, metres a second */
  onHit = (_v: number) => {};
  private steer = 0;
  private aside = { heading: 0, pitch: 0, since: 9 };
  private hands: Hands;
  private ground: Ground;
  private others: () => readonly Car[];
  private calm: boolean;

  constructor(hands: Hands, ground: Ground, others: () => readonly Car[], calm: boolean) {
    [this.hands, this.ground, this.others, this.calm] = [hands, ground, others, calm];
  }

  get moving(): boolean {
    return this.hands.busy || Math.abs(this.speed) > 0.05;
  }

  get obstacle(): Obstacle {
    const { at, heading, speed, kind } = this;
    return { x: at.x, y: at.y, vx: Math.sin(heading * RAD) * speed, vy: Math.cos(heading * RAD) * speed, long: kind.length / 2, half: kind.wide / 2 };
  }

  start(to: { x: number; y: number; heading: number }): void {
    this.there = true;
    this.heading = to.heading;
    this.speed = this.steer = this.effort = 0;
    this.aside = { heading: 0, pitch: 0, since: 9 };
    Object.assign(this.at, { x: to.x, y: to.y, heading: to.heading, pitch: -5 });
  }

  /** The next car in the yard. */
  change(): void {
    this.kind = PARK[(PARK.indexOf(this.kind) + 1) % PARK.length];
    this.tone = (this.tone + 0.618) % 1;
  }

  /** Metres from a point to the car, for those who walk around it. */
  room(x: number, y: number): number {
    if (!this.there) return 4;
    const { at, heading, kind } = this;
    const [s, c] = [Math.sin(heading * RAD), Math.cos(heading * RAD)];
    const [dx, dy] = [x - at.x, y - at.y];
    const [ahead, right] = [Math.abs(dx * s + dy * c) - kind.length / 2, Math.abs(dx * c - dy * s) - kind.wide / 2];
    return Math.min(Math.hypot(Math.max(ahead, 0), Math.max(right, 0)) + Math.min(Math.max(ahead, right), 0), 4);
  }

  step(dt: number): void {
    const { at, hands, aside, kind } = this;
    const { stick } = hands;
    const gas = clamp(stick.y * 1.25 + Number(hands.has('KeyW', 'ArrowUp')) - Number(hands.has('KeyS', 'ArrowDown')), -1, 1);
    const right = clamp(stick.x + Number(hands.has('KeyD', 'ArrowRight')) - Number(hands.has('KeyA', 'ArrowLeft')), -1, 1);
    const hold = hands.has('Space');

    // ---- engine, brakes, hills
    const [sin, cos] = [Math.sin(this.heading * RAD), Math.cos(this.heading * RAD)];
    const rise = (this.ground.height(at.x + sin * 2, at.y + cos * 2) - this.ground.height(at.x - sin * 2, at.y - cos * 2)) / 4;
    const v = this.speed;
    let a = -0.35 * Math.sign(v) - 0.0022 * v * Math.abs(v) - 5 * rise;
    this.braking = hold;
    if (gas > 0) {
      if (v < -0.2) [a, this.braking] = [a + 8, true];
      else a += 4.4 * gas * (1 - (v / fastest(kind)) ** 2) + 5 * Math.max(rise, 0);
    } else if (gas < 0) {
      if (v > 0.2) [a, this.braking] = [a + 8.5 * gas, true];
      else a += v > -BACK ? 3 * gas : 0;
    }
    if (hold) a -= 9 * Math.sign(v);
    let next = v + a * dt;
    // brakes do not drive backwards, and a car that nobody drives stands
    if ((hold || (gas < 0 && v > 0.2)) && next * v < 0) next = 0;
    if (!gas && Math.abs(next) < 0.4) next = 0;
    this.speed = next;
    this.effort += ((gas > 0 ? gas : 0) - this.effort) * (1 - Math.exp(-dt * 5));

    // ---- the wheel turns less the faster one goes
    const most = Math.min(34 * RAD, Math.atan((GRIP * kind.base) / Math.max(next * next, 0.01)));
    this.steer += (right * most - this.steer) * (1 - Math.exp(-dt * (right ? 5 : 8)));
    const way = next * dt;
    const n = Math.max(Math.ceil(Math.abs(way) / 0.25), 1);
    for (let i = 0; i < n; i++) this.roll(way / n);

    // ---- eyes: wherever they are dragged, and back to the road after a while
    const drag = hands.look();
    if (drag.x || drag.y) aside.since = 0;
    else aside.since += dt;
    aside.heading = clamp(aside.heading - drag.x, -180, 180);
    aside.pitch = clamp(aside.pitch + drag.y, -28, 55);
    if (aside.since > 1.4 && Math.abs(next) > 1) {
      const back = Math.exp(-dt * 2.2);
      aside.heading *= back;
      aside.pitch *= back;
    }
    const behind = this.speed < -0.5 && gas < 0 && aside.since > 1.4 ? 0 : aside.heading;
    const want = this.heading + behind;
    at.heading = (((at.heading + turned(at.heading, want) * (1 - Math.exp(-dt * (aside.since < 0.3 ? 30 : 5)))) % 360) + 360) % 360;
    at.pitch += (-4 + aside.pitch + clamp(Math.atan(rise) / RAD, -14, 14) * 0.7 - at.pitch) * (1 - Math.exp(-dt * 6));
  }

  /** The rear axle follows the front one. */
  private roll(way: number): void {
    const { at, kind } = this;
    const half = kind.base / 2;
    let h = this.heading * RAD;
    const [rx, ry] = [at.x - Math.sin(h) * half + Math.sin(h) * way, at.y - Math.cos(h) * half + Math.cos(h) * way];
    h += (way / kind.base) * Math.tan(this.steer);
    this.heading = (((h / RAD) % 360) + 360) % 360;
    at.x = rx + Math.sin(h) * half;
    at.y = ry + Math.cos(h) * half;
    this.hit();
  }

  /** Out of walls and out of other cars. Circles along the car feel where they are: three, or more if it is a bus. */
  private hit(): void {
    const { at, kind, ground } = this;
    const radius = kind.wide / 2 + 0.1;
    const reach = kind.length / 2 - radius;
    const [s, c] = [Math.sin(this.heading * RAD), Math.cos(this.heading * RAD)];
    let [px, py, spin] = [0, 0, 0];
    const push = (off: number, nx: number, ny: number, deep: number) => {
      px += nx * deep;
      py += ny * deep;
      // clockwise: a push to the right at the nose
      spin += ((nx * c - ny * s) * deep * off) / (reach * reach + 1.2);
    };
    const pairs = Math.max(Math.ceil(reach / (2 * radius)), 1);
    for (let i = pairs; i >= -pairs; i--) {
      const off = (reach * i) / pairs;
      const [x, y] = [at.x + s * off, at.y + c * off];
      const left = ground.room(x, y);
      if (left < radius) {
        const e = 0.5;
        const [gx, gy] = [ground.room(x + e, y) - ground.room(x - e, y), ground.room(x, y + e) - ground.room(x, y - e)];
        const g = Math.hypot(gx, gy);
        if (g > 1e-3) push(off, gx / g, gy / g, radius - left);
      }
      for (const o of this.others()) {
        if (Math.abs(o.x - x) > 9 || Math.abs(o.y - y) > 9) continue;
        const [mx, my] = [(o.x + o.bx) / 2, (o.y + o.by) / 2];
        const long = Math.hypot(o.x - o.bx, o.y - o.by) || 1;
        const [ox, oy] = [(o.x - o.bx) / long, (o.y - o.by) / long];
        const theirs = o.kind.length / 2 - o.kind.wide / 2;
        for (const k of [theirs, 0, -theirs]) {
          const [dx, dy] = [x - mx - ox * k, y - my - oy * k];
          const d = Math.hypot(dx, dy) || 1;
          const deep = radius + o.kind.wide / 2 - d;
          if (deep > 0) push(off, dx / d, dy / d, deep);
        }
      }
    }
    const deep = Math.hypot(px, py);
    if (deep < 1e-4) return;
    const [nx, ny] = [px / deep, py / deep];
    at.x += nx * Math.min(deep, 0.6);
    at.y += ny * Math.min(deep, 0.6);
    this.heading += clamp(spin / RAD, -4, 4);
    // what went into the wall is gone, what went along it stays, scraping
    const into = -(nx * s + ny * c) * Math.sign(this.speed);
    if (into <= 0) return;
    if (Math.abs(this.speed) * into > 1.5) this.onHit(Math.abs(this.speed) * into);
    this.speed *= Math.max(1 - into * into * 1.05, -0.08) * 0.995;
  }

  place(c: PerspectiveCamera): void {
    const { at, kind, ground, speed } = this;
    const [h, p] = [at.heading * RAD, clamp(at.pitch, -60, 40) * RAD];
    const floor = ground.height(at.x, at.y);
    const eye = floor + kind.tall * 0.5 + 1.15;
    // the camera on a string behind the car; a wall makes it shorter
    let far = kind.length * 0.5 + 4.3 + clamp(speed, 0, 30) * 0.045;
    const at_ = (d: number) => [at.x - Math.sin(h) * d, at.y - Math.cos(h) * d] as const;
    for (let d = 2.5; d < far; d += 0.4) {
      if (ground.room(...at_(d)) < 0.35) {
        far = Math.max(d - 0.4, 2.2);
        break;
      }
    }
    const [x, y] = at_(far);
    const z = Math.max(eye - Math.sin(p) * far * 0.9, ground.height(x, y) + 0.6);
    look(c, x, y, z, at.heading, at.pitch);
    lens(c, this.hands.zoom, this.calm ? 0 : clamp(speed * 0.35, 0, 9));
  }
}
