/**
 * People on the pavements. They follow the paths of the blocks around the walker, from one to
 * the next, and turn round where a path ends. Numbers only; folk.ts knows how they look.
 */
import { pace, PERSON } from './folk.ts';

interface Path {
  p: Float32Array;
  run: number[];
  long: number;
}

interface Person {
  path: Path;
  /** 1 = the way the path is written, -1 = against it */
  way: 1 | -1;
  s: number;
  /** metres to the right of the path */
  off: number;
  look: number;
  size: number;
  /** natural speed, and the one right now: legs do not start all at once */
  v: number;
  now: number;
  gait: number;
  x: number;
  y: number;
  turn: number;
  /** seconds left to stand about */
  rest: number;
}

export interface Range {
  most: number;
  near: number;
  far: number;
}

const cell = (x: number, y: number) => `${Math.round(x / 3)},${Math.round(y / 3)}`;

export class Crowd {
  readonly people: Person[] = [];
  /** for folk.ts: PERSON numbers each */
  readonly list: Float32Array;
  count = 0;
  /** nobody sits down on a bench that is wet or under snow */
  dry = true;
  private range: Range;
  private wheels: number;
  private random: () => number;
  private blocks = new Map<string, Path[]>();
  private ends = new Map<string, { path: Path; first: boolean }[]>();
  private waiting = new Map<string, Person[]>();
  private filled = false;

  /** `wheels` = metres a second, for those who ride along the same pavements */
  constructor(range: Range, wheels = 0, random: () => number = Math.random) {
    [this.range, this.wheels, this.random] = [range, wheels, random];
    this.list = new Float32Array(PERSON * (range.most + 40));
  }

