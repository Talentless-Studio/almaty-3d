/** What a city puts up for everybody: the metro, fountains, monuments, kiosks, machines. */
import type { Mold, Point, Tone } from './mold.ts';
import { ball, beam, BLACK, block, BOARD, BRONZE, CLEAR, CONCRETE, DARK, DIM, disc, face, GRANITE, IRON, jet, lathe, LED, lid, loft, type Made, model, OWN, poster, RED, taper, three, tube, wall, WHITE, word, wordWide, ZINC } from './models-parts.ts';
import type { Kind } from './things.ts';

const pick = <T>(list: readonly T[], tone: number): T => list[Math.min(Math.floor(tone * list.length), list.length - 1)];
const GREY: Made = ['polish', [0.23, 0.215, 0.205]];

// ---------------------------------------------------------------- metro

const M_RED: Made = ['glow', [0.34, 0.004, 0.006]];
/** Glass behind which a lamp burns until midnight. */
const OPEN: Made = ['pane', [0.5, 0.56, 0.58], 0.3];
const SAND: Made = ['polish', [0.5, 0.42, 0.31]];
/** A red M on a white disc with a rim of light blue; n = +1 it looks to +y, -1 to -y. */
function emblem(m: Mold, x: number, y: number, z: number, r: number, n: 1 | -1, sides: number): void {
  disc(m, [x, y, z], [0, n, 0], r, sides, ['steel', [0.09, 0.36, 0.52]]);
  disc(m, [x, y + n * 0.012, z], [0, n, 0], r * 0.88, sides, ['glow', [0.95, 0.95, 0.93]]);
  const size = r * 1.05;
  word(m, 'М', [x + n * size * 0.36, y + n * 0.03, z - size * 0.52], [-n, 0], size, M_RED, 0.2);
}
/** `leaves` pairs of glass doors in a frame, between x0 and x1; they look to +y. */
function portal(m: Mold, x0: number, x1: number, y: number, z: number, tall: number, leaves: number, fine: boolean): void {
  wall(m, [x1, y], [x0, y], z, z + tall, OPEN);
  const wide = (x1 - x0) / leaves;
  for (let k = 0; k <= leaves; k++) block(m, x0 + k * wide, y + 0.03, z, 0.09, 0.08, tall, ZINC, 'flr');
  for (const h of [2.15, tall - 0.08]) block(m, (x0 + x1) / 2, y + 0.03, z + h, x1 - x0, 0.07, 0.08, ZINC, 'ftd');
  if (!fine) return;
  for (let k = 0; k < leaves; k++) {
    const x = x0 + (k + 0.5) * wide;
    block(m, x, y + 0.03, z, 0.05, 0.06, 2.15, ZINC, 'flr');
    block(m, x, y + 0.03, z, wide, 0.05, 0.14, ZINC, 'ft');
    for (const s of [-1, 1]) tube(m, [[x + s * 0.1, y + 0.06, z + 0.85], [x + s * 0.1, y + 0.12, z + 0.88], [x + s * 0.1, y + 0.12, z + 1.32], [x + s * 0.1, y + 0.06, z + 1.35]], 0.015, 5, ZINC);
  }
}
/** Two steps with a rail in the middle and at both ends. */
function steps(m: Mold, wide: number, y: number, fine: boolean): void {
  for (const k of [0, 1]) block(m, 0, y + 0.45 - k * 0.17, k * 0.15, wide, 0.9 - k * 0.34, 0.15, GREY, 'flrt');
  if (!fine) return;
  for (const x of [-wide / 2 + 0.08, 0, wide / 2 - 0.08]) {
    tube(m, [[x, y + 0.08, 1.15], [x, y + 0.5, 1.15], [x, y + 0.95, 0.88], [x, y + 0.98, 0]], 0.022, 6, ZINC);
    tube(m, [[x, y + 0.5, 0.3], [x, y + 0.5, 1.15]], 0.018, 5, ZINC);
  }
}
const metros: Kind = {
  models: [
    // only the sign
    model((m) => {
      lathe(m, 0, 0, [[0.34, 0], [0.34, 0.08], [0.11, 0.1], [0.095, 3.5], [0.13, 3.52], [0.13, 3.6]], 10, DARK, true);
      loft(m, [[0, 0, 3.55, 0.62, 0.09], [0, 0, 3.6, 0.64, 0.1]], 4, DARK, true);
      // a drum on edge
      tube(m, [[0, -0.11, 4.18], [0, 0.11, 4.18]], 0.66, 20, DARK);
      emblem(m, 0, 0.112, 4.18, 0.64, 1, 24);
      emblem(m, 0, -0.112, 4.18, 0.64, -1, 24);
      word(m, 'МЕТРО', [wordWide('МЕТРО') * 0.1, 0.115, 3.24], [-1, 0], 0.2, WHITE, 0.17);
      word(m, 'МЕТРО', [-wordWide('МЕТРО') * 0.1, -0.115, 3.24], [1, 0], 0.2, WHITE, 0.17);
      block(m, 0, 0, 3.18, 0.98, 0.21, 0.32, ['steel', [0.012, 0.045, 0.14]]);
    }, (m) => {
      block(m, 0, 0, 0, 0.2, 0.2, 3.5, DARK, 'fblr');
      block(m, 0, 0, 3.18, 0.98, 0.21, 0.32, ['steel', [0.012, 0.045, 0.14]], 'fb');
      emblem(m, 0, 0.11, 4.18, 0.64, 1, 10);
      emblem(m, 0, -0.11, 4.18, 0.64, -1, 10);
    }, 60, 380),
    // the pavilion: brown granite to the waist, green glass on steel over it, higher in front
    model((m) => {
      const [w, d] = [2.6, 4.4];
      const roof = (y: number) => 2.9 + ((y + d) / (2 * d)) * 1.25;
      block(m, 0, 0, 0, 2 * w + 0.2, 2 * d, 0.3, GREY, 'fblrt');
      steps(m, 2 * w, d, true);
      for (const s of [-1, 1]) {
        block(m, s * w, -0.1, 0.3, 0.3, 2 * d - 0.2, 0.95, RED);
        block(m, s * w, -0.1, 1.25, 0.36, 2 * d - 0.16, 0.06, GREY);
      }
      block(m, 0, -d + 0.15, 0.3, 2 * w, 0.3, 0.95, RED);
      block(m, 0, -d + 0.15, 1.25, 2 * w + 0.3, 0.36, 0.06, GREY);
      const GREEN: Made = ['pane', [0.35, 0.8, 0.62], 0];
      for (let k = 0; k < 6; k++) {
        const [y0, y1] = [-d + 0.1 + (k * (2 * d - 0.2)) / 6, -d + 0.1 + ((k + 1) * (2 * d - 0.2)) / 6];
        for (const s of [-1, 1]) {
          const x = s * w;
          if (s > 0) face(m, [x, y0, 1.3], [x, y1, 1.3], [x, y1, roof(y1)], [x, y0, roof(y0)], GREEN);
          else face(m, [x, y1, 1.3], [x, y0, 1.3], [x, y0, roof(y0)], [x, y1, roof(y1)], GREEN);
          block(m, x, y0, 1.3, 0.1, 0.08, roof(y0) - 1.3, ZINC, 'fblr');
        }
        face(m, [-w - 0.25, y0, roof(y0) + 0.16], [w + 0.25, y0, roof(y0) + 0.16], [w + 0.25, y1, roof(y1) + 0.16], [-w - 0.25, y1, roof(y1) + 0.16], ['pane', [0.35, 0.8, 0.62], 1]);
        beam(m, [-w - 0.2, y0, roof(y0) + 0.06], [w + 0.2, y0, roof(y0) + 0.06], 0.08, 0.16, ZINC);
      }
      // it goes on over the steps
      face(m, [-w - 0.25, d - 0.1, roof(d) + 0.15], [w + 0.25, d - 0.1, roof(d) + 0.15], [w + 0.25, d + 1.3, roof(d) + 0.34], [-w - 0.25, d + 1.3, roof(d) + 0.34], ['pane', [0.35, 0.8, 0.62], 1]);
      for (const x of [-w, -w / 3, w / 3, w]) beam(m, [x, -d, roof(-d) + 0.08], [x, d + 1.3, roof(d) + 0.26], 0.07, 0.12, ZINC);
      beam(m, [-w - 0.25, d + 1.3, roof(d) + 0.28], [w + 0.25, d + 1.3, roof(d) + 0.28], 0.08, 0.2, ZINC);
      wall(m, [-w, -d + 0.1], [w, -d + 0.1], 1.3, roof(-d), GREEN);
      portal(m, -w + 0.15, w - 0.15, d - 0.25, 0.3, 2.65, 3, true);
      block(m, 0, d - 0.2, 2.95, 2 * w - 0.1, 0.3, 0.72, SAND);
      word(m, 'МЕТРО', [wordWide('МЕТРО') * 0.21 + 0.45, d - 0.04, 3.1], [-1, 0], 0.42, ['steel', [0.02, 0.022, 0.05]], 0.17);
      emblem(m, wordWide('МЕТРО') * 0.21 + 0.95, d - 0.04, 3.31, 0.28, 1, 16);
      block(m, 0, d - 0.55, 2.9, 3.6, 0.1, 0.04, LED, 'd');
    }, (m) => {
      const [w, d] = [2.6, 4.4];
      const top = [2.95, 4.2];
      const GREEN: Made = ['pane', [0.35, 0.8, 0.62], 0];
      block(m, 0, 0, 0, 2 * w + 0.2, 2 * d, 0.3, GREY, 'fblrt');
      for (const s of [-1, 1]) {
        block(m, s * w, 0, 0.3, 0.3, 2 * d, 0.95, RED, s > 0 ? 'rt' : 'lt');
        if (s > 0) face(m, [w, -d, 1.25], [w, d, 1.25], [w, d, top[1]], [w, -d, top[0]], GREEN);
        else face(m, [-w, d, 1.25], [-w, -d, 1.25], [-w, -d, top[0]], [-w, d, top[1]], GREEN);
      }
      block(m, 0, -d + 0.15, 0.3, 2 * w, 0.3, 0.95, RED, 'b');
      wall(m, [-w, -d], [w, -d], 1.25, top[0], GREEN);
      face(m, [-w - 0.25, -d, top[0] + 0.1], [w + 0.25, -d, top[0] + 0.1], [w + 0.25, d + 1.3, top[1] + 0.3], [-w - 0.25, d + 1.3, top[1] + 0.3], GREEN);
      portal(m, -w + 0.15, w - 0.15, d - 0.25, 0.3, 2.65, 3, false);
      block(m, 0, d - 0.2, 2.95, 2 * w - 0.1, 0.3, 0.72, SAND, 'f');
      word(m, 'МЕТРО', [wordWide('МЕТРО') * 0.21 + 0.45, d - 0.04, 3.1], [-1, 0], 0.42, ['steel', [0.02, 0.022, 0.05]], 0.17);
      steps(m, 2 * w, d, false);
    }, 60, 340),
    // the same doors in the wall of a house
    model((m) => {
      steps(m, 4.9, 0.12, true);
      for (const s of [-1, 1]) block(m, s * 2.2, 0.14, 0, 0.5, 0.36, 3, RED);
      block(m, 0, 0.1, 0.3, 3.9, 0.16, 0.02, GREY, 'ft');
      portal(m, -1.95, 1.95, 0.08, 0.3, 2.6, 3, true);
      block(m, 0, 0.2, 2.9, 5.1, 0.5, 0.74, SAND);
      word(m, 'МЕТРО', [wordWide('МЕТРО') * 0.21 + 0.4, 0.46, 3.06], [-1, 0], 0.42, ['steel', [0.02, 0.022, 0.05]], 0.17);
      emblem(m, wordWide('МЕТРО') * 0.21 + 0.9, 0.46, 3.27, 0.28, 1, 16);
      block(m, 0, 0.32, 2.88, 3.4, 0.1, 0.03, LED, 'd');
    }, (m) => {
      for (const s of [-1, 1]) block(m, s * 2.2, 0.14, 0, 0.5, 0.36, 3, RED, 'flr');
      portal(m, -1.95, 1.95, 0.08, 0.3, 2.6, 3, false);
      block(m, 0, 0.2, 2.9, 5.1, 0.5, 0.74, SAND, 'flrtd');
      word(m, 'МЕТРО', [wordWide('МЕТРО') * 0.21 + 0.4, 0.46, 3.06], [-1, 0], 0.42, ['steel', [0.02, 0.022, 0.05]], 0.17);
      steps(m, 4.9, 0.12, false);
    }, 50, 300),
  ],
  which: (_t, sort) => (sort === 1 ? 1 : sort === 2 ? 2 : 0),
};

