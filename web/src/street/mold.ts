/** Collects triangles of everything in a block that is made once and stands still. */

/** What a surface is made of, by number: the shader in still.ts knows the same list. New ones go to the end. */
export const STUFF = ['concrete', 'aryk', 'water', 'sheet', 'bars', 'brick', 'diamond', 'wood', 'wire', 'hedge', 'paint', 'plaster', 'granite', 'steel', 'glass', 'rubber', 'yellow', 'glow', 'pillar', 'stairs', 'body', 'lens', 'tail', 'cloth', 'skin', 'hair', 'pane', 'slat', 'bronze', 'polish', 'mesh', 'rail', 'poster', 'signal', 'flag', 'jet', 'cable', 'slab', 'bed', 'ghost', 'glare', 'saucer', 'hide'] as const;
export type Stuff = (typeof STUFF)[number];
const NUMBER = Object.fromEntries(STUFF.map((s, i) => [s, i])) as Record<Stuff, number>;

export interface Solid {
  /** x, y, z in metres from the south-west corner of the block and its height */
  place: Float32Array<ArrayBuffer>;
  /** direction (1/127) and stuff */
  face: Int8Array<ArrayBuffer>;
  /** metres along and up */
  run: Float32Array<ArrayBuffer>;
  /** red, green, blue (square roots of the linear values), random */
  tone: Uint8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

export type Tone = readonly [number, number, number];

export class Mold {
  private place: number[] = [];
  private face: number[] = [];
  private run: number[] = [];
  private tone: number[] = [];
  private index: number[] = [];
  private n = 0;
  private x: number;
  private y: number;
  private z: number;

  constructor(x: number, y: number, z: number) {
    [this.x, this.y, this.z] = [x, y, z];
  }

  get empty(): boolean {
    return this.n === 0;
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, stuff: Stuff, tone: Tone, random = 0): number {
    this.place.push(x - this.x, y - this.y, z - this.z);
    this.face.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127), NUMBER[stuff]);
    this.run.push(u, v);
    this.tone.push(Math.round(Math.sqrt(tone[0]) * 255), Math.round(Math.sqrt(tone[1]) * 255), Math.round(Math.sqrt(tone[2]) * 255), Math.round(random * 255));
    return this.n++;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** Corners in counter-clockwise order for somebody who looks at the face. */
  quad(a: Point, b: Point, c: Point, d: Point, normal: Point, uv: [number, number, number, number], stuff: Stuff, tone: Tone, random = 0): void {
    const [u0, v0, u1, v1] = uv;
    const k = [
      this.vertex(...a, ...normal, u0, v0, stuff, tone, random),
      this.vertex(...b, ...normal, u1, v0, stuff, tone, random),
      this.vertex(...c, ...normal, u1, v1, stuff, tone, random),
      this.vertex(...d, ...normal, u0, v1, stuff, tone, random),
    ];
    this.index.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }

