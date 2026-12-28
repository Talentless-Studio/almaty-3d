/** Somebody on foot: eyes at a metre seventy, legs that do not go through walls. */
import { type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Hands } from './hands.ts';

const RAD = Math.PI / 180;
const EYE = 1.7;
/** How close the eyes come to a wall, metres. */
const BODY = 0.55;
const PACE = 2.1;
const RUN = 6.2;
/** On the ice of Medeu everybody has skates on: slow to start, slow to stop. */
const [GLIDE, RACE] = [5.5, 11];

export interface Stand {
  x: number;
  y: number;
  /** degrees, clockwise from north */
  heading: number;
  /** degrees over the horizon */
  pitch: number;
}

export interface Ground {
  height: (x: number, y: number) => number;
  /** metres to the next thing in the way */
  room: (x: number, y: number) => number;
  icy?: (x: number, y: number) => boolean;
}

/** Whatever carries somebody through the streets: legs, wings, a cabin, a car. */
export interface Mover {
  at: Stand;
  readonly moving: boolean;
  step: (dt: number) => void;
  /** looks through their eyes */
  place: (c: PerspectiveCamera) => void;
}

/** A lens for the street: held upright, a phone sees a narrow strip of it and gets a wider one. */
export function lens(c: PerspectiveCamera, zoom = 1, wider = 0): void {
  const usual = (c.aspect < 1 ? 70 : 55) + wider;
  c.fov = (2 / RAD) * Math.atan(Math.tan((usual * RAD) / 2) / zoom);
  c.near = 0.22;
  c.far = 95000;
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
}

export const turned = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

export class Walk implements Mover {
  at: Stand = { x: 0, y: 0, heading: 180, pitch: 2 };
  private speed = { x: 0, y: 0, turn: 0, tilt: 0, up: 0 };
  private lift = 0;
  private gait = 0;
  /** somebody is on skates */
  skates = false;
  /** degrees to the side, with every push */
  private sway = 0;
  private z = NaN;
  private hands: Hands;
  private ground: Ground;
  private calm: boolean;

  constructor(hands: Hands, ground: Ground, calm: boolean) {
    [this.hands, this.ground, this.calm] = [hands, ground, calm];
  }

  get moving(): boolean {
    const s = this.speed;
    return this.hands.busy || Math.hypot(s.x, s.y) > 0.02 || Math.abs(s.turn) + Math.abs(s.tilt) > 0.05 || this.lift > 0;
  }

  /** Metres a second over the ground. */
  get pace(): number {
    return Math.hypot(this.speed.x, this.speed.y);
  }

  /** Counts the steps, for the sound of them. */
  get steps(): number {
    return this.gait;
  }

  stand(at: Partial<Stand>): void {
    Object.assign(this.at, at);
    this.speed = { x: 0, y: 0, turn: 0, tilt: 0, up: 0 };
    this.lift = 0;
    this.z = NaN;
  }

  /** The nearest place where somebody fits. */
  free(): void {
    Object.assign(this.at, spot(this.ground.room, this.at.x, this.at.y, BODY, BODY * 1.6));
  }

  jump(): void {
    if (!this.lift) this.speed.up = 4.2;
  }