// ---------------------------------------------------------------- water and monuments

const straight = (x: number, y: number, z: number, tall: number): Point[] => [[x, y, z], [x, y, z + tall * 0.5], [x, y, z + tall]];
const WATER: Made = ['water', [0.03, 0.055, 0.055]];
const fountains: Kind = {
  models: [model((m) => {
    const R = 2.6;
    lathe(m, 0, 0, [[R + 0.16, 0], [R + 0.16, 0.1], [R, 0.12], [R - 0.05, 0.44], [R + 0.1, 0.47], [R + 0.1, 0.55], [R - 0.28, 0.55], [R - 0.3, 0.2]], 28, GRANITE, true);
    disc(m, [0, 0, 0.4], [0, 0, 1], R - 0.29, 24, WATER);
    lathe(m, 0, 0, [[0.42, 0.3], [0.42, 0.52], [0.2, 0.62], [0.16, 1.05], [0.25, 1.2], [0.86, 1.42], [0.92, 1.52], [0.82, 1.52], [0.3, 1.36]], 18, GRANITE, true);
    disc(m, [0, 0, 1.47], [0, 0, 1], 0.84, 18, WATER);
    jet(m, straight(0, 0, 1.45, 1.4), [0.05, 0.08, 0.15], 0.1);
    jet(m, straight(0, 0, 1.45, 1.45).reverse(), [0.06, 0.2, 0.3], 0.6, undefined, true);
    for (let k = 0; k < 10; k++) {
      const [c, s] = [Math.cos((k / 10) * 2 * Math.PI), Math.sin((k / 10) * 2 * Math.PI)];
      // from the rim to the middle
      jet(m, [0, 0.14, 0.3, 0.5, 0.7, 0.86, 1].map((t) => { const r = (R - 0.45) * (1 - t) + 1.05 * t; return [c * r, s * r, 0.42 + 4 * 0.85 * t * (1 - t)] as Point; }), [0.03, 0.035, 0.04, 0.045, 0.05, 0.055, 0.07], k * 0.09);
      // and over the edge of the upper bowl
      const [a, b] = [Math.cos(((k + 0.5) / 10) * 2 * Math.PI), Math.sin(((k + 0.5) / 10) * 2 * Math.PI)];
      jet(m, [[a * 0.9, b * 0.9, 1.5], [a * 1.0, b * 1.0, 1.25], [a * 1.06, b * 1.06, 0.42]], 0.09, k * 0.09, undefined, true);
    }
  }, (m) => {
    lathe(m, 0, 0, [[2.65, 0], [2.6, 0.55], [2.32, 0.55]], 14, GRANITE, true);
    disc(m, [0, 0, 0.45], [0, 0, 1], 2.35, 12, WATER);
    lathe(m, 0, 0, [[0.25, 0.4], [0.2, 1.1], [0.9, 1.5]], 7, GRANITE, true);
    jet(m, straight(0, 0, 1.45, 1.5), 0.18, 0.1);
  }, 45, 220)],
};