  /**
   * A profile pulled along a line: a strip for every pair of neighbours in `profile`, which
   * lists [offset to the right of the line, height over the ground]. Every point of the line
   * stands on `level`. With `round` the strips have no edges between them;
   * `foot` is what r.y says at the first point of the profile.
   */
  pull(line: number[], profile: [number, number][], level: (x: number, y: number) => number, stuff: Stuff, tone: Tone, start = 0, random = 0, round = false, foot = 0): void {
    const n = line.length / 2;
    if (n < 2) return;
    const [sx, sy, run, lift] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    const closed = n > 3 && Math.hypot(line[0] - line[2 * n - 2], line[1] - line[2 * n - 1]) < 1e-3;
    for (let i = 0; i < n; i++) {
      const before = i ? i - 1 : closed ? n - 2 : -1;
      const after = i < n - 1 ? i + 1 : closed ? 1 : -1;
      let [tx, ty] = [0, 0];
      if (before >= 0) {
        const d = Math.hypot(line[2 * i] - line[2 * before], line[2 * i + 1] - line[2 * before + 1]) || 1;
        tx += (line[2 * i] - line[2 * before]) / d;
        ty += (line[2 * i + 1] - line[2 * before + 1]) / d;
        if (i) run[i] = run[i - 1] + d;
      }
      if (after >= 0) {
        const d = Math.hypot(line[2 * after] - line[2 * i], line[2 * after + 1] - line[2 * i + 1]) || 1;
        tx += (line[2 * after] - line[2 * i]) / d;
        ty += (line[2 * after + 1] - line[2 * i + 1]) / d;
      }
      const size = Math.hypot(tx, ty) || 1;
      const miter = before >= 0 && after >= 0 ? Math.min(2 / size, 1.8) : 1;
      sx[i] = (ty / size) * miter;
      sy[i] = (-tx / size) * miter;
      lift[i] = level(line[2 * i], line[2 * i + 1]);
    }
    // a strip looks to the left of the way from its first point to its second, seen along the line
    const looks = profile.slice(1).map((b, p): [number, number] => {
      const a = profile[p];
      const tall = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / tall, (b[0] - a[0]) / tall];
    });
    const between = (p: number, q: number): [number, number] => {
      const [a, b] = [looks[p], looks[q] ?? looks[p]];
      const d = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return round ? [(a[0] + b[0]) / d, (a[1] + b[1]) / d] : a;
    };
    let up = foot;
    for (let p = 1; p < profile.length; p++) {
      const [a, b] = [profile[p - 1], profile[p]];
      const tall = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [na, nb] = [between(p - 1, p - 2), between(p - 1, p)];
      const first = this.n;
      for (let i = 0; i < n; i++) {
        const k = Math.hypot(sx[i], sy[i]) || 1;
        for (const [o, h, v, [no, nz]] of [[a[0], a[1], up, na], [b[0], b[1], up + tall, nb]] as const) this.vertex(line[2 * i] + sx[i] * o, line[2 * i + 1] + sy[i] * o, lift[i] + h, (sx[i] / k) * no, (sy[i] / k) * no, nz, start + run[i], v, stuff, tone, random);
      }
      for (let i = 0; i < n - 1; i++) this.index.push(first + 2 * i, first + 2 * i + 1, first + 2 * i + 2, first + 2 * i + 1, first + 2 * i + 3, first + 2 * i + 2);
      up += tall;
    }
  }

  /** A box on the ground, turned; `foot` is its lower side. */
  box(x: number, y: number, foot: number, wide: number, deep: number, tall: number, dx: number, dy: number, stuff: Stuff, tone: Tone, random = 0): void {
    // dx, dy = where its width points
    const [hw, hd] = [wide / 2, deep / 2];
    const at = (a: number, b: number, z: number): Point => [x + dx * a * hw - dy * b * hd, y + dy * a * hw + dx * b * hd, z];
    const top = foot + tall;
    this.quad(at(-1, -1, foot), at(1, -1, foot), at(1, -1, top), at(-1, -1, top), [dy, -dx, 0], [0, 0, wide, tall], stuff, tone, random);
    this.quad(at(1, 1, foot), at(-1, 1, foot), at(-1, 1, top), at(1, 1, top), [-dy, dx, 0], [0, 0, wide, tall], stuff, tone, random);
    this.quad(at(1, -1, foot), at(1, 1, foot), at(1, 1, top), at(1, -1, top), [dx, dy, 0], [0, 0, deep, tall], stuff, tone, random);
    this.quad(at(-1, 1, foot), at(-1, -1, foot), at(-1, -1, top), at(-1, 1, top), [-dx, -dy, 0], [0, 0, deep, tall], stuff, tone, random);
    this.quad(at(-1, -1, top), at(1, -1, top), at(1, 1, top), at(-1, 1, top), [0, 0, 1], [0, 0, wide, deep], stuff, tone, random);
  }

  done(): Solid {
    return { place: new Float32Array(this.place), face: new Int8Array(this.face), run: new Float32Array(this.run), tone: new Uint8Array(this.tone), index: new Uint32Array(this.index) };
  }
}

export type Point = [number, number, number];
export const carried = (s: Solid): ArrayBuffer[] => [s.place.buffer, s.face.buffer, s.run.buffer, s.tone.buffer, s.index.buffer];
