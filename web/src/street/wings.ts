/** A golden eagle over the city: it glides, it beats its wings when it climbs, and it never flies into a house. */
import type { PerspectiveCamera } from 'three';
import type { Hands } from './hands.ts';
import { lens, look, type Mover, type Stand, turned } from './walk.ts';

const RAD = Math.PI / 180;
/** Metres a second: the slowest it holds in the air, the fastest it falls. */
const [SLOW, FAST] = [8, 55];
/** It starts to beat its wings below this. */
const EASY = 14.5;
/** Off the ground it goes up steeply until the tops of the trees are below: metres, metres a second. */
const TOPS = 27;
const LEAP = 7;
const LIMIT = { x: [-26000, 36000], y: [-27500, 30000], z: 5600 } as const;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export interface Sky {
  /** the ground over the sea */
  height: (x: number, y: number) => number;
  /** what stands there, metres over the ground */
  roof: (x: number, y: number) => number;
}

export class Wings implements Mover {
  /** where it is and where it wants to go */
  at: Stand = { x: 0, y: 0, heading: 180, pitch: 0 };
  z = 0;
  speed = EASY;
  /** where the body points; it follows a little later */
  readonly body = { heading: 180, pitch: 0, bank: 0 };
  /** 0..1 through one stroke, and how strong the strokes are */
  beat = 0;
  effort = 0;
  /** 1 while it climbs off the ground by itself */
  private leap = 0;
  readonly moving = true;
  private hands: Hands;
  private sky: Sky;
  private calm: boolean;

  constructor(hands: Hands, sky: Sky, calm: boolean) {
    [this.hands, this.sky, this.calm] = [hands, sky, calm];
  }

  /** Metres over the ground. */
  get over(): number {
    return this.z - this.sky.height(this.at.x, this.at.y);
  }

  /** Off the ground, or `over` metres above it when somebody comes by a link. */
  start(at: Stand, over = 1.6): void {
    this.leap = over < 20 ? 1 : 0;
    // eyes on the street that falls away under them
    Object.assign(this.at, at, { pitch: clamp(at.pitch, this.leap ? 3 : -30, this.leap ? 8 : 30) });
    this.z = this.sky.height(at.x, at.y) + over;
    this.speed = this.leap ? SLOW : EASY;
    Object.assign(this.body, { heading: at.heading, pitch: this.leap * 18, bank: 0 });
    this.effort = 1;
  }

  step(dt: number): void {
    const { at, body, hands, sky } = this;
    const drag = hands.look();
    const right = clamp(hands.stick.x + Number(hands.has('KeyD', 'ArrowRight', 'KeyE')) - Number(hands.has('KeyA', 'ArrowLeft', 'KeyQ')), -1, 1);
    const up = clamp(hands.stick.y + Number(hands.has('ArrowUp', 'KeyR')) - Number(hands.has('ArrowDown', 'KeyF')), -1, 1);
    at.heading = (((at.heading - drag.x + right * 58 * dt) % 360) + 360) % 360;
    at.pitch = clamp(at.pitch + drag.y + up * 44 * dt, -62, 42);

    const rate = clamp(turned(body.heading, at.heading) * 2.3, -72, 72);
    body.heading = (((body.heading + rate * dt) % 360) + 360) % 360;
    body.bank += (clamp(rate * 0.8, -56, 56) - body.bank) * (1 - Math.exp(-dt * 4));
    // whoever steers down before has had enough of climbing
    if (this.leap && (this.leap < 1 || this.over > TOPS || at.pitch < -8)) this.leap = Math.max(this.leap - dt / 0.8, 0);
    body.pitch += (at.pitch + this.leap * 18 - body.pitch) * (1 - Math.exp(-dt * 2.8));

    const p = body.pitch * RAD;
    const push = hands.has('KeyW', 'ShiftLeft', 'ShiftRight') || Math.abs(hands.stick.y) > 0.96;
    const brake = hands.has('KeyS', 'Space');
    let a = -9.8 * 0.85 * Math.sin(p) - (this.speed * this.speed) / 320;
    const tired = this.speed < EASY || body.pitch > 5;
    if (this.speed < EASY) a += (EASY - this.speed) * 2.2 + (body.pitch > 0 ? 9.8 * 0.85 * Math.sin(p) : 0);
    if (push) a += 6.5;
    if (brake) a -= (this.speed - SLOW) * 0.9;
    this.speed = clamp(this.speed + a * dt, SLOW, FAST);
    this.effort += ((push || this.leap ? 1 : tired ? 0.8 : 0) - this.effort) * (1 - Math.exp(-dt * 3));
    this.beat = (this.beat + dt * this.effort * (push || this.leap ? 2.6 : 2.1)) % 1;

    const [h, flat] = [body.heading * RAD, Math.cos(p) * this.speed * dt];
    at.x = clamp(at.x + Math.sin(h) * flat, ...LIMIT.x);
    at.y = clamp(at.y + Math.cos(h) * flat, ...LIMIT.y);
    this.z = Math.min(this.z + (Math.sin(p) * this.speed + this.leap * LEAP) * dt, LIMIT.z);

    // over the roofs, and over the ones it is about to reach
    let low = -Infinity;
    for (const ahead of [0, 0.45, 0.9, 1.4]) {
      const [x, y] = [at.x + Math.sin(h) * this.speed * ahead, at.y + Math.cos(h) * this.speed * ahead];
      const roof = sky.roof(x, y);
      low = Math.max(low, sky.height(x, y) + (roof > 1 ? roof + 2.4 : 1.8) - ahead * 3);
    }
    if (this.z < low) {
      this.z += (low - this.z) * (1 - Math.exp(-dt * 6));
      if (at.pitch < 4) at.pitch += (4 - at.pitch) * (1 - Math.exp(-dt * 3.5));
    }
  }

  place(c: PerspectiveCamera): void {
    const { at, body, z, speed, sky } = this;
    const [h, p] = [at.heading * RAD, at.pitch * RAD];
    // behind the bird and over it: from the back one sees the wings, from right behind only two lines
    const back = 3.7 + (speed - EASY) * 0.035;
    const [x, y] = [at.x - Math.sin(h) * Math.cos(p) * back, at.y - Math.cos(h) * Math.cos(p) * back];
    const over = Math.max(z - Math.sin(p) * back + 1.5, sky.height(x, y) + 0.9);
    look(c, x, y, over, at.heading, at.pitch - 11, this.calm ? 0 : body.bank * 0.24);
    lens(c, this.hands.zoom, this.calm ? 0 : clamp((speed - EASY) * 0.35, 0, 12));
  }
}