/** Rings of a body: height, half width, half depth, how far it leans forward; `k` = size of a man, x and z = where he stands. */
const body = (m: Mold, k: number, z: number, rings: readonly (readonly number[])[], sides: number, made: Made, x = 0) => loft(m, rings.map(([h, w, d, y = 0]) => [x, y * k, z + h * k, w * k, d * k] as const), sides, made);
/** A man in a chapan with a book, `k` times as tall as in life. */
function poet(m: Mold, k: number, z: number, fine: boolean): void {
  const n = fine ? 14 : 6;
  body(m, k, z, [[0, 0.3, 0.25], [0.3, 0.285, 0.225], [0.75, 0.235, 0.175], [1.02, 0.215, 0.16], [1.22, 0.235, 0.16], [1.37, 0.235, 0.14], [1.45, 0.17, 0.11], [1.5, 0.07, 0.075], [1.55, 0.06, 0.066]], n, BRONZE);
  body(m, k, z, [[1.53, 0.045, 0.055, 0.015], [1.57, 0.066, 0.082, 0.02], [1.65, 0.079, 0.1, 0.012], [1.72, 0.08, 0.1, 0.005], [1.8, 0.045, 0.06], [1.82, 0, 0]], fine ? 12 : 5, BRONZE);
  // a round hat with a rim of fur
  body(m, k, z, [[1.685, 0.09, 0.112], [1.7, 0.108, 0.13], [1.745, 0.106, 0.128], [1.76, 0.088, 0.108], [1.86, 0.06, 0.075], [1.89, 0, 0]], fine ? 12 : 5, BRONZE);
  if (!fine) return;
  const p = (x: number, y: number, h: number): Point => [x * k, y * k, z + h * k];
  tube(m, [p(0.22, 0, 1.38), p(0.3, 0.0, 1.12), p(0.2, 0.2, 1.05), p(0.1, 0.24, 1.09)], [0.07 * k, 0.075 * k, 0.07 * k, 0.03 * k], 8, BRONZE);
  tube(m, [p(-0.22, 0, 1.38), p(-0.31, -0.01, 1.08), p(-0.3, 0.09, 0.84), p(-0.29, 0.12, 0.74)], [0.07 * k, 0.075 * k, 0.07 * k, 0.03 * k], 8, BRONZE);
  // the book, the open edge of the coat, the belt
  beam(m, p(0.12, 0.25, 1.06), p(0.04, 0.25, 1.24), 0.05 * k, 0.15 * k, BRONZE);
  for (const s of [-1, 1]) tube(m, [p(s * 0.05, 0.12, 1.42), p(s * 0.035, 0.165, 1.2), p(s * 0.03, 0.17, 1.0), p(s * 0.05, 0.215, 0.5), p(s * 0.07, 0.255, 0.03)], 0.014 * k, 5, BRONZE);
  body(m, k, z, [[0.99, 0.222, 0.168], [1.0, 0.23, 0.175], [1.05, 0.228, 0.174], [1.06, 0.22, 0.166]], n, BRONZE);
  for (const s of [-1, 1]) loft(m, [[s * 0.1 * k, 0.2 * k, z, 0.06 * k, 0.13 * k], [s * 0.1 * k, 0.2 * k, z + 0.05 * k, 0.055 * k, 0.12 * k], [s * 0.1 * k, 0.19 * k, z + 0.09 * k, 0, 0]], 8, BRONZE);
  loft(m, [[0, 0.085 * k, z + 1.55 * k, 0.035 * k, 0.02 * k], [0, 0.1 * k, z + 1.6 * k, 0.018 * k, 0.025 * k], [0, 0.1 * k, z + 1.66 * k, 0.01 * k, 0.012 * k]], 6, BRONZE);
}
/** Head and shoulders. */
function bust(m: Mold, k: number, z: number, fine: boolean): void {
  const n = fine ? 14 : 6;
  body(m, k, z, [[0, 0.12, 0.09], [0.06, 0.17, 0.12], [0.2, 0.245, 0.15], [0.31, 0.235, 0.14], [0.39, 0.15, 0.105], [0.44, 0.07, 0.075], [0.49, 0.062, 0.068]], n, BRONZE);
  body(m, k, z, [[0.47, 0.045, 0.055, 0.015], [0.51, 0.066, 0.082, 0.02], [0.59, 0.079, 0.1, 0.012], [0.67, 0.081, 0.102], [0.745, 0.05, 0.068, -0.008], [0.765, 0, 0, -0.01]], fine ? 12 : 6, BRONZE);
  if (!fine) return;
  // nose, brow, ears, moustache, lapels
  loft(m, [[0, 0.108 * k, z + 0.565 * k, 0.017 * k, 0.018 * k], [0, 0.112 * k, z + 0.585 * k, 0.014 * k, 0.018 * k], [0, 0.1 * k, z + 0.635 * k, 0.008 * k, 0.012 * k]], 6, BRONZE);
  tube(m, [[-0.05 * k, 0.088 * k, z + 0.637 * k], [0, 0.103 * k, z + 0.643 * k], [0.05 * k, 0.088 * k, z + 0.637 * k]], 0.011 * k, 5, BRONZE);
  tube(m, [[-0.035 * k, 0.092 * k, z + 0.545 * k], [0, 0.108 * k, z + 0.555 * k], [0.035 * k, 0.092 * k, z + 0.545 * k]], 0.009 * k, 5, BRONZE);
  for (const s of [-1, 1]) {
    ball(m, s * 0.082 * k, -0.005 * k, z + 0.6 * k, 0.022 * k, 6, BRONZE, 1.3);
    tube(m, [[s * 0.05 * k, 0.07 * k, z + 0.43 * k], [s * 0.09 * k, 0.12 * k, z + 0.34 * k], [s * 0.02 * k, 0.15 * k, z + 0.17 * k]], 0.014 * k, 5, BRONZE);
  }
}
const lines = (m: Mold, wide: number, y: number, z: number, n: number, made: Made) => {
  for (let k = 0; k < n; k++) wall(m, [(wide / 2) * (k % 2 ? 0.8 : 1), y], [(-wide / 2) * (k % 2 ? 0.8 : 1), y], z - k * 0.11, z - k * 0.11 + 0.045, made);
};
const GOLD: Made = ['bronze', [0.42, 0.27, 0.085]];
const statues: Kind = {
  models: [model((m) => {
    block(m, 0, 0, 0, 2.6, 2.6, 0.16, GREY, 'fblrt');
    block(m, 0, 0, 0.16, 1.9, 1.9, 0.16, GREY, 'fblrt');
    taper(m, 0, 0, 0.32, 2.2, [1.24, 1.24], [1.04, 1.04], RED);
    block(m, 0, 0, 2.2, 1.18, 1.18, 0.14, RED);
    lines(m, 0.62, 0.592, 1.5, 3, GOLD);
    poet(m, 1.45, 2.34, true);
  }, (m) => {
    block(m, 0, 0, 0, 2.3, 2.3, 0.3, GREY, 'fblrt');
    taper(m, 0, 0, 0.3, 2.34, [1.24, 1.24], [1.1, 1.1], RED);
    poet(m, 1.45, 2.34, false);
  }, 45, 260), model((m) => {
    block(m, 0, 0, 0, 1.5, 1.5, 0.14, GREY, 'fblrt');
    block(m, 0, 0, 0.14, 0.92, 0.92, 0.12, BLACK, 'fblrt');
    taper(m, 0, 0, 0.26, 1.78, [0.66, 0.6], [0.56, 0.5], BLACK);
    lines(m, 0.38, 0.297, 1.25, 4, GOLD);
    bust(m, 1.35, 1.78, true);
  }, (m) => {
    block(m, 0, 0, 0, 1.5, 1.5, 0.14, GREY, 'fblrt');
    taper(m, 0, 0, 0.14, 1.78, [0.68, 0.62], [0.56, 0.5], BLACK, 'fblr');
    bust(m, 1.35, 1.78, false);
  }, 40, 200)],
  which: (tone) => (tone < 0.45 ? 0 : 1),
};
/** Red carnations on a step. */
const flowers = (m: Mold, x: number, y: number, z: number, n: number) => {
  for (let k = 0; k < n; k++) {
    const u = x + (k - (n - 1) / 2) * 0.13;
    beam(m, [u + 0.05, y - 0.16, z + 0.03], [u, y + 0.12, z + 0.045], 0.012, 0.012, ['steel', [0.03, 0.12, 0.03]], false);
    ball(m, u, y + 0.14, z + 0.05, 0.035, 5, ['steel', [0.5, 0.015, 0.03]]);
  }
};
const memorials: Kind = {
  models: [model((m) => {
    block(m, 0, 0.2, 0, 3, 2.2, 0.14, GREY, 'fblrt');
    block(m, 0, 0.05, 0.14, 2.2, 1.3, 0.14, GREY, 'fblrt');
    taper(m, 0, -0.1, 0.28, 3.1, [1.35, 0.4], [1.2, 0.3], BLACK);
    // a star of five beams, and names
    for (let k = 0; k < 5; k++) {
      const at = (a: number, r: number): Point => [Math.sin(a) * r, 0.085, 2.55 + Math.cos(a) * r];
      const a = (k / 5) * 2 * Math.PI;
      const tip = at(a, 0.24);
      const c: Point = [0, 0.13, 2.55];
      three(m, tip, c, at(a - Math.PI / 5, 0.095), GOLD);
      three(m, c, tip, at(a + Math.PI / 5, 0.095), GOLD);
    }
    lines(m, 0.86, 0.106, 1.95, 9, GOLD);
    flowers(m, 0, 0.45, 0.28, 7);
  }, (m) => {
    block(m, 0, 0.15, 0, 2.7, 2, 0.28, GREY, 'fblrt');
    taper(m, 0, -0.1, 0.28, 3.1, [1.35, 0.4], [1.2, 0.3], BLACK);
  }, 35, 200), model((m) => {
    // an obelisk
    block(m, 0, 0, 0, 2.6, 2.6, 0.14, GREY, 'fblrt');
    block(m, 0, 0, 0.14, 1.9, 1.9, 0.14, GREY, 'fblrt');
    block(m, 0, 0, 0.28, 1.2, 1.2, 0.75, GREY);
    taper(m, 0, 0, 1.03, 5.1, [0.86, 0.86], [0.5, 0.5], GREY);
    taper(m, 0, 0, 5.1, 5.5, [0.5, 0.5], [0.02, 0.02], GREY);
    block(m, 0, 0.605, 0.42, 0.8, 0.02, 0.48, BRONZE);
    lines(m, 0.58, 0.618, 0.76, 3, GOLD);
    lathe(m, 0, 0, [[0.6, 1.03], [0.6, 1.1], [0.5, 1.16]], 16, BRONZE, true);
    flowers(m, 0, 0.75, 0.28, 5);
  }, (m) => {
    block(m, 0, 0, 0, 2.2, 2.2, 0.28, GREY, 'fblrt');
    block(m, 0, 0, 0.28, 1.2, 1.2, 0.75, GREY, 'fblrt');
    taper(m, 0, 0, 1.03, 5.4, [0.86, 0.86], [0.4, 0.4], GREY, 'fblrt');
  }, 40, 280), model((m) => {
    // a boulder with a plate
    loft(m, [[0, 0, 0, 0.72, 0.46], [0.02, 0, 0.3, 0.76, 0.48], [-0.05, 0, 0.7, 0.66, 0.4], [-0.02, -0.03, 1.02, 0.44, 0.27], [0.04, -0.04, 1.16, 0.16, 0.1], [0.05, -0.04, 1.18, 0, 0]], 9, GRANITE);
    beam(m, [0.28, 0.47, 0.55], [-0.3, 0.47, 0.55], 0.03, 0.42, BRONZE);
    lines(m, 0.42, 0.492, 0.66, 3, GOLD);
  }, null, 40, 120)],
  which: (tone) => (tone < 0.45 ? 0 : tone < 0.7 ? 1 : 2),
};
/** The crown of a yurt, which is also on the coat of arms. */
function shanyrak(m: Mold, z: number, r: number, fine: boolean): void {
  const n = fine ? 28 : 12;
  tube(m, Array.from({ length: n + 1 }, (_, k) => [Math.cos((k / n) * 2 * Math.PI) * r, 0, z + Math.sin((k / n) * 2 * Math.PI) * r]), 0.075, fine ? 7 : 4, BRONZE);
  const arcs = fine ? [-0.17, 0, 0.17] : [0];
  for (const turn of [Math.PI / 4, -Math.PI / 4]) for (const o of arcs) {
    const half = Math.sqrt(1 - (o * 1.3) ** 2) * r;
    tube(m, [-1, -0.6, 0, 0.6, 1].map((t) => { const [u, v] = [t * half, o * r * 1.3]; return [Math.cos(turn) * u - Math.sin(turn) * v, 0.36 * r * (1 - t * t), z + Math.sin(turn) * u + Math.cos(turn) * v] as Point; }), 0.035, fine ? 6 : 3, BRONZE);
  }
}
const sculptures: Kind = {
  models: [model((m) => {
    // the city is named after them
    block(m, 0, 0, 0, 1.7, 1.7, 0.18, GREY, 'fblrt');
    lathe(m, 0, 0, [[0.62, 0.18], [0.62, 0.62], [0, 0.62]], 24, BLACK, true);
    lathe(m, 0, 0, [[0.06, 0.66], [0.26, 0.62], [0.52, 0.74], [0.7, 1.05], [0.74, 1.35], [0.66, 1.64], [0.48, 1.81], [0.27, 1.85], [0.1, 1.76], [0, 1.68]], 22, BRONZE);
    tube(m, [[0, 0, 1.68], [0.02, 0, 1.92], [0.1, 0.02, 2.12]], [0.03, 0.026, 0.035], 6, BRONZE);
    loft(m, [[0.06, 0, 1.98, 0.02, 0.02], [0.24, 0, 2.03, 0.12, 0.13], [0.42, 0, 2.1, 0.1, 0.1], [0.56, 0, 2.16, 0, 0]], 8, BRONZE);
  }, (m) => {
    block(m, 0, 0, 0, 1.7, 1.7, 0.18, GREY, 'fblrt');
    lathe(m, 0, 0, [[0.62, 0.18], [0.62, 0.62]], 8, BLACK, true);
    lathe(m, 0, 0, [[0.26, 0.62], [0.7, 1.05], [0.7, 1.5], [0.3, 1.85], [0, 1.72]], 8, BRONZE);
  }, 35, 170), model((m) => {
    block(m, 0, 0, 0, 1.8, 1.2, 0.2, GREY, 'fblrt');
    taper(m, 0, 0, 0.2, 0.95, [0.8, 0.6], [0.6, 0.42], BLACK);
    shanyrak(m, 1.92, 0.95, true);
  }, (m) => {
    block(m, 0, 0, 0, 1.8, 1.2, 0.2, GREY, 'fblrt');
    taper(m, 0, 0, 0.2, 0.95, [0.8, 0.6], [0.6, 0.42], BLACK);
    shanyrak(m, 1.92, 0.95, false);
  }, 35, 170), model((m) => {
    // a man of stone, as they stand in the steppe: a face, two hands and a cup
    const STONE: Made = ['granite', [0.3, 0.27, 0.23]];
    loft(m, [[0, 0, 0, 0.8, 0.8], [0, 0, 0.1, 0.72, 0.72], [0, 0, 0.14, 0, 0]], 12, ['granite', [0.2, 0.19, 0.17]]);
    loft(m, [[0, 0, 0.08, 0.27, 0.17], [0.01, 0, 0.6, 0.29, 0.19], [0, 0, 1.05, 0.3, 0.19], [0, 0, 1.24, 0.24, 0.16], [0, 0, 1.31, 0.14, 0.13], [0, 0.01, 1.4, 0.16, 0.15], [0, 0.01, 1.6, 0.17, 0.155], [0, 0, 1.73, 0.12, 0.11], [0, 0, 1.78, 0, 0]], 11, STONE);
    for (const s of [-1, 1]) tube(m, [[s * 0.27, 0.04, 1.1], [s * 0.27, 0.12, 0.8], [s * 0.07, 0.2, 0.78]], 0.045, 5, STONE);
    lathe(m, 0, 0.21, [[0.035, 0.76], [0.05, 0.86], [0, 0.86]], 7, STONE);
    tube(m, [[-0.09, 0.145, 1.57], [0, 0.17, 1.56], [0, 0.185, 1.48]], 0.018, 5, STONE);
    tube(m, [[0.09, 0.145, 1.57], [0, 0.17, 1.56]], 0.018, 5, STONE);
    tube(m, [[-0.06, 0.155, 1.42], [0, 0.175, 1.44], [0.06, 0.155, 1.42]], 0.014, 5, STONE);
  }, null, 40, 120)],
  which: (tone) => (tone < 0.4 ? 0 : tone < 0.72 ? 1 : 2),
};

