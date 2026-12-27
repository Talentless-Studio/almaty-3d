/** What is larger than a car: a city bus, the same on wires, a lorry with a tipping bed. */
import type { Solid } from './mold.ts';
import { type Art, brick, DARK, disc, mark, type Outline, PAINT, type Part, wheel } from './vehicle-body.ts';
import { type Corner, Shell, type Skin } from './vehicle-shell.ts';

type P = readonly [number, number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const plain = (r: number, g: number, b: number): Skin => ({ stuff: 'body', tone: [r, g, b], own: 0 });

/** A bar with `n` sides between two points, thinner at its end if one wants it so. */
export function rod(s: Shell, skin: Skin, model: number, part: Part, a: P, b: P, r: number, r2 = r, n = 4): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d) || 1;
  const [x, y, z] = d.map((v) => v / l);
  // two directions across it
  const p = Math.abs(z) < 0.9 ? [y, -x, 0] : [0, z, -y];
  const pl = Math.hypot(...p) || 1;
  const [px, py, pz] = p.map((v) => v / pl);
  const [qx, qy, qz] = [y * pz - z * py, z * px - x * pz, x * py - y * px];
  const at = (from: P, k: number, wide: number): Corner => {
    const [c, i] = [Math.cos((k / n) * 2 * Math.PI) * wide, Math.sin((k / n) * 2 * Math.PI) * wide];
    const [u, v, w] = [from[0] + px * c + qx * i, from[1] + py * c + qy * i, from[2] + pz * c + qz * i];
    return [u, v, w, ...mark(model, part, 0, w)];
  };
  for (let k = 0; k < n; k++) s.face(skin, at(a, k + 1, r), at(a, k, r), at(b, k, r2), at(b, k + 1, r2));
}

/** Dark sheet around a wheel and behind it: the hole itself is cut by the shader. */
function housing(s: Shell, model: number, x: number, axle: number, radius: number, wide: number, low: number): void {
  const n = 6;
  const from = Math.asin(Math.max((low - radius) / wide, -0.9));
  const black = (p: P): Corner => [...p, ...mark(model, 'black', p[1], p[2])];
  const r = wide / Math.cos((Math.PI - 2 * from) / n / 2) + 0.01;
  const ring = Array.from({ length: n + 1 }, (_, k): P => {
    const a = from + ((Math.PI - 2 * from) * k) / n;
    return [x, axle + r * Math.cos(a), radius + r * Math.sin(a)];
  });
  s.sheet(DARK, [ring.map(black), ring.map((p) => black([x - 0.36, p[1], p[2]]))]);
  s.face(DARK, ...[...ring].reverse().map((p) => black([x - 0.36, p[1], p[2]])));
}

const NOTHING: Art = { grille: [0, 0, 0, 0, 0], mouth: [0, 0, 0], lamp: [0, 0, 0, 0, 0, 0, 0], stop: [0, 0, 0, 0, 0, 0, 0], lid: [0, 0], doors: [0, 0, 0, 0], flank: [0, 0], stripe: 0, rim: 4, chrome: 0 };

export const BUS: Outline = { long: 12, wide: 2.55, axles: [3.3, -2.8], wheel: 0.48, belt: 1, tall: 3.1, foot: 99, end: -99 };
export const BUS_ART: Art = NOTHING;

