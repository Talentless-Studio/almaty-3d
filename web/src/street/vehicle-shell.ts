/** Smooth bodies from a few points: faces are thrown in one by one, the normals are worked out at the end. */
import { Mold, type Solid, type Stuff, type Tone } from './mold.ts';

/** x, y, z in metres and the two numbers for the shader */
export type Corner = readonly [number, number, number, number, number];

export interface Skin {
  stuff: Stuff;
  tone: Tone;
  /** how much of the colour of the thing it takes */
  own: number;
}

/** Points closer than this are one, metres. */
const SAME = 0.0005;

export class Shell {
  private at: number[] = [];
  private skins: Skin[] = [];

  /** Triangles so far. */
  get size(): number {
    return this.skins.length;
  }

  /** A nearly flat piece, its corners counter-clockwise for somebody outside. */
  face(skin: Skin, ...c: Corner[]): void {
    for (let i = 2; i < c.length; i++) {
      this.at.push(...c[0], ...c[i - 1], ...c[i]);
      this.skins.push(skin);
    }
  }

  /**
   * A net of corners. Seen from outside the rows go up and the columns to the left, which is
   * also: rows from the front to the back, columns from the middle to the right.
   */
  sheet(skin: Skin | ((row: number, column: number) => Skin | null), rows: Corner[][]): void {
    for (let j = 1; j < rows.length; j++) {
      for (let i = 1; i < rows[j].length; i++) {
        const s = typeof skin === 'function' ? skin(j - 1, i - 1) : skin;
        if (s) this.face(s, rows[j - 1][i], rows[j - 1][i - 1], rows[j][i - 1], rows[j][i]);
      }
    }
  }

  /** Everything since `from` once more on the other side of x = 0. */
  mirror(from = 0): void {
    const n = this.skins.length;
    for (let t = from; t < n; t++) {
      for (const k of [0, 2, 1]) {
        const o = (t * 3 + k) * 5;
        this.at.push(-this.at[o], this.at[o + 1], this.at[o + 2], this.at[o + 3], this.at[o + 4]);
      }
      this.skins.push(this.skins[t]);
    }
  }

  /** `crease` = cosine of the angle from which an edge stays sharp. */
  done(crease = 0.62): Solid {
    const { at, skins } = this;
    const n = skins.length;
    const normal = new Float64Array(n * 3);
    const turn = new Float64Array(n * 3);
    const spot = new Float64Array(n * 3);
    const around = new Map<number, number[]>();
    const whole = (v: number) => Math.round(v / SAME) + 32768;
    for (let t = 0; t < n; t++) {
      const o = t * 15;
      const e: number[] = [];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [o + k * 5, o + ((k + 1) % 3) * 5];
        const [x, y, z] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
        const l = Math.hypot(x, y, z) || 1;
        e.push(x / l, y / l, z / l);
      }
      const c = [e[1] * e[5] - e[2] * e[4], e[2] * e[3] - e[0] * e[5], e[0] * e[4] - e[1] * e[3]];
      const l = Math.hypot(c[0], c[1], c[2]);
      if (l < 1e-6) {
        turn[3 * t] = -1;
        continue;
      }
      for (let k = 0; k < 3; k++) {
        normal[3 * t + k] = c[k] / l;
        // a wide corner has more to say than a narrow one
        const b = ((k + 2) % 3) * 3;
        turn[3 * t + k] = Math.acos(Math.min(Math.max(-(e[3 * k] * e[b] + e[3 * k + 1] * e[b + 1] + e[3 * k + 2] * e[b + 2]), -1), 1));
        const p = o + k * 5;
        const key = (whole(at[p]) * 65536 + whole(at[p + 1])) * 65536 + whole(at[p + 2]);
        spot[3 * t + k] = key;
        const list = around.get(key);
        if (list) list.push(3 * t + k);
        else around.set(key, [3 * t + k]);
      }
    }

    const m = new Mold(0, 0, 0);
    const numbers = new Map(([...new Set(skins)]).map((s, i) => [s, i]));
    const seen = new Map<number, number>();
    for (let t = 0; t < n; t++) {
      if (turn[3 * t] < 0) continue;
      const skin = skins[t];
      const own: number[] = [];
      for (let k = 0; k < 3; k++) {
        let [x, y, z] = [0, 0, 0];
        for (const c of around.get(spot[3 * t + k])!) {
          const f = Math.floor(c / 3) * 3;
          if (normal[f] * normal[3 * t] + normal[f + 1] * normal[3 * t + 1] + normal[f + 2] * normal[3 * t + 2] < crease) continue;
          x += normal[f] * turn[c];
          y += normal[f + 1] * turn[c];
          z += normal[f + 2] * turn[c];
        }
        const l = Math.hypot(x, y, z) || 1;
        const p = t * 15 + k * 5;
        const parts = [at[p] * 4096, at[p + 1] * 4096, at[p + 2] * 4096, (x / l) * 100, (y / l) * 100, (z / l) * 100, at[p + 3] * 1024, at[p + 4] * 1024, numbers.get(skin)!];
        let [h1, h2] = [0x9e3779b9, 0x7f4a7c15];
        for (const v of parts) {
          const i = Math.round(v) | 0;
          h1 = Math.imul(h1 ^ i, 0x85ebca6b);
          h1 ^= h1 >>> 13;
          h2 = Math.imul(h2 ^ i, 0xc2b2ae35);
          h2 ^= h2 >>> 15;
        }
        const id = (h1 >>> 0) * 1048576 + (h2 >>> 12);
        let v = seen.get(id);
        if (v === undefined) {
          v = m.vertex(at[p], at[p + 1], at[p + 2], x / l, y / l, z / l, at[p + 3], at[p + 4], skin.stuff, skin.tone, skin.own);
          seen.set(id, v);
        }
        own.push(v);
      }
      m.triangle(own[0], own[1], own[2]);
    }
    return m.done();
  }
}
