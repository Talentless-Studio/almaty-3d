/**
 * Where the windows of a wall are. The house shader (HOUSE_FRAGMENT in city/glsl.ts) works
 * this out for every pixel; whoever hangs a balcony on a wall asks here. Both must agree:
 * change one, change the other.
 */
import type { Home } from './plan.ts';

export const KIND = { house: 0, flats: 1, shop: 2, office: 3, industry: 4, school: 5, health: 6, faith: 7, garage: 8, shed: 9, canopy: 10, other: 11 } as const;

/** `hash` of the shaders, bit for bit. */
export function hash(x: number, y: number): number {
  let n = Math.imul(Math.imul(Math.trunc(x), 1597334673) ^ Math.imul(Math.trunc(y), 3812015801 | 0), 1597334673);
  n ^= n >>> 15;
  return (Math.imul(n, 2246822519 | 0) >>> 8) / 16777215;
}

export const fract = (v: number) => v - Math.floor(v);

export interface Wall {
  /** where it starts, and the way it runs: the outside lies to the right */
  x: number;
  y: number;
  dx: number;
  dy: number;
  len: number;
  /** a random number of this wall */
  side: number;
  floors: number;
  /** of a floor and of a column of windows, metres */
  tall: number;
  wide: number;
  columns: number;
  /** half the width of a window, metres */
  half: number;
  blind: boolean;
  /** some columns are staircases */
  stairs: boolean;
}

/** All outer walls and those of the courtyards. */
export function wallsOf(h: Home): Wall[] {
  const { kind, random: r, height } = h;
  const want = kind === KIND.shop ? 4.6 : kind === KIND.industry ? 6.5 : kind === KIND.office ? 2.7 : kind === KIND.school ? 3.6 : 3.1;
  const floors = Math.max(Math.floor((height - 0.9) / 3 + 0.06), 1);
  const tall = (height - Math.min(0.9, height * 0.2)) / floors;
  const share = kind === KIND.office ? 0.42 : kind === KIND.shop ? 0.38 : kind === KIND.industry ? 0.34 : 0.23 + 0.06 * r;
  const box = h.rings.length === 1 && h.rings[0].length === 8;
  const list: Wall[] = [];
  for (const ring of h.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const [ax, ay, bx, by] = [ring[2 * i], ring[2 * i + 1], ring[2 * ((i + 1) % n)], ring[2 * ((i + 1) % n) + 1]];
      let len = Math.hypot(bx - ax, by - ay);
      const [dx, dy] = [(bx - ax) / (len || 1), (by - ay) / (len || 1)];
      if (!box) len = Math.round(len * 10) / 10;
      if (len < 0.5) continue;
      // corners are whole decimetres: a whole number of thirds must not fall to the one below
      const thirds = (v: number) => Math.floor(Math.round(v * 10) * 0.3 + 1e-6);
      const side = hash(thirds(ax), thirds(ay));
      const columns = Math.max(Math.floor((len - 0.6) / want + 0.45), 1);
      const wide = len / columns;
      const blind = (kind === KIND.flats && len < 15 && len > 7 && side < 0.62) || (kind === KIND.industry && side < 0.5) || len < 1.7;
      list.push({ x: ax, y: ay, dx, dy, len, side, floors, tall, wide, columns, half: share * wide, blind, stairs: kind === KIND.flats && len > 18 && floors > 2 && side > 0.4 });
    }
  }
  return list;
}

/** 0 to 4: which of five a column is; 2 is the staircase. */
export const columnOf = (h: Home, column: number) => (column + Math.floor(h.random * 5)) % 5;
