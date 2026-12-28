/** A line through points of the map, for whoever goes up and down on it. */
import { turned } from './walk.ts';

const RAD = Math.PI / 180;

export class Trail {
  readonly long: number;
  /** the end leads back to the beginning */
  readonly round: boolean;
  private p: number[];
  private run: number[] = [0];

  /** x, y, x, y… in metres */
  constructor(points: number[], round = false) {
    this.round = round;
    this.p = round ? [...points, points[0], points[1]] : points;
    for (let i = 2; i < this.p.length; i += 2) this.run.push(this.run.at(-1)! + Math.hypot(this.p[i] - this.p[i - 2], this.p[i + 1] - this.p[i - 1]));
    this.long = this.run.at(-1)!;
  }

  /** Between which two points that is: the number of the first one, the share of the way to the next one, metres between them. */
  piece(s: number): { i: number; share: number; long: number } {
    const { run } = this;
    const d = this.along(s);
    let i = 1;
    while (i < run.length - 1 && run[i] < d) i++;
    const long = run[i] - run[i - 1] || 1;
    return { i: i - 1, share: (d - run[i - 1]) / long, long };
  }
  private along(s: number): number {
    const { long } = this;
    return this.round ? ((s % long) + long) % long : Math.min(Math.max(s, 0), long);
  }

  /** A place so many metres from the beginning, `aside` metres to the right of the line, and where the line leads, radians clockwise from north. */
  at(s: number, aside = 0): { x: number; y: number; turn: number } {
    const { i, share, long } = this.piece(s);
    const [x, y, ex, ey] = this.p.slice(2 * i, 2 * i + 4);
    const [dx, dy] = [(ex - x) / long, (ey - y) / long];
    return { x: x + (ex - x) * share + dy * aside, y: y + (ey - y) * share - dx * aside, turn: Math.atan2(dx, dy) };
  }

  /** How far along the line somebody is who stands beside it, and how far away from it. */
  beside(x: number, y: number): { s: number; far: number } {
    const { p, run } = this;
    let best = { s: 0, far: Infinity };
    for (let i = 1; i < run.length; i++) {
      const [ax, ay, bx, by] = p.slice(2 * i - 2, 2 * i + 2);
      const piece = run[i] - run[i - 1] || 1;
      const t = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / piece ** 2, 0), 1);
      const far = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
      if (far < best.far) best = { s: run[i - 1] + t * piece, far };
    }
    return best;
  }
}

/** Goes along a line, out of the way of what stands there, and turns round where it ends. */
export class Pacer {
  s: number;
  way: 1 | -1 = 1;
  speed = 0;
  gone = 0;
  x = 0;
  y = 0;
  /** radians clockwise from north */
  turn = 0;
  readonly trail: Trail;
  /** metres a second when nothing holds it up */
  pace: number;
  /** seconds that it stands about at both ends */
  private pause: number;
  private aside = 0;
  private rest = 0;

  constructor(trail: Trail, pace: number, pause = 0, s = 0) {
    [this.trail, this.pace, this.pause, this.s] = [trail, pace, pause, s];
    Object.assign(this, trail.at(s));
  }

  /** It begins here, whatever it did before. */
  from(s: number, way: 1 | -1 = this.way): void {
    [this.s, this.way, this.rest, this.aside] = [s, way, 0, 0];
    const p = this.trail.at(s);
    [this.x, this.y, this.turn] = [p.x, p.y, p.turn + (way > 0 ? 0 : Math.PI)];
  }

  /** `room` = metres to the next thing in the way, `need` = how many of them it needs */
  step(dt: number, room: (x: number, y: number) => number = () => 9, need = 0.8): void {
    const { trail } = this;
    if (this.rest > 0) this.rest -= dt;
    else if (!trail.round && (this.way > 0 ? this.s >= trail.long : this.s <= 0)) {
      this.way = -this.way as 1 | -1;
      this.rest = this.pause;
    }
    const want = this.rest > 0 ? 0 : this.pace;
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * 2.5));
    if (this.rest > 0 && this.speed < 0.05) this.speed = 0;
    this.s += this.way * this.speed * dt;
    this.gone += this.speed * dt;
    // the nearest free lane for the next few metres
    let lane = this.aside;
    for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      let free = true;
      for (let d = 0; free && d <= 9; d += 1.5) {
        const p = trail.at(this.s + this.way * d, off);
        free = room(p.x, p.y) > need;
      }
      if (!free) continue;
      lane = off;
      break;
    }
    const before = this.aside;
    this.aside += Math.min(Math.max(lane - this.aside, -1), 1) * Math.min(dt * (0.4 + this.speed * 0.35), 1);
    const p = trail.at(this.s, this.aside);
    [this.x, this.y] = [p.x, p.y];
    const slip = this.speed > 0.2 ? Math.atan2((this.aside - before) / Math.max(dt, 1e-3), this.speed) : 0;
    const to = p.turn + (this.way > 0 ? 0 : Math.PI) + slip * this.way;
    this.turn += turned(this.turn / RAD, to / RAD) * RAD * (1 - Math.exp(-dt * (this.speed > 3 ? 7 : 3)));
  }
}