// ---------------------------------------------------------------- kiosks and machines

/** Pots on a shelf, bread, a lamp: what one sees behind a window that is open. */
const kiosks: Kind = {
  models: [model((m) => {
    // doner
    const [w, d, h] = [2.6, 2, 2.5];
    const CREAM: Made = ['sheet', [0.95, 0.95, 0.95], 1];
    block(m, 0, 0, 0, w + 0.1, d + 0.1, 0.14, CONCRETE, 'fblrt');
    wall(m, [w / 2, d / 2], [-w / 2, d / 2], 0.14, 1.02, CREAM);
    wall(m, [w / 2, d / 2], [0.98, d / 2], 1.02, h, CREAM);
    wall(m, [-0.98, d / 2], [-w / 2, d / 2], 1.02, h, CREAM);
    wall(m, [0.98, d / 2], [-0.98, d / 2], 2.1, h, CREAM);
    wall(m, [-w / 2, d / 2], [-w / 2, -d / 2], 0.14, h, CREAM);
    wall(m, [w / 2, -d / 2], [w / 2, d / 2], 0.14, h, CREAM);
    wall(m, [-w / 2, -d / 2], [w / 2, -d / 2], 0.14, h, CREAM);
    // the opening: dark, a lamp, meat on its spit
    const back = d / 2 - 0.75;
    wall(m, [0.98, back], [-0.98, back], 1.02, 2.1, ['pane', [0.95, 0.9, 0.75], 0.3]);
    for (const s of [-1, 1]) wall(m, s < 0 ? [0.98, d / 2] : [-0.98, back], s < 0 ? [0.98, back] : [-0.98, d / 2], 1.02, 2.1, ['steel', [0.16, 0.15, 0.14]]);
    lid(m, -0.98, back, 0.98, d / 2, 1.02, ZINC);
    lid(m, -0.98, back, 0.98, d / 2, 2.1, LED, true);
    lathe(m, 0.45, d / 2 - 0.42, [[0.05, 1.08], [0.1, 1.16], [0.17, 1.62], [0.15, 1.75], [0.04, 1.8]], 9, ['slat', [0.24, 0.085, 0.03]]);
    tube(m, [[0.45, d / 2 - 0.42, 1.02], [0.45, d / 2 - 0.42, 2.05]], 0.012, 5, ZINC);
    block(m, -0.3, d / 2 - 0.4, 1.02, 0.5, 0.35, 0.22, ZINC);
    block(m, 0, d / 2 + 0.17, 1.0, 2.1, 0.36, 0.04, ZINC);
    for (const s of [-1, 1]) block(m, s * 1.0, d / 2 + 0.01, 1.02, 0.06, 0.06, 1.1, WHITE, 'flr');
    // striped cloth over it
    for (let k = 0; k < 10; k++) {
      const [x1, x0] = [1.2 - k * 0.24, 0.96 - k * 0.24];
      const made: Made = ['cloth', k % 2 ? [0.62, 0.6, 0.55] : [0.42, 0.03, 0.025]];
      face(m, [x1, d / 2 + 0.95, 2.08], [x0, d / 2 + 0.95, 2.08], [x0, d / 2 + 0.02, 2.42], [x1, d / 2 + 0.02, 2.42], made);
      wall(m, [x1, d / 2 + 0.95], [x0, d / 2 + 0.95], 1.92, 2.08, made);
    }
    block(m, 0, 0, h, w + 0.2, d + 0.2, 0.1, DARK);
    block(m, 0, d / 2 - 0.05, h + 0.1, 2.2, 0.14, 0.52, ['steel', [0.36, 0.02, 0.018]]);
    word(m, 'ДОНЕР', [wordWide('ДОНЕР') * 0.17, d / 2 + 0.03, h + 0.2], [-1, 0], 0.34, ['glow', [1, 0.72, 0.2]], 0.19);
    poster(m, [-w / 2 - 0.02, 0.6], [-w / 2 - 0.02, -0.2], 0.95, 2.1, 1, 0.5);
    block(m, w / 2 + 0.02, -0.35, 0.16, 0.04, 0.8, 2, WHITE);
    block(m, -0.5, -d / 2 - 0.16, 1.7, 0.8, 0.28, 0.5, WHITE);
  }, (m) => {
    const [w, d, h] = [2.6, 2, 2.5];
    block(m, 0, 0, 0, w, d, h, ['sheet', [0.95, 0.95, 0.95], 1], 'fblrt');
    wall(m, [0.98, d / 2 + 0.02], [-0.98, d / 2 + 0.02], 1.02, 2.1, ['pane', [0.5, 0.5, 0.5], 0.3]);
    face(m, [1.2, d / 2 + 0.95, 2.05], [-1.2, d / 2 + 0.95, 2.05], [-1.2, d / 2, 2.42], [1.2, d / 2, 2.42], ['cloth', [0.5, 0.25, 0.22]]);
    block(m, 0, d / 2 - 0.05, h, 2.2, 0.14, 0.62, ['steel', [0.36, 0.02, 0.018]], 'fblr');
  }, 45, 200), model((m) => {
    // coffee to go: dark sheets, a front of wood
    const [w, d, h] = [2.8, 2, 2.6];
    const CLAD: Made = ['slat', [0.33, 0.19, 0.09]];
    block(m, 0, 0, 0, w, d, 0.12, DARK, 'fblrt');
    wall(m, [-w / 2, -d / 2], [w / 2, -d / 2], 0.12, h, DARK);
    for (const s of [-1, 1]) wall(m, s > 0 ? [w / 2, -d / 2] : [-w / 2, d / 2], s > 0 ? [w / 2, d / 2] : [-w / 2, -d / 2], 0.12, h, DARK);
    for (let k = 0; k < 7; k++) block(m, 0, d / 2 + 0.01, 0.14 + k * 0.125, w, 0.04, 0.115, CLAD, 'flrt');
    for (const s of [-1, 1]) for (let k = 0; k < 12; k++) block(m, s * (w / 2 - 0.16), d / 2 + 0.01, 1.02 + k * 0.125, 0.32, 0.04, 0.115, CLAD, 'flrt');
    wall(m, [w / 2 - 0.32, d / 2 - 0.02], [-w / 2 + 0.32, d / 2 - 0.02], 1.02, 2.2, ['pane', [0.6, 0.55, 0.45], 0.3]);
    for (const x of [-0.36, 0.36]) block(m, x, d / 2, 1.02, 0.05, 0.05, 1.18, DARK, 'flr');
    block(m, 0, d / 2 + 0.2, 1.0, w - 0.4, 0.42, 0.045, CLAD);
    block(m, 0, d / 2 + 0.1, 2.2, w, 0.3, 0.42, DARK);
    word(m, 'КОФЕ', [wordWide('КОФЕ') * 0.14, d / 2 + 0.27, 2.27], [-1, 0], 0.28, ['glow', [1, 0.86, 0.66]], 0.17);
    block(m, 0, 0, h, w + 0.1, d + 0.1, 0.07, DARK);
    block(m, 0, d / 2 + 0.1, 2.185, w - 0.5, 0.05, 0.015, LED, 'd');
    // a board on the pavement
    face(m, [1.75, 1.75, 0], [1.25, 1.75, 0], [1.25, 1.5, 0.85], [1.75, 1.5, 0.85], IRON);
    face(m, [1.25, 1.3, 0], [1.75, 1.3, 0], [1.75, 1.5, 0.85], [1.25, 1.5, 0.85], IRON);
    poster(m, [1.71, 1.735], [1.29, 1.735], 0.12, 0.14, 1, 0);
  }, (m) => {
    const [w, d, h] = [2.8, 2, 2.6];
    block(m, 0, 0, 0, w, d, h, DARK, 'fblrt');
    wall(m, [w / 2, d / 2 + 0.03], [-w / 2, d / 2 + 0.03], 0.1, 1.02, CLAD_FAR);
    wall(m, [w / 2 - 0.3, d / 2 + 0.03], [-w / 2 + 0.3, d / 2 + 0.03], 1.02, 2.2, ['pane', [0.6, 0.55, 0.45], 0.3]);
    block(m, 0, d / 2 + 0.1, 2.2, w, 0.3, 0.42, DARK, 'flrd');
  }, 45, 200)],
  which: (tone) => (tone < 0.6 ? 0 : 1),
  colour: (tone) => pick<Tone>([[0.55, 0.5, 0.4], [0.5, 0.5, 0.48], [0.4, 0.16, 0.05]], (tone * 6.1) % 1),
};
const CLAD_FAR: Made = ['slat', [0.33, 0.19, 0.09]];

