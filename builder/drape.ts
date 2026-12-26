/** Cuts polygons along the terrain triangles, so that a flat area follows the ground exactly. */
import earcut from 'earcut';
import { area, clip, inside, type Ring } from './geometry.ts';
import type { Terrain } from './terrain.ts';

export interface Mesh {
  /** x, y in decimetres */
  points: number[];
  index: number[];
}

export function drape(polygons: Ring[][], terrain: Terrain): Mesh {
  const points: number[] = [];
  const index: number[] = [];
  const seen = new Map<number, number>();
  const vertex = (x: number, y: number) => {
    const a = Math.round(x * 10);
    const b = Math.round(y * 10);
    const key = (a + 500000) * 1000003 + b + 500000;
    let i = seen.get(key);
    if (i === undefined) {
      i = points.length / 2;
      seen.set(key, i);
      points.push(a, b);
    }
    return i;
  };
  const { west, south, step, cols, rows } = terrain;

  for (const rings of polygons) {
    // cells crossed by an edge are cut, the ones between them are whole
    const [outer] = rings;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < outer.length; i += 2) {
      x0 = Math.min(x0, outer[i]);
      x1 = Math.max(x1, outer[i]);
      y0 = Math.min(y0, outer[i + 1]);
      y1 = Math.max(y1, outer[i + 1]);
    }
    const i0 = Math.max(Math.floor((x0 - west) / step), 0);
    const i1 = Math.min(Math.floor((x1 - west) / step), cols - 2);
    const j0 = Math.max(Math.floor((y0 - south) / step), 0);
    const j1 = Math.min(Math.floor((y1 - south) / step), rows - 2);
    const w = i1 - i0 + 1;
    const edge = new Uint8Array(Math.max(w * (j1 - j0 + 1), 0));
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const n = Math.ceil(Math.hypot(ring[i] - ring[j], ring[i + 1] - ring[j + 1]) / (step / 8)) + 1;
        for (let k = 0; k <= n; k++) {
          const cx = Math.floor((ring[j] + ((ring[i] - ring[j]) * k) / n - west) / step) - i0;
          const cy = Math.floor((ring[j + 1] + ((ring[i + 1] - ring[j + 1]) * k) / n - south) / step) - j0;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (cx + a >= 0 && cx + a < w && cy + b >= 0 && cy + b <= j1 - j0) edge[(cy + b) * w + cx + a] = 1;
        }
      }
    }
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = west + i * step;
        const y = south + j * step;
        const lower = [x, y, x + step, y, x + step, y + step];
        const upper = [x, y, x + step, y + step, x, y + step];
        if (!edge[(j - j0) * w + i - i0]) {
          const [cx, cy] = [x + step / 2, y + step / 2];
          if (!inside(outer, cx, cy) || rings.some((h, k) => k > 0 && inside(h, cx, cy))) continue;
          for (const t of [lower, upper]) index.push(vertex(t[0], t[1]), vertex(t[2], t[3]), vertex(t[4], t[5]));
          continue;
        }
        for (const window of [lower, upper]) {
          const cut = clip(outer, window);
          if (cut.length < 6 || Math.abs(area(cut)) < 0.5) continue;
          const flat = [...cut];
          const holes: number[] = [];
          for (let k = 1; k < rings.length; k++) {
            const hole = clip(rings[k], window);
            if (hole.length < 6 || Math.abs(area(hole)) < 0.5) continue;
            holes.push(flat.length / 2);
            flat.push(...hole);
          }
          const tri = earcut(flat, holes);
          for (let k = 0; k < tri.length; k += 3) {
            const [a, b, c] = [tri[k], tri[k + 1], tri[k + 2]].map((q) => vertex(flat[2 * q], flat[2 * q + 1]));
            if (a === b || b === c || a === c) continue;
            const turn = (points[2 * b] - points[2 * a]) * (points[2 * c + 1] - points[2 * a + 1]) - (points[2 * b + 1] - points[2 * a + 1]) * (points[2 * c] - points[2 * a]);
            if (turn > 0) index.push(a, b, c);
            else if (turn < 0) index.push(a, c, b);
          }
        }
      }
    }
  }
  return { points, index };
}