/** Twelve metres. Its windows, doors, lamps and whoever sits in it are drawn by the shader. */
export function busOf(model: number, fine: boolean, poles: boolean): Solid {
  const s = new Shell();
  const [hw, hl] = [BUS.wide / 2, BUS.long / 2];
  // height, then metres inside of the outline: at the sides, in front, behind
  const lines = fine
    ? [[0.28, 0.05, 0.1, 0.1], [0.5, 0, 0, 0], [0.95, 0, 0.02, 0], [1.9, 0.012, 0.09, 0.01], [2.62, 0.05, 0.22, 0.06], [2.92, 0.12, 0.36, 0.14], [3.05, 0.3, 0.62, 0.34]]
    : [[0.3, 0, 0, 0], [2.6, 0.04, 0.2, 0.05], [3.07, 0.14, 0.45, 0.2]];
  const ends = fine ? [-1, -0.955, -0.83, -0.45, 0, 0.45, 0.83, 0.955, 1] : [-1, 0, 1];
  const round = (q: number, size: number, square: number) => size * (1 - (1 - Math.abs(q) ** square) ** (1 / square));
  const nose = lines.map(([z, side, front]) => ends.map((q): P => [(hw - side) * q, hl - front - round(q, fine ? 0.34 : 0.1, 3.2), z]));
  const tail = lines.map(([z, side, , rear]) => ends.map((q): P => [(hw - side) * q, -hl + rear + round(q, fine ? 0.2 : 0.05, 4.5), z]));
  const on = (part: Part, p: P, lift = 0): Corner => [...p, ...(part === 'brow' || part === 'stern' ? mark(model, part, p[0], p[2]) : part === 'top' ? mark(model, part, p[0], p[1]) : mark(model, part, p[1], p[2] + lift))];
  s.sheet(PAINT, nose.map((row) => row.map((p) => on('brow', p))));
  s.sheet(PAINT, lines.map((_, j) => [nose[j].at(-1)!, tail[j].at(-1)!].map((p) => on('coach', p))));
  s.sheet(PAINT, tail.map((row) => [...row].reverse().map((p) => on('stern', p))));
  s.sheet(PAINT, lines.map((_, j) => [tail[j][0], nose[j][0]].map((p) => on('coach', p, 5.5))));
  const [first, last] = [nose.at(-1)!, tail.at(-1)!];
  const vault = (row: P[], by: number) => row.map((p, i): P => [p[0], p[1] + by, p[2] + 0.055 * (1 - ends[i] ** 2)]);
  s.sheet(PAINT, (fine ? [first, vault(first, -0.35), vault(last, 0.35), last] : [first, last]).map((row) => row.map((p) => on('top', p))));

  // ---- on the roof: cold air, gas or whatever drives it
  const roof = (x: number, y0: number, y1: number, high: number) => brick(s, PAINT, model, 'plain', 0, [-x, y0, 3.02], [x, y1, 3.05 + high], 0.1);
  roof(0.86, 0.5, 2.7, 0.24);
  roof(0.94, -4.9, -1.9, poles ? 0.3 : 0.2);
  if (poles) {
    brick(s, DARK, model, 'black', 0, [-0.5, -1.4, 3.05], [0.5, 0.1, 3.42], 0.1);
    for (const x of [-0.31, 0.31]) {
      rod(s, DARK, model, 'black', [x, -0.5, 3.45], [x * 1.05, -6.5, 5.62], 0.035, 0.018);
      if (fine) brick(s, DARK, model, 'black', 0, [x * 1.05 - 0.03, -6.62, 5.6], [x * 1.05 + 0.03, -6.42, 5.7]);
    }
  }
  if (fine) {
    const from = s.size;
    for (const axle of BUS.axles) {
      housing(s, model, hw - 0.02, axle, BUS.wheel, BUS.wheel + 0.07, 0.28);
      wheel(s, model, hw - 0.035, axle, BUS.wheel, 0.28, 16);
    }
    // mirrors like the feelers of an insect
    const [a, b, c]: P[] = [[1.02, 5.42, 2.94], [1.3, 6.0, 2.92], [1.4, 6.02, 2.55]];
    rod(s, DARK, model, 'black', a, b, 0.026);
    rod(s, DARK, model, 'black', b, c, 0.026);
    brick(s, DARK, model, 'black', 0, [1.27, 5.94, 2.02], [1.5, 6.08, 2.52], 0.06);
    s.mirror(from);
    const black = (x: number, y: number): Corner => [x, y, 0.3, ...mark(model, 'black', x, y)];
    s.face(DARK, black(-hw + 0.1, hl - 0.4), black(hw - 0.1, hl - 0.4), black(hw - 0.1, -hl + 0.4), black(-hw + 0.1, -hl + 0.4));
    for (const [end, z, y] of [[1, 0.44, hl + 0.012], [-1, 0.5, -hl - 0.012]] as const) {
      const at = (x: number, h: number): Corner => [x * end, y - end * 0.02, z + h, ...mark(model, 'plate', -x, h)];
      s.face(DARK, at(0.26, -0.056), at(-0.26, -0.056), at(-0.26, 0.056), at(0.26, 0.056));
    }
  } else {
    const from = s.size;
    for (const axle of BUS.axles) disc(s, model, hw + 0.02, axle, BUS.wheel + 0.06);
    s.mirror(from);
  }
  return s.done();
}