  /** The paths of a block, the stops where people wait and the benches where they sit; `thing` = how many numbers one of those has. */
  add(key: string, walks: Float32Array[], stops: Float32Array, benches: Float32Array, thing: number): void {
    const paths = walks.map((p) => {
      const run = [0];
      for (let i = 2; i < p.length; i += 2) run.push(run[run.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
      return { p, run, long: run[run.length - 1] };
    }).filter((p) => p.long > 2);
    this.blocks.set(key, paths);
    this.tie();
    const here: Person[] = [];
    for (let k = 0; k < stops.length; k += thing) {
      const n = Math.floor(this.random() * 4.4);
      for (let i = 0; i < n; i++) {
        const [turn, side, out] = [stops[k + 3], (this.random() - 0.5) * 4.2, 0.7 + this.random() * 1.1];
        const [s, c] = [Math.sin(turn), Math.cos(turn)];
        here.push({ path: { p: new Float32Array(4), run: [0, 0], long: 0 }, way: 1, s: 0, off: 0, look: this.random() * 0.999, size: 1, v: 0, now: 0, gait: this.random() * 50, x: stops[k] + c * side + s * out, y: stops[k + 1] - s * side + c * out, turn: turn + (this.random() - 0.5) * 1.9, rest: Infinity });
      }
    }
    for (let k = 0; k < benches.length; k += thing) {
      if (this.random() > 0.3) continue;
      const turn = benches[k + 3];
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      for (const side of this.random() < 0.4 ? [-0.42, 0.4] : [(this.random() - 0.5) * 0.9]) {
        here.push({ path: { p: new Float32Array(4), run: [0, 0], long: 0 }, way: 1, s: 0, off: 0, look: this.random() * 0.999, size: -(0.95 + 0.08 * this.random()), v: 0, now: 0, gait: this.random() * 50, x: benches[k] + c * side, y: benches[k + 1] - s * side, turn: turn + (this.random() - 0.5) * 0.35, rest: Infinity });
      }
    }
    this.waiting.set(key, here);
  }

  remove(key: string): void {
    const gone = new Set(this.blocks.get(key));
    this.blocks.delete(key);
    this.waiting.delete(key);
    this.tie();
    this.keep((q) => !gone.has(q.path));
  }

  clear(): void {
    this.people.length = 0;
    this.filled = false;
  }

  private keep(yes: (q: Person) => boolean): void {
    let n = 0;
    for (const q of this.people) if (yes(q)) this.people[n++] = q;
    this.people.length = n;
  }

  private tie(): void {
    this.ends.clear();
    for (const paths of this.blocks.values()) {
      for (const path of paths) {
        const { p } = path;
        for (const [first, i] of [[true, 0], [false, p.length - 2]] as const) {
          const k = cell(p[i], p[i + 1]);
          const list = this.ends.get(k);
          if (list) list.push({ path, first });
          else this.ends.set(k, [{ path, first }]);
        }
      }
    }
  }

  /** `wide` = how much room the visitor takes: more in a car */
  step(dt: number, x: number, y: number, crowd: number, wide = 1.5): void {
    const { far } = this.range;
    this.keep((q) => Math.hypot(q.x - x, q.y - y) < far * 1.06);
    this.fill(x, y, crowd);
    this.count = 0;
    for (const q of this.people) {
      this.go(q, dt);
      this.write(q, x, y, wide);
    }
    for (const here of this.waiting.values()) {
      for (const q of here) {
        if (this.count >= this.range.most + 36 || (q.size < 0 && !this.dry) || Math.hypot(q.x - x, q.y - y) > far) continue;
        q.gait += dt * 0.2;
        this.write(q, x, y, wide);
      }
    }
  }

  private write(q: Person, x: number, y: number, wide: number): void {
    // nobody walks through a visitor
    const [dx, dy] = [q.x - x, q.y - y];
    const d = Math.hypot(dx, dy) || 1;
    const aside = d < wide && q.size > 0 ? (wide - d) * 0.8 : 0;
    this.list.set([q.x + (dx / d) * aside, q.y + (dy / d) * aside, 0, q.turn, q.size, q.look, q.gait, q.now], this.count++ * PERSON);
  }

  private fill(x: number, y: number, crowd: number): void {
    const { most, near, far } = this.range;
    const all: Path[] = [];
    let long = 0;
    for (const paths of this.blocks.values()) {
      for (const path of paths) {
        const m = (path.p.length >> 2) * 2;
        if (Math.hypot(path.p[m] - x, path.p[m + 1] - y) > far + path.long / 2) continue;
        all.push(path);
        long += path.long;
      }
    }
    if (!long) return;
    const want = Math.min(Math.round(most * crowd), Math.ceil((long / 24) * crowd));
    for (let tries = 0; this.people.length < want && tries < (this.filled ? 3 : want * 4); tries++) {
      let dice = this.random() * long;
      const path = all.find((p) => (dice -= p.long) < 0) ?? all[0];
      const s = this.random() * path.long;
      const [px, py] = at(path, s);
      const d = Math.hypot(px - x, py - y);
      if (d > far || d < (this.filled ? near : 5)) continue;
      // some are children, some walk a dog, a few dogs walk alone
      const dice2 = this.random();
      const size = dice2 < 0.1 ? 0.62 + 0.25 * this.random() : 0.93 + 0.13 * this.random();
      const look = this.random() < 0.025 ? 1 + this.random() * 0.99 : this.random() * 0.999;
      const [way, off] = [this.random() < 0.5 ? 1 : (-1 as 1 | -1), 0.25 + this.random() * 0.55];
      const q: Person = { path, way, s, off, look, size, v: pace(look, size) * (0.9 + 0.2 * this.random()), now: 0, gait: this.random() * 50, x: px, y: py, turn: NaN, rest: this.random() < 0.05 ? 6 + this.random() * 20 : 0 };
      if (this.wheels) Object.assign(q, { look: dice2, size: 1, v: this.wheels * (0.8 + 0.4 * this.random()), off: 0.05 });
      if (q.rest <= 0) q.now = q.v;
      this.people.push(q);
      this.go(q, 0);
      // two who talk walk side by side
      if (!this.wheels && look < 1 && size > 0.9 && this.random() < 0.3) {
        const friend = { ...q, off: off + 0.72, look: this.random() * 0.999, size: this.random() < 0.25 ? 0.7 : 0.95 + 0.1 * this.random(), gait: q.gait + 0.4 };
        this.people.push(friend);
      }
    }
    this.filled = true;
  }

  private go(q: Person, dt: number): void {
    if (q.rest > 0) q.rest -= dt;
    else if (this.random() < dt / 90) q.rest = 3 + this.random() * 9;
    q.now += ((q.rest > 0 ? 0 : q.v) - q.now) * (1 - Math.exp(-dt * 7));
    if (q.now < 0.02) q.now = 0;
    q.s += q.now * dt;
    q.gait += q.now * dt;
    if (q.s > q.path.long) this.next(q);
    const along = q.way > 0 ? q.s : q.path.long - q.s;
    const [x, y, dx, dy] = at(q.path, along);
    const [wx, wy] = [dx * q.way, dy * q.way];
    const [tx, ty] = [x + wy * q.off, y - wx * q.off];
    const want = Math.atan2(wx, wy);
    if (Number.isNaN(q.turn)) [q.x, q.y, q.turn] = [tx, ty, want];
    const soft = 1 - Math.exp(-dt * 3.2);
    q.x += (tx - q.x) * soft;
    q.y += (ty - q.y) * soft;
    q.turn += Math.atan2(Math.sin(want - q.turn), Math.cos(want - q.turn)) * (1 - Math.exp(-dt * 5));
  }

  /** At the end of a path: on to one that begins nearby, or back. */
  private next(q: Person): void {
    const { p } = q.path;
    const i = q.way > 0 ? p.length - 2 : 0;
    const [ex, ey] = [p[i], p[i + 1]];
    const over = q.s - q.path.long;
    const [, , dx, dy] = at(q.path, q.way > 0 ? q.path.long : 0);
    const [ax, ay] = [dx * q.way, dy * q.way];
    const ways: { path: Path; way: 1 | -1; weight: number }[] = [];
    let all = 0;
    const [ci, cj] = [Math.round(ex / 3), Math.round(ey / 3)];
    for (let j = cj - 1; j <= cj + 1; j++) {
      for (let k = ci - 1; k <= ci + 1; k++) {
        for (const { path, first } of this.ends.get(`${k},${j}`) ?? []) {
          if (path === q.path) continue;
          const o = first ? 0 : path.p.length - 2;
          if (Math.hypot(path.p[o] - ex, path.p[o + 1] - ey) > 3) continue;
          const [, , bx, by] = at(path, first ? 0 : path.long);
          const w = first ? 1 : -1;
          const straight = (ax * bx + ay * by) * w;
          if (straight < -0.7) continue;
          const weight = 0.2 + Math.max(straight, 0) * 2;
          all += weight;
          ways.push({ path, way: w, weight });
        }
      }
    }
    let dice = this.random() * all;
    const go = ways.find((w) => (dice -= w.weight) < 0);
    q.s = Math.min(over, 1);
    if (go) [q.path, q.way] = [go.path, go.way];
    else q.way = q.way > 0 ? -1 : 1;
  }
}

function at({ p, run }: Path, s: number): [number, number, number, number] {
  let i = 1;
  while (i < run.length - 1 && run[i] < s) i++;
  const len = run[i] - run[i - 1] || 1;
  const t = Math.min(Math.max((s - run[i - 1]) / len, 0), 1);
  const [dx, dy] = [p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]];
  return [p[2 * i - 2] + dx * t, p[2 * i - 1] + dy * t, dx / len, dy / len];
}