const atms: Kind = {
  models: [model((m) => {
    const [w, d] = [0.68, 0.62];
    block(m, 0, 0, 0, w + 0.04, d, 0.08, IRON, 'fblrt');
    block(m, 0, -0.04, 0.08, w, d - 0.08, 0.86, ['steel', [0.42, 0.43, 0.44]]);
    // a sloping desk with keys, a screen over it
    face(m, [w / 2, 0.27, 0.94], [-w / 2, 0.27, 0.94], [-w / 2, 0.02, 1.02], [w / 2, 0.02, 1.02], ['steel', [0.42, 0.43, 0.44]]);
    face(m, [0.1, 0.225, 0.965], [-0.1, 0.225, 0.965], [-0.1, 0.075, 1.012], [0.1, 0.075, 1.012], IRON);
    block(m, 0, -0.14, 0.94, w, 0.34, 0.62, ['steel', [0.42, 0.43, 0.44]]);
    face(m, [0.2, 0.034, 1.1], [-0.2, 0.034, 1.1], [-0.2, 0.034, 1.4], [0.2, 0.034, 1.4], ['glow', [0.2, 0.42, 0.62]]);
    wall(m, [-0.24, 0.034], [-0.31, 0.034], 1.14, 1.22, IRON);
    wall(m, [0.31, 0.034], [0.24, 0.034], 1.2, 1.24, LED);
    block(m, 0, -0.04, 1.56, w + 0.04, d - 0.06, 0.34, OWN);
    wall(m, [0.24, 0.242], [-0.24, 0.242], 1.68, 1.78, WHITE);
  }, (m) => {
    block(m, 0, -0.04, 0, 0.68, 0.5, 1.56, ['steel', [0.42, 0.43, 0.44]], 'fblr');
    block(m, 0, -0.04, 1.56, 0.72, 0.56, 0.34, OWN, 'fblrt');
  }, 22, 90)],
  colour: (tone) => pick<Tone>([[0.03, 0.17, 0.1], [0.42, 0.03, 0.03], [0.02, 0.1, 0.32], [0.55, 0.33, 0.03]], tone),
};
const parcels: Kind = {
  models: [model((m) => {
    const [w, d, h] = [2.52, 0.6, 2.1];
    block(m, 0, 0, 0, w + 0.06, d, 0.08, IRON, 'fblrt');
    block(m, 0, 0, 0.08, w, d, h, DARK);
    // doors of three sizes, a finger apart
    const rows = [0.18, 0.18, 0.3, 0.3, 0.42, 0.58];
    for (let c = 0; c < 6; c++) {
      if (c === 3) continue;
      let z = 0.12;
      for (let r = 0; r < rows.length; r++) {
        const tall = rows[(r + c * 2) % rows.length] * 1.04;
        wall(m, [w / 2 - 0.02 - c * 0.42, d / 2 + 0.015], [w / 2 - 0.4 - c * 0.42, d / 2 + 0.015], z, z + tall - 0.02, OWN);
        wall(m, [w / 2 - 0.34 - c * 0.42, d / 2 + 0.02], [w / 2 - 0.37 - c * 0.42, d / 2 + 0.02], z + tall / 2 - 0.05, z + tall / 2 + 0.02, IRON);
        z += tall;
      }
    }
    const x = w / 2 - 0.21 - 3 * 0.42;
    wall(m, [x + 0.14, d / 2 + 0.012], [x - 0.14, d / 2 + 0.012], 1.25, 1.62, ['glow', [0.25, 0.5, 0.62]]);
    wall(m, [x + 0.12, d / 2 + 0.012], [x - 0.12, d / 2 + 0.012], 0.98, 1.12, ZINC);
    block(m, 0, 0.14, h + 0.08, w + 0.1, d + 0.36, 0.07, OWN);
    block(m, 0, d / 2 + 0.2, h + 0.065, w - 0.4, 0.05, 0.015, LED, 'd');
  }, (m) => {
    block(m, 0, 0, 0, 2.52, 0.6, 2.16, DARK, 'blr');
    wall(m, [1.26, 0.3], [-1.26, 0.3], 0, 2.16, OWN);
    block(m, 0, 0.14, 2.16, 2.62, 0.96, 0.07, OWN, 'fblrtd');
  }, 24, 120)],
  colour: (tone) => pick<Tone>([[0.55, 0.55, 0.53], [0.05, 0.3, 0.26], [0.55, 0.34, 0.03], [0.24, 0.25, 0.27]], tone),
};
const chargers: Kind = {
  models: [model((m) => {
    block(m, 0, 0, 0, 0.5, 0.36, 0.1, CONCRETE, 'fblrt');
    block(m, 0, 0, 0.1, 0.4, 0.24, 1.62, WHITE);
    wall(m, [0.17, 0.124], [-0.17, 0.124], 0.95, 1.66, IRON);
    wall(m, [0.12, 0.128], [-0.12, 0.128], 1.3, 1.52, ['glow', [0.3, 0.55, 0.6]]);
    for (const s of [-1, 1]) wall(m, s > 0 ? [0.204, -0.1] : [-0.204, 0.1], s > 0 ? [0.204, 0.1] : [-0.204, -0.1], 0.3, 1.66, ['glow', [0.05, 0.75, 0.32]]);
    tube(m, [[0.23, 0.02, 1.2], [0.34, 0.08, 1.0], [0.36, 0.12, 0.5], [0.24, 0.16, 0.22], [0.08, 0.17, 0.4], [0.05, 0.15, 0.98]], 0.018, 6, IRON);
    beam(m, [0.05, 0.13, 0.94], [0.05, 0.2, 1.08], 0.06, 0.05, IRON);
  }, null, 40, 110)],
};
const toilets: Kind = {
  models: [model((m) => {
    const [w, d, h] = [4.2, 2.3, 2.55];
    block(m, 0, 0, 0, w + 0.2, d + 0.2, 0.14, CONCRETE, 'fblrt');
    block(m, 0, 0, 0.14, w, d, h, OWN, 'fblr');
    block(m, 0, 0.12, h + 0.14, w + 0.3, d + 0.55, 0.12, DARK);
    for (const [x, sign] of [[1.35, 0], [0, 1], [-1.35, 2]]) {
      block(m, x, d / 2 + 0.02, 0.16, 0.9, 0.05, 2.02, ['steel', [0.42, 0.43, 0.44]], 'flrt');
      wall(m, [x + 0.12, d / 2 + 0.05], [x - 0.12, d / 2 + 0.05], 1.45, 1.69, ['steel', [0.015, 0.07, 0.27]]);
      disc(m, [x, d / 2 + 0.055, 1.635], [0, 1, 0], 0.022, 7, WHITE);
      if (sign === 1) block(m, x, d / 2 + 0.055, 1.49, 0.07, 0.006, 0.11, WHITE, 'f');
      else face(m, [x + (sign ? 0.05 : 0.02), d / 2 + 0.056, 1.49], [x - (sign ? 0.05 : 0.02), d / 2 + 0.056, 1.49], [x - (sign ? 0.018 : 0.045), d / 2 + 0.056, 1.605], [x + (sign ? 0.018 : 0.045), d / 2 + 0.056, 1.605], WHITE);
      block(m, x - 0.36, d / 2 + 0.07, 1.05, 0.04, 0.06, 0.16, IRON);
    }
    for (const x of [-0.68, 0.68]) for (let k = 0; k < 5; k++) beam(m, [x + (k - 2) * 0.09, d / 2 + 0.02, 0.2], [x + (k - 2) * 0.09, d / 2 + 0.02, 2.6], 0.07, 0.03, BOARD, false);
    word(m, 'WC', [w / 2 - 0.05, d / 2 + 0.41, h + 0.3], [-1, 0], 0.42, ['glow', [0.9, 0.93, 0.95]], 0.18);
    block(m, 0, d / 2 + 0.2, h + 0.125, 3.6, 0.06, 0.015, LED, 'd');
    for (const x of [-1.2, 1.2]) wall(m, [x - 0.4, -d / 2 - 0.01], [x + 0.4, -d / 2 - 0.01], 2.05, 2.4, DIM);
    wall(m, [w / 2 + 0.01, -0.4], [w / 2 + 0.01, 0.4], 2.05, 2.4, CLEAR);
  }, (m) => {
    block(m, 0, 0, 0, 4.2, 2.3, 2.7, OWN, 'fblr');
    block(m, 0, 0.12, 2.69, 4.5, 2.85, 0.12, DARK, 'fblrt');
    for (const x of [-1.35, 0, 1.35]) wall(m, [x + 0.45, 1.17], [x - 0.45, 1.17], 0.16, 2.18, ['steel', [0.42, 0.43, 0.44]]);
  }, 35, 200)],
  colour: (tone) => pick<Tone>([[0.3, 0.31, 0.32], [0.42, 0.4, 0.35], [0.09, 0.16, 0.14]], tone),
};

export const inTown: Record<string, Kind> = { metro: metros, fountain: fountains, statue: statues, memorial: memorials, sculpture: sculptures, kiosk: kiosks, atm: atms, parcel: parcels, charger: chargers, toilets };
