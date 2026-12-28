/** Eyes that go slowly around something worth looking at, and go with it when it walks away. */
import type { PerspectiveCamera } from 'three';
import type { Hands } from './hands.ts';
import { lens, look, type Mover, type Stand, turned } from './walk.ts';

const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export interface Sight {
  /** where it is right now: its foot, metres over the sea; for whoever goes somewhere also where to, radians clockwise from north */
  at: () => { x: number; y: number; z: number; turn?: number };
  /** metres from its foot to its middle */
  middle: number;
  /** degrees to where the eye is, from north or from the way it goes */
  from: number;
  /** metres to the eye, and how much higher it is than the foot */
  far: number;
  high: number;
  /** degrees that the eye goes to each side by itself */
  sway?: number;
  /** nobody comes closer, metres */
  least?: number;
  /** as wide as this it has to fit into the picture: a phone held upright goes farther away for it */
  wide?: number;
}

export interface Ground {
  height: (x: number, y: number) => number;
  roof: (x: number, y: number) => number;
  room: (x: number, y: number) => number;
}

export class Watch implements Mover {
  /** where the eye is and where it looks */
  at: Stand = { x: 0, y: 0, heading: 180, pitch: 0 };
  z = 0;
  /** where in the picture it should be, -1..1 to the right and up: beside the words */
  aim = { x: 0, y: 0 };
  sight: Sight | null = null;
  private turn = 0;
  /** what a hand has changed: degrees around it, metres higher */
  private round = 0;
  private lift = 0;
  private far = 0;
  private time = 0;
  /** seconds until it goes on by itself */
  private rest = 0;
  private aspect = 1;
  private shown = { x: 0, y: 0 };
  private hands: Hands;
  private ground: Ground;
  private calm: boolean;

  constructor(hands: Hands, ground: Ground, calm: boolean) {
    [this.hands, this.ground, this.calm] = [hands, ground, calm];
  }

  get moving(): boolean {
    return !this.calm || this.hands.busy || this.sight?.at().turn !== undefined;
  }

  get over(): number {
    return Math.max(this.z - this.ground.height(this.at.x, this.at.y), 0);
  }

  start(sight: Sight): void {
    this.sight = sight;
    this.turn = (sight.at().turn ?? 0) / RAD;
    [this.round, this.lift, this.time, this.rest] = [0, 0, 0, 0];
    this.far = this.full(sight);
    this.shown = { ...this.aim };
    this.see(Infinity);
  }

  /** Half of the picture is so high at a distance of one metre, see lens(). */
  private get tall(): number {
    return Math.tan((this.aspect < 1 ? 35 : 27.5) * RAD);
  }
  private full({ far, wide = 0 }: Sight): number {
    return Math.max(far, wide / (1.75 * this.tall * this.aspect));
  }

  /** Whoever goes along a street is looked at from the street, from farther away as well: not from among its trees. */
  private beside({ from, far }: Sight, full: number, goes: boolean): number {
    return goes && Math.abs(from) < 90 ? Math.asin((Math.sin(from * RAD) * far) / full) / RAD : from;
  }

  step(dt: number): void {
    const { hands, sight } = this;
    if (!sight) return;
    const drag = hands.look();
    if (drag.x || drag.y || hands.busy) this.rest = 3;
    this.rest -= dt;
    if (this.rest < 0 && !this.calm) this.time += dt;
    this.round -= drag.x;
    this.lift -= drag.y * RAD * sight.far;
    this.see(dt);
  }

  private see(dt: number): void {
    const { sight, ground, at, hands } = this;
    if (!sight) return;
    const soft = (speed: number) => 1 - Math.exp(-dt * speed);
    const t = sight.at();
    if (t.turn !== undefined) this.turn += turned(this.turn, t.turn / RAD) * soft(1.6);
    const full = this.full(sight);
    const angle = (this.turn + this.beside(sight, full, t.turn !== undefined) + this.round + (sight.sway ?? 15) * Math.sin(this.time * 0.23)) * RAD;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const wish = Math.max(full / hands.zoom, sight.least ?? full * 0.4);
    this.lift = clamp(this.lift, 0.5 - sight.high, full * 1.1);
    const high = t.z + sight.high * (wish / sight.far) ** 0.7 + this.lift;
    // out of its way what is between them: nobody looks through a wall
    let free = Math.min(sight.least ?? 2, wish);
    for (let d = free; d <= wish; d += 0.5) {
      const [x, y] = [t.x + sin * d, t.y + cos * d];
      const over = high - ground.height(x, y);
      if (ground.roof(x, y) > over - 0.6 || (over < 3 && ground.room(x, y) < 0.4)) break;
      free = d;
    }
    this.far += (free - this.far) * soft(free < this.far ? 9 : 2);
    [at.x, at.y] = [t.x + sin * this.far, t.y + cos * this.far];
    this.z = Math.max(high, ground.height(at.x, at.y) + 0.5);
    this.shown.x += (this.aim.x - this.shown.x) * soft(3);
    this.shown.y += (this.aim.y - this.shown.y) * soft(3);
    const { tall } = this;
    at.heading = (((angle / RAD + 180 - Math.atan(this.shown.x * tall * this.aspect) / RAD) % 360) + 360) % 360;
    at.pitch = clamp(Math.atan2(t.z + sight.middle - this.z, this.far) / RAD - Math.atan(this.shown.y * tall) / RAD, -80, 80);
  }

  place(c: PerspectiveCamera): void {
    if (this.aspect !== c.aspect) {
      this.aspect = c.aspect;
      this.see(0);
    }
    look(c, this.at.x, this.at.y, this.z, this.at.heading, this.at.pitch);
    lens(c);
  }
}