export const LORRY: Outline = { long: 7.8, wide: 2.5, axles: [2.6, -1.2], wheel: 0.52, belt: 1.62, tall: 2.95, foot: 99, end: -99 };
export const LORRY_ART: Art = {
  grille: [0.76, 0.82, 0.98, 1.44, 1], mouth: [0.52, 0.56, 0.7], lamp: [0.64, 1.08, 0.6, 0.77, 0, 1, 0], stop: [0.7, 1.12, 0.78, 0.92, 0, 1, 1], lid: [0, 0],
  doors: [3.52, 2.02, 2.02, 1.42], flank: [1.13, 0], stripe: 5, rim: 4, chrome: 0,
};
const [SAND, FRAME] = [plain(0.33, 0.25, 0.155), plain(0.03, 0.03, 0.032)];

/** Three axles, a cab over the first one, sand on its back. */
export function lorryOf(model: number, fine: boolean): Solid {
  const s = new Shell();
  const [hw, front, rear, wall] = [1.22, 3.9, -3.9, 1.84];
  const { wheel: radius } = LORRY;
  const flat = (part: Part, p: P): Corner => [...p, ...mark(model, part, part === 'top' ? p[0] : p[1], part === 'top' ? p[1] : p[2])];
  // ---- the cab: height, how far inside
  const lines = [[0.5, 0.05], [0.72, 0], [1.1, 0.005], [1.63, 0.03]];
  const ends = fine ? [0, 0.62, 0.92, 1] : [0, 1];
  const nose = lines.map(([z, inside]) => ends.map((q): P => [(hw - inside * 0.6) * q, front - inside - 0.17 * (1 - (1 - q ** 3.4) ** (1 / 3.4)), z]));
  let run = 0;
  const steps = nose[1].map((p, i) => (run += i ? Math.hypot(p[0] - nose[1][i - 1][0], p[1] - nose[1][i - 1][1]) : 0));
  s.sheet(PAINT, nose.map((row) => row.map((p, i): Corner => [...p, ...mark(model, 'nose', steps[i], p[2])])));
  s.sheet(PAINT, nose.map((row) => [row.at(-1)!, [row.at(-1)![0], wall, row[0][2]] as P].map((p) => flat('side', p))));
  // pillars, the door above its handle, the roof
  const [low, high] = [nose.at(-1)!.at(-1)!, [hw - 0.1, 3.5, 2.56] as P];
  const pane: P[] = [[low[0], 3.42, 1.68], [low[0], 2.16, 1.68], [high[0], 2.16, 2.46], [high[0], 3.34, 2.46]];
  s.face(DARK, ...pane.map((p, i): Corner => [...p, ...mark(model, 'window', p[1], i < 2 ? 0 : 1)]));
  const outer: P[] = [low, [low[0], wall, low[2]], [high[0], wall, high[2]], high];
  for (let i = 0; i < 4; i++) s.face(PAINT, ...[outer[i], outer[(i + 1) % 4], pane[(i + 1) % 4], pane[i]].map((p) => flat('side', p)));
  const crown: P[] = [[0, 3.56, 2.9], [hw - 0.2, 3.4, 2.88], [hw - 0.2, wall, 2.88], [0, wall, 2.95]];
  s.sheet(PAINT, [[[0, 3.68, 2.56], high, [high[0], wall, high[2]]], [crown[0], crown[1], crown[2]]].map((row) => (row as P[]).map((p) => flat('top', p))));
  s.face(PAINT, ...[[0, wall, 2.95], crown[2], crown[1], crown[0]].reverse().map((p) => flat('top', p as P)));
  const glass = (q: number, t: number): Corner => [mix(low[0] - 0.09, high[0] - 0.06, t) * q, mix(3.87, 3.69, t) - 0.13 * q ** 4, mix(1.66, 2.55, t), ...mark(model, 'screen', mix(low[0], high[0], t) * q, t)];
  s.face(PAINT, flat('side', low), flat('side', high), [...(glass(1, 1).slice(0, 3) as unknown as P), ...mark(model, 'side', 3.6, 2.5)], [...(glass(1, 0).slice(0, 3) as unknown as P), ...mark(model, 'side', 3.7, 1.7)]);
  s.face(PAINT, flat('plain', [0, wall, 1]), flat('plain', [0, wall, 2.95]), flat('plain', crown[2]), flat('plain', [hw - 0.05, wall, 1]));
  // ---- wheels, frame, tank
  if (fine) {
    housing(s, model, hw - 0.03, LORRY.axles[0], radius, radius + 0.045, 0.5);
    for (const axle of [2.6, -1.2, -2.54]) wheel(s, model, hw - 0.02, axle, radius, 0.3, 16);
    brick(s, FRAME, model, 'plain', 0, [0.66, 0.35, 0.56], [1.16, 1.5, 1.08], 0.06);
    brick(s, DARK, model, 'black', 0, [1.24, 3.5, 1.85], [1.44, 3.6, 2.5], 0.05);
    rod(s, DARK, model, 'black', [1.12, 3.5, 2.5], [1.34, 3.55, 2.42], 0.02);
  } else for (const axle of [2.6, -1.2, -2.54]) disc(s, model, hw, axle, radius);
  // ---- the bed with its ribs
  const [y0, y1, z0, z1] = [rear + 0.05, 1.62, 1.12, 2.36];
  const [side, over]: P[][] = [[[1.22, y1, z0], [1.22, y0, z0], [1.22, y0, z1], [1.22, y1, z1]], [[1.22, y1, z1], [1.22, y0, z1], [1.12, y0, z1], [1.12, y1, z1]]];
  s.face(PAINT, ...side.map((p) => flat('plain', p)));
  s.face(PAINT, ...over.map((p) => flat('plain', p)));
  if (fine) for (let k = 0; k < 6; k++) brick(s, PAINT, model, 'plain', 0, [1.2, mix(y0, y1 - 0.12, k / 5), z0], [1.29, mix(y0, y1 - 0.12, k / 5) + 0.12, z1 - 0.06]);
  s.face(DARK, ...([[1.12, y1, z1], [1.12, y0, z1], [1.12, y0, 1.9], [1.12, y1, 1.9]] as P[]).map((p) => flat('black', p)));
  s.mirror();
  brick(s, FRAME, model, 'plain', 0, [-0.45, rear + 0.1, 0.78], [0.45, wall, 1.12]);
  const across = (part: Part, y: number, a: number, b: number, skin: Skin, turn: 1 | -1) => {
    const at = (x: number, z: number): Corner => [x, y, z, ...(part === 'tail' ? mark(model, part, Math.abs(x), z) : mark(model, part, x, z))];
    for (const [l, r] of [[-1.22, 0], [0, 1.22]]) s.face(skin, ...(turn > 0 ? [at(r, a), at(l, a), at(l, b), at(r, b)] : [at(l, a), at(r, a), at(r, b), at(l, b)]));
  };
  across('plain', y1, z0, 2.72, PAINT, 1);
  across('plain', y0, z0, z1, PAINT, -1);
  across('tail', rear + 0.02, 0.72, 0.98, DARK, -1);
  // a roof for the cab, so that no stone falls on it
  s.face(PAINT, flat('plain', [-1.15, y1, 2.72]), flat('plain', [1.15, y1, 2.72]), flat('plain', [1.1, 3.1, 3.06]), flat('plain', [-1.1, 3.1, 3.06]));
  s.face(PAINT, flat('plain', [1.15, y1, 2.68]), flat('plain', [-1.15, y1, 2.68]), flat('plain', [-1.1, 3.1, 3.03]), flat('plain', [1.1, 3.1, 3.03]));
  const heap = [[-1.12, 0, 1.12], [y1, 0.4, -1, -2.4, y0]] as const;
  s.sheet(SAND, heap[1].map((y, j) => heap[0].map((x, i) => flat('plain', [x, y, 2.05 + (i === 1 ? 0.28 : 0) + (j % 4 ? 0.2 : -0.05) + 0.05 * Math.sin(7 * x + 3 * y)]))));
  const screen = fine ? [-1, -0.8, 0, 0.8, 1] : [-1, 0, 1];
  s.sheet(DARK, [0, 1].map((t) => screen.map((q) => glass(q, t))));
  return s.done();
}