  step(dt: number): void {
    const { at, speed, hands } = this;
    const { stick } = hands;
    const drag = hands.look();
    at.heading -= drag.x;
    at.pitch += drag.y;
    const [sin, cos] = [Math.sin(at.heading * RAD), Math.cos(at.heading * RAD)];
    let [right, ahead] = [stick.x, stick.y];
    if (hands.has('KeyW', 'ArrowUp')) ahead += 1;
    if (hands.has('KeyS', 'ArrowDown')) ahead -= 1;
    if (hands.has('KeyD')) right += 1;
    if (hands.has('KeyA')) right -= 1;
    const much = Math.min(Math.hypot(right, ahead), 1);
    const fast = hands.has('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92;
    this.skates = !!this.ground.icy?.(at.x, at.y);
    const { skates } = this;
    const want = (skates ? (fast ? RACE : GLIDE) : fast ? RUN : PACE) * much * (ahead < 0 ? 0.7 : 1);
    const len = Math.hypot(right, ahead) || 1;
    const soft = 1 - Math.exp(-dt * (!skates ? 9 : much ? 1.1 : 0.4));
    speed.x += (((sin * ahead + cos * right) / len) * want - speed.x) * soft;
    speed.y += (((cos * ahead - sin * right) / len) * want - speed.y) * soft;

    speed.turn += (Number(hands.has('ArrowRight', 'KeyE')) - Number(hands.has('ArrowLeft', 'KeyQ'))) * 420 * dt;
    speed.tilt += (Number(hands.has('KeyR')) - Number(hands.has('KeyF'))) * 260 * dt;
    at.heading = (((at.heading + speed.turn * dt) % 360) + 360) % 360;
    at.pitch = Math.min(Math.max(at.pitch + speed.tilt * dt, -80), 85);
    const less = Math.exp(-dt * 6);
    speed.turn *= less;
    speed.tilt *= less;

    // in pieces short enough not to jump over a fence
    const way = Math.hypot(speed.x, speed.y) * dt;
    const n = Math.max(Math.ceil(way / 0.2), 1);
    for (let i = 0; i < n; i++) this.move((speed.x * dt) / n, (speed.y * dt) / n);

    if (this.lift > 0 || speed.up > 0) {
      speed.up -= 12 * dt;
      this.lift = Math.max(this.lift + speed.up * dt, 0);
      if (!this.lift) speed.up = 0;
    }
    if (!this.lift && (!skates || much)) this.gait += way / (skates ? 3.4 + way * 0.1 : fast ? 1.5 : 0.78);
    const lean = skates && much && !this.calm ? Math.sin(this.gait * Math.PI) * Math.min(this.pace / GLIDE, 1.3) * 1.7 : 0;
    this.sway += (lean - this.sway) * (1 - Math.exp(-dt * 5));
    const floor = this.ground.height(at.x, at.y);
    this.z = Number.isNaN(this.z) ? floor : this.z + (floor - this.z) * (1 - Math.exp(-dt * 14));
  }

  private move(dx: number, dy: number): void {
    const { room } = this.ground;
    const { at } = this;
    const before = room(at.x, at.y);
    let [x, y] = [at.x + dx, at.y + dy];
    let left = room(x, y);
    for (let k = 0; k < 3 && left < BODY; k++) {
      // along the wall instead of into it
      const e = 0.35;
      const [gx, gy] = [room(x + e, y) - room(x - e, y), room(x, y + e) - room(x, y - e)];
      const g = Math.hypot(gx, gy);
      if (g < 1e-4) break;
      x += (gx / g) * (BODY - left + 0.01);
      y += (gy / g) * (BODY - left + 0.01);
      left = room(x, y);
    }
    // whoever stands in a bad place may at least leave it
    if (left < BODY * 0.8 && left <= before) return;
    at.x = x;
    at.y = y;
  }

  place(c: PerspectiveCamera): void {
    const { at } = this;
    const pace = Math.min(this.pace / PACE, 2);
    const nod = this.calm || this.skates ? 0 : Math.abs(Math.sin(this.gait * Math.PI)) * 0.028 * pace;
    const z = (Number.isNaN(this.z) ? this.ground.height(at.x, at.y) : this.z) + EYE + this.lift + nod;
    look(c, at.x, at.y, z, at.heading, at.pitch, this.sway);
    lens(c, this.hands.zoom);
  }
}

/** Eyes at a point, looking somewhere, the horizon turned by `bank` degrees. */
export function look(c: PerspectiveCamera, x: number, y: number, z: number, heading: number, pitch: number, bank = 0): void {
  const [h, p] = [heading * RAD, Math.min(Math.max(pitch, -89), 89) * RAD];
  c.position.set(x, y, z);
  c.up.set(0, 0, 1);
  c.lookAt(x + Math.sin(h) * Math.cos(p), y + Math.cos(h) * Math.cos(p), z + Math.sin(p));
  if (bank) c.rotateZ(-bank * RAD);
}

/** The nearest place with more than `most` metres around it; the place itself when `least` is there already. */
export function spot(room: Ground['room'], x: number, y: number, least: number, most: number, far = 90): { x: number; y: number } {
  if (room(x, y) > least) return { x, y };
  for (let r = 0.5; r < far; r += 0.5) {
    const n = Math.ceil(r * 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const [px, py] = [x + Math.sin(a) * r, y + Math.cos(a) * r];
      if (room(px, py) > most) return { x: px, y: py };
    }
  }
  return { x, y };
}

/** Where to look for somebody who has just come out of a door: the way that is free ahead of them, as near as possible to the one they had in mind. */
export function clearest(room: Ground['room'], x: number, y: number, want: number, far = 45): number {
  const free = (heading: number) => {
    const [s, c] = [Math.sin(heading * RAD), Math.cos(heading * RAD)];
    let d = 0;
    for (let left = room(x, y); d < far && left > 0.25; left = room(x + s * d, y + c * d)) d += Math.max(left * 0.9, 0.3);
    return Math.min(d, far);
  };
  if (free(want) > 14 && free(want - 14) > 7 && free(want + 14) > 7) return ((want % 360) + 360) % 360;
  let [best, most] = [want, -Infinity];
  for (let a = 0; a < 360; a += 15) {
    // the two rays beside it: a gap between two walls is no view
    const score = (free(want + a) + free(want + a - 14) + free(want + a + 14)) / (3 * far) + 0.4 * Math.cos(a * RAD);
    if (score > most + 1e-6) [most, best] = [score, want + a];
  }
  return ((best % 360) + 360) % 360;
}

export interface Sight {
  position: Vector3;
  turn: Quaternion;
  fov: number;
}
export const sightOf = (c: PerspectiveCamera): Sight => ({ position: c.position.clone(), turn: c.quaternion.clone(), fov: c.fov });

/** Between a view from above (0) and one from the ground (1): down like a bird, slower and slower. */
export function between(c: PerspectiveCamera, above: Sight, below: Sight, t: number, floor: number): void {
  const [h0, h1] = [Math.max(above.position.z - floor, 2), Math.max(below.position.z - floor, 1)];
  const h = h0 * (h1 / h0) ** t;
  const s = Math.abs(h0 - h1) < 0.5 ? 1 - t : (h - h1) / (h0 - h1);
  // first up between the trees and only then away from the place, the other way round when somebody comes down
  const [p, q] = [below.position, above.position];
  c.position.set(p.x + (q.x - p.x) * s * s, p.y + (q.y - p.y) * s * s, p.z + (q.z - p.z) * s);
  c.quaternion.slerpQuaternions(above.turn, below.turn, t * t * (3 - 2 * t));
  c.fov = above.fov + (below.fov - above.fov) * t;
  c.near = Math.min(Math.max(h * 0.1, 0.22), 250);
  c.far = 95000;
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
}

/** The picture does not jump when somebody spreads their wings or gets out of a car. */
export class Handover {
  private from: Sight | null = null;
  private share = 1;
  private seconds = 1;
  /** metres that it goes up on the way, over the roofs */
  private rise = 0;

  get running(): boolean {
    return this.from !== null;
  }

  /** On the way through the air, not only from one pair of eyes to another. */
  get flying(): boolean {
    return this.from !== null && this.rise > 0;
  }

  start(c: PerspectiveCamera, seconds: number, rise = 0): void {
    this.from = seconds ? sightOf(c) : null;
    this.share = 0;
    this.seconds = seconds || 1;
    this.rise = rise;
  }

  /** Somebody is somewhere else now. */
  stop(): void {
    this.from = null;
  }

  /** Call after the camera has been placed where it is going to be. */
  step(dt: number, c: PerspectiveCamera): void {
    if (!this.from) return;
    this.share = Math.min(this.share + dt / this.seconds, 1);
    const t = this.share * this.share * (3 - 2 * this.share);
    const { near, far } = c;
    c.position.lerpVectors(this.from.position, c.position, t);
    c.position.z += this.rise * 4 * t * (1 - t);
    c.quaternion.slerpQuaternions(this.from.turn, c.quaternion.clone(), t);
    c.fov = this.from.fov + (c.fov - this.from.fov) * t;
    [c.near, c.far] = [near, far];
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    if (this.share === 1) this.from = null;
  }
}
