/**
 * Guests: six people nobody expects to meet in a street. They have the bones and the walk of
 * everybody (folk-body.ts, folk-glsl.ts), but bodies, clothes and materials of their own, and
 * the season is all the same to them. In the list of Folk.draw their look is 10 + the index here.
 */
import { below, BONE, clamp, type Figure, type FigureData, HAND, HEAD, legSkin, make, mix, type P, type Skin, type Slot, soft, spine, type Vertex } from './folk-body.ts';

export const GUESTS = ['golden', 'yeti', 'cosmonaut', 'aldar', 'black', 'apa'] as const;
export type Guest = (typeof GUESTS)[number];

type Colour = readonly [number, number, number];
/** What belongs to them is painted with, linear. */
export const PAINT: Partial<Record<Slot, Colour>> = {
  gold: [1.0, 0.61, 0.17], plaques: [1.0, 0.61, 0.17], hide: [0.072, 0.0072, 0.0058], sheath: [0.070, 0.022, 0.012],
  wool: [0.66, 0.67, 0.69], bare: [0.085, 0.07, 0.066], eye: [0.02, 0.012, 0.008], pass: [0.8, 0.8, 0.8], ribbon: [0.55, 0.03, 0.03],
  suit: [0.64, 0.64, 0.62], trim: [0.62, 0.10, 0.02], visor: [1.0, 0.62, 0.20], steel: [0.62, 0.64, 0.68], hose: [0.20, 0.23, 0.27], rubber: [0.035, 0.035, 0.04],
  felt: [0.72, 0.70, 0.65], chapan: [0.0105, 0.0125, 0.040], sash: [0.40, 0.20, 0.028], lacquer: [0.50, 0.26, 0.09], neck: [0.13, 0.05, 0.022], boot: [0.035, 0.018, 0.013], string: [0.75, 0.72, 0.62], shag: [0.082, 0.043, 0.025],
  coat: [0.011, 0.011, 0.013], low: [0.012, 0.012, 0.014], shoe: [0.010, 0.010, 0.011], top: [0.55, 0.53, 0.48],
  linen: [0.62, 0.62, 0.60], kamzol: [0.052, 0.0034, 0.0058], silver: [0.80, 0.81, 0.84], gown: [0.62, 0.55, 0.45], wood: [0.27, 0.115, 0.045], dough: [0.72, 0.36, 0.09],
  hair: [0.011, 0.0085, 0.0075], dark: [0.016, 0.016, 0.016],
};
export const COMPLEXION: readonly Colour[] = [[0.37, 0.222, 0.145], [0.150, 0.112, 0.096], [0.42, 0.27, 0.19], [0.43, 0.262, 0.172], [0.080, 0.059, 0.049], [0.44, 0.292, 0.212]];
/** Coats with an ornament: how many metres their pattern has around, how high the hem hangs. */
export const CHAPAN = { round: 1.2, hem: 0.44 } as const;
export const KAMZOL = { round: 1.12, hem: 0.62 } as const;
/** Where the coat that Aldar sells has holes: metres along his arm, metres over it and down (less than nothing = on the side away from him), how wide. */
export const HOLES: readonly (readonly [number, number, number])[] = [[0.26, 0.36, 0.058], [0.29, -0.36, 0.054], [0.19, 0.54, 0.048], [0.34, 0.60, 0.043], [0.10, 0.66, 0.046], [0.12, -0.35, 0.056], [2.14, 0.27, 0.034]];

// ------------------------------------------------------------ tools

const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P): P => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const hill = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2));

type Row = readonly number[];
/** So many rows on a smooth line through the given ones; what a row leaves out is full light and no place aside. */
const curve = (few: readonly Row[], n: number): number[][] => {
  const wide = Math.max(...few.map((r) => r.length));
  const rows = few.map((r) => Array.from({ length: wide }, (_, k) => r[k] ?? (k === 4 ? 1 : 0)));
  return Array.from({ length: n }, (_, j) => {
    const t = (j / (n - 1)) * (rows.length - 1);
    const i = Math.min(Math.floor(t), rows.length - 2);
    const f = t - i;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => rows[clamp(k, 0, rows.length - 1)]);
    return b.map((v, k) => v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))));
  });
};
const line = (points: readonly P[], n: number): P[] => curve(points, n) as unknown as P[];

interface Loft {
  skin: (z: number, x: number) => Skin;
  /** rounder at 2, a box far above it */
  square?: number;
  /** for the pattern: metres all around, which height is zero, where it begins */
  round?: number;
  base?: number;
  from?: number;
  /** how far the cloth stands out, metres, by the part of the way around (0 = back, 0.5 = front) and by the row, 0..1 */
  wave?: (t: number, row: number) => number;
  arc?: readonly [number, number];
  top?: boolean;
  foot?: boolean;
}
/** Cloth or flesh around something upright. A row: height, half width, half depth, y, light, x. */
function loft(f: Figure, slot: Slot, n: number, rows: readonly Row[], { skin, square = 2.3, round = 1, base = 0, from = 0, wave = () => 0, arc = [0, 1], top = false, foot = false }: Loft): void {
  const ring = ([z, w, d, y = 0, shade = 1, x = 0]: Row, j: number, k = 1): Vertex[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = mix(arc[0], arc[1], i / n);
      const a = -Math.PI / 2 - t * 2 * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const g = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square) * k;
      const out = k && wave(t, j / (rows.length - 1));
      return f.vertex([x + c * (g * w + out), y + s * (g * d + out), z], slot, skin(z, x), clamp(shade + Math.min(out, 0) * 9), from + t * round, z - base);
    });
  const net = rows.map((r, j) => ring(r, j));
  if (foot) net.unshift(ring(rows[0], 0, 0));
  if (top) net.push(ring(rows[rows.length - 1], rows.length - 1, 0));
  f.net(net);
}

/** A rod, a strap, a horn: rings across a line. `thick` = half its width and half its height by the part of the way, `up` = where its height points. */
function rod(f: Figure, slot: Slot, path: readonly P[], thick: (t: number) => readonly [number, number], n: number, skin: Skin | ((p: P) => Skin), { up = [0, 0, 1] as P, shade = 1, from = 0, ends = true } = {}): void {
  let run = 0;
  const net = path.map((p, i) => {
    const way = unit(add(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)], -1));
    const side = unit(cross(way, up));
    const top = cross(side, way);
    const [w, h] = thick(i / (path.length - 1));
    if (i) run += Math.hypot(...add(p, path[i - 1], -1));
    return Array.from({ length: n + 1 }, (_, k) => {
      const a = (k / n + (n === 4 ? 0.125 : 0)) * 2 * Math.PI;
      return f.vertex(add(add(p, side, Math.cos(a) * w), top, Math.sin(a) * h), slot, typeof skin === 'function' ? skin(p) : skin, shade, from + (k / n) * 4 * Math.max(w, h), run);
    });
  });
  const close = (row: Vertex[], p: P) => row.map((v) => ({ ...v, p }));
  if (ends) net.unshift(close(net[0], path[0])), net.push(close(net[net.length - 1], path[path.length - 1]));
  f.net(net);
}

type Skin3 = (t: number, v: number) => { p: P; out: P };
/** Where the surface of a loft is, by the part of the way around and up, and which way it looks. */
const over = (rows: readonly Row[], square = 2.3): Skin3 => {
  const at = (t: number, v: number): P => {
    const k = clamp(v) * (rows.length - 1);
    const i = Math.min(Math.floor(k), rows.length - 2);
    const [z, w, d, y = 0, , x = 0] = rows[i].map((q, j) => mix(q, rows[i + 1][j], k - i));
    const a = -Math.PI / 2 - t * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const g = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square);
    return [x + c * g * w, y + s * g * d, z];
  };
  return (t, v) => {
    const p = at(t, v);
    const up = add(at(t, Math.min(v + 0.02, 1)), at(t, Math.max(v - 0.02, 0)), -1);
    return { p, out: unit(cross(up, add(at(t + 0.01, v), at(t - 0.01, v), -1))) };
  };
};
/** Which part of the way up such a surface a height is. */
const lies = (rows: readonly Row[], z: number): number => {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < z) i++;
  return (i - 1 + clamp((z - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]))) / (rows.length - 1);
};

/** A small plate that lies on something: `out` = away from it, `up` along its height. */
function stud(f: Figure, slot: Slot, at: P, out: P, up: P, [w, h, thick]: P, skin: Skin, from = 0): void {
  const side = unit(cross(up, out));
  const corner = (x: number, y: number, z: number) => f.vertex(add(add(add(at, side, x * w), up, y * h), out, z * thick), slot, skin, 1, from + x * w, y * h);
  const ring = (k: number, z: number) => [corner(-k, -k, z), corner(-k, k, z), corner(k, k, z), corner(k, -k, z)];
  f.net([ring(1, 0), ring(0.62, 1), ring(0, 1.15)], true);
}

const armSkin = (bone: (of: number) => number) => (z: number): Skin => (z > 1.2 ? { a: BONE.chest, b: bone(BONE.arm), w: 1 - 0.9 * soft(1.34, 1.435, z) } : { a: bone(BONE.hand), b: bone(BONE.arm), w: soft(1.09, 1.17, z) });
/** Something around both arms or both legs: rows as for loft, x away from the middle. */
const pair = (f: Figure, slot: Slot, n: number, rows: readonly Row[], skin: (bone: (of: number) => number) => (z: number) => Skin, more: Omit<Loft, 'skin'> = {}): void =>
  f.both((side, bone) => loft(f, slot, n, rows.map(([z, w, d, y, shade, x]) => [z, w, d, y, shade, side * x]), { ...more, skin: skin(bone) }));
const leg = (bone: (of: number) => number) => (z: number) => legSkin(z, bone);
const ARM: Row[] = [[0.89, 0.026, 0.029, 0.022, 0.9, 0.236], [1.01, 0.036, 0.038, 0.012, 0.9, 0.233], [1.13, 0.039, 0.042, 0.001, 0.86, 0.227], [1.24, 0.044, 0.05, 0, 0.9, 0.219], [1.325, 0.047, 0.057, -0.001, 1, 0.206], [1.376, 0.042, 0.056, -0.003, 1, 0.194], [1.412, 0.029, 0.043, -0.005, 1, 0.179], [1.427, 0.012, 0.022, -0.007, 1, 0.159]];
/** An arm, thicker by so many metres at the hand and at the shoulder. */
const sleeve = (low: number, high: number, to = 0.89): Row[] => ARM.map(([z, w, d, y, shade, x], i) => {
  const more = mix(low, high, clamp((z - 0.89) / 0.45)) * soft(1.45, 1.36, z);
  return [i ? z : to, w + more, d + more, y, shade, x + more * 0.45];
});
const LEG: Row[] = [[0.085, 0.043, 0.05, 0.002, 0.8, 0.084], [0.2, 0.046, 0.052, -0.004, 0.85, 0.085], [0.33, 0.055, 0.063, -0.011, 0.85, 0.086], [0.445, 0.055, 0.061, -0.001, 0.85, 0.087], [0.525, 0.06, 0.066, 0.005, 0.85, 0.088], [0.75, 0.081, 0.091, -0.004, 0.75, 0.09], [0.86, 0.088, 0.105, -0.009, 0.62, 0.088], [0.95, 0.088, 0.107, -0.01, 0.6, 0.08]];

/** Hands: four fingers in one, and a thumb; `wide` = how much farther from the middle than ours. */
function hands(f: Figure, near: boolean, wide = 0): void {
  f.both((side, bone) => {
    const skin = () => ({ a: bone(BONE.hand) });
    const part = ([z, w, d, x, y]: Row): Row => [z, w, d, y, 1, side * (x + wide)];
    if (!near) return loft(f, 'skin', 4, [[0.735, 0.011, 0.032, 0.2365, 0.031], [0.9, 0.022, 0.03, 0.236, 0.024]].map(part), { skin });
    loft(f, 'skin', 8, [[0.722, 0.0075, 0.022, 0.2365, 0.031], [0.735, 0.0098, 0.03, 0.2365, 0.031], [0.77, 0.0115, 0.0365, 0.2365, 0.031], [0.815, 0.0148, 0.0405, 0.2375, 0.031], [0.86, 0.0185, 0.036, 0.2375, 0.027], [0.905, 0.0235, 0.027, 0.236, 0.021]].map(part), { skin, foot: true });
    loft(f, 'skin', 6, [[0.784, 0.0065, 0.0075, 0.2215, 0.0715], [0.805, 0.009, 0.0098, 0.222, 0.0685], [0.832, 0.0098, 0.0108, 0.2245, 0.061], [0.865, 0.0105, 0.0135, 0.23, 0.043]].map(part), { skin, foot: true });
  });
}

/** Shoes and what a boot has around the foot. `tip` = how far the toes turn up. */
function shoes(f: Figure, slot: Slot, near: boolean, tall = 0.1, k = 1, tip = 0): void {
  f.both((side, bone) => {
    const skin: Skin = { a: bone(BONE.foot) };
    if (!near) return rod(f, slot, [[side * 0.083, -0.08 * k, tall * 0.5], [side * 0.083, 0.03, tall * 0.5], [side * 0.083, 0.19 * k, 0.025]], (t) => [0.043 * k, mix(tall * 0.55, 0.03, t * t)], 4, skin);
    const cut = (y: number, w: number, top: number, low = 0): Vertex[] =>
      ([[0, 0], [0.92, 0], [1, 0.02], [0.9, top * 0.55], [0.5, top * 0.94], [0, top], [-0.5, top * 0.94], [-0.9, top * 0.55], [-1, 0.02], [-0.92, 0], [0, 0]] as const).map(([a, z]) => f.vertex([side * 0.083 + a * w * k, y * k, z * k + low], slot, skin, z < 0.01 ? 0.4 : 0.95, y, z));
    const point = (y: number, z: number, low = 0) => Array.from({ length: 11 }, () => f.vertex([side * 0.083, y * k, z * k + low], slot, skin, 0.9, y, z));
    f.net([point(-0.088, 0.03), cut(-0.078, 0.028, tall * (k > 1 ? 0.62 : 0.96)), cut(-0.05, 0.036, tall), cut(0, 0.0405, tall * 1.06), cut(0.05, 0.043, tall * 0.92), cut(0.1, 0.0475, 0.074), cut(0.145, 0.0455, 0.056, tip * 0.15), cut(0.175, 0.036, 0.045, tip * 0.5), point(0.196 + tip * 0.3, 0.022, tip)].map((r) => r.reverse()));
  });
}

/** Outline of a head by height: half width, how far it reaches to the front and to the back. */
const SKULL: Row[] = curve([[1.42, 0.06, 0.036, 0.07], [1.45, 0.054, 0.032, 0.066], [1.485, 0.0505, 0.036, 0.063], [1.498, 0.048, 0.062, 0.061], [1.514, 0.053, 0.0815, 0.063], [1.54, 0.0645, 0.086, 0.076], [1.566, 0.0725, 0.087, 0.092], [1.594, 0.0755, 0.086, 0.101], [1.62, 0.0765, 0.0895, 0.104], [1.652, 0.0745, 0.0875, 0.1], [1.688, 0.062, 0.073, 0.083], [1.71, 0.042, 0.049, 0.056], [1.721, 0.004, 0.004, 0.004]], 80);
const skull = (z: number): Row => {
  let i = 1;
  while (i < SKULL.length - 1 && SKULL[i][0] < z) i++;
  const t = clamp((z - SKULL[i - 1][0]) / (SKULL[i][0] - SKULL[i - 1][0]));
  return SKULL[i].map((v, k) => mix(SKULL[i - 1][k], v, t));
};
/** A place on a head, `more` metres outside of it; a = angle from the nose, to the right. */
const onHead = (z: number, a: number, more = 0): P => {
  const [, w, front, back] = skull(z);
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const g = (Math.abs(s) ** 2.2 + Math.abs(c) ** 2.2) ** (-1 / 2.2);
  return [s * g * (w + more), c * g * ((c > 0 ? front : back) + more) - 0.004, z];
};
/** What a face adds to a skull at x metres from its middle and h over the eyes. */
function features(x: number, h: number, { smile = 0, old = 0, broad = 0 }: { smile?: number; old?: number; broad?: number }): number {
  const a = Math.abs(x);
  const ridge = h > -0.034 ? mix(0.0035, 0.0175, soft(0.016, -0.034, h)) * soft(0.03, 0.012, h) : 0.0175 * soft(-0.050, -0.036, h);
  const nose = ridge * hill(a, 0, mix(0.0085, 0.0125, soft(0, -0.032, h))) + 0.0055 * hill(a, 0.0135, 0.0055) * hill(h, -0.0365, 0.0065);
  const eyes = -0.0085 * hill(a, 0.030, 0.0145) * hill(h, 0.002, 0.0125) + 0.0052 * hill(a, 0.0315, 0.0105) * hill(h, -0.0005, 0.0062);
  const brow = 0.0032 * hill(h, 0.0205, 0.0075) * soft(0.004, 0.016, a) * soft(0.062, 0.045, a);
  const cheek = (0.0045 + 0.0035 * smile + broad) * hill(a, 0.047, 0.0165) * hill(h, -0.027 + 0.004 * smile, 0.0145) - 0.004 * old * hill(a, 0.045, 0.014) * hill(h, -0.058, 0.014);
  const corner = 9 * smile * a * a;
  const mouth = 0.0052 * hill(a, 0, 0.019 + 0.006 * smile) * (hill(h, -0.0565 + corner, 0.0042) + 1.15 * hill(h, -0.0675 - 0.006 * smile + corner, 0.0048)) - 0.0025 * hill(a, 0, 0.018) * hill(h, -0.078 - 0.004 * smile, 0.0045);
  const chin = 0.0055 * hill(a, 0, 0.019) * hill(h, -0.0915, 0.010);
  const folds = -0.0017 * (old + smile * 0.6) * hill(a - 0.0215 - 0.6 * Math.max(-0.034 - h, 0), 0, 0.0048) * soft(-0.030, -0.040, h) * soft(-0.075, -0.064, h);
  return nose + eyes + brow + cheek + mouth + chin + folds;
}
const FACE_ROWS = [-0.170, -0.125, -0.108, -0.099, -0.0915, -0.084, -0.0765, -0.0705, -0.0655, -0.0605, -0.0555, -0.050, -0.0445, -0.039, -0.0335, -0.026, -0.018, -0.0105, -0.004, 0.002, 0.0085, 0.0165, 0.025, 0.040, 0.060, 0.082, 0.102, 0.116, 0.126];
const FACE_WIDE = [0, 0.0055, 0.0115, 0.018, 0.0255, 0.0335, 0.0415, 0.050, 0.059, 0.067, 0.073];
/** A head with a face. `back` = whether anybody sees the rest of it, `far` = somebody sees it from far away. */
function face(f: Figure, look: { smile?: number; old?: number; broad?: number }, { back = false, far = false, lowest = -0.17, highest = 0.127 } = {}): void {
  const rows = (far ? [-0.17, -0.1, -0.08, -0.034, 0.01, 0.06, 0.1, 0.126] : FACE_ROWS).filter((h) => h >= lowest && h <= highest);
  const right = [...(far ? [0, 0.022, 0.055, 0.073] : FACE_WIDE).map((x) => Math.asin(x / 0.0765)), ...(back ? (far ? [2.2, Math.PI] : [1.6, 1.95, 2.35, 2.75, Math.PI]) : [])];
  const all = [...right.slice(1).reverse().map((a) => -a), ...right];
  f.net(rows.map((h) => all.map((a) => {
    const z = 1.594 + h;
    const p = onHead(z, a, (look.broad ?? 0) * hill(h, -0.02, 0.03));
    const front = soft(1.45, 1.1, Math.abs(a));
    return f.vertex([p[0], p[1] + features(p[0], h, look) * front, z], 'face', HEAD, h < -0.095 ? 0.5 : 1, p[0], h);
  })));
}
function ears(f: Figure): void {
  for (const side of [1, -1] as const) {
    const ear = (y: number, z: number, x: number, shade = 0.9) => f.vertex([side * x, y, z], 'skin', HEAD, shade);
    const rim = [[0.004, 1.562, 0.075], [-0.006, 1.556, 0.082], [-0.018, 1.566, 0.087], [-0.028, 1.588, 0.091], [-0.029, 1.608, 0.092], [-0.02, 1.62, 0.089], [-0.006, 1.619, 0.082], [0.004, 1.606, 0.0765]] as const;
    f.net([rim.map(([y, z, x]) => ear(y, z, x)), rim.map(([y, z, x]) => ear(mix(y, -0.01, 0.35), mix(z, 1.589, 0.35), x - 0.006, 0.6)), rim.map(() => ear(-0.008, 1.589, 0.0755, 0.45))]);
    f.net([rim.map(([y, z, x]) => ear(y, z, x)), rim.map(([y, z]) => ear(y * 0.8, z, 0.072))]);
  }
}

// ------------------------------------------------------------ the Golden Man of the Issyk kurgan

/** A hood around a face that it leaves free: an oval between two heights, so wide on each side of the nose. It also closes the throat. */
interface Hood {
  low: number;
  high: number;
  wide: number;
  /** metres off the head */
  more: number;
  /** as the last rows go down to the shoulders it gets wider by so much */
  flare?: number;
}
const hooded = ({ low, high, wide, more, flare = 0 }: Hood) => {
  const at = (z: number, a: number, off = 0): P => {
    const [, w, front, back] = skull(z);
    const loose = more + flare * soft(1.51, 1.455, z) + off;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const g = (Math.abs(s) ** 2.2 + Math.abs(c) ** 2.2) ** (-1 / 2.2);
    return [s * g * (Math.max(w, 0.057) + loose), c * g * ((c > 0 ? Math.max(front, 0.079) : Math.max(back, 0.066)) + loose) - 0.004, z];
  };
  const x = (z: number) => wide * Math.sqrt(clamp(1 - ((2 * z - low - high) / (high - low)) ** 2));
  /** the angle from the nose where it begins */
  const free = (z: number) => Math.asin(clamp(x(z) / (Math.max(skull(z)[1], 0.057) + more), 0, 0.97));
  const edge = (n: number, off: number): P[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const z = mix(low, high, 0.5 - 0.5 * Math.cos(t));
    return at(z, (t < Math.PI ? 1 : -1) * free(z), off);
  });
  return { at, free, edge };
};

/** A leaf of sheet gold folded along its middle, so that its halves catch the light one after the other. `wide` = half its width by the part of the way, `out` = where the fold points. */
function leaf(f: Figure, path: readonly P[], wide: (t: number) => number, out: P, skin: Skin): void {
  let run = 0;
  const rows = path.map((p, i) => {
    const way = unit(add(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)], -1));
    const side = unit(cross(way, out));
    const w = wide(i / (path.length - 1));
    if (i) run += Math.hypot(...add(p, path[i - 1], -1));
    const at = (k: number) => f.vertex(add(p, side, k * w), 'gold', skin, 1, 10 + k * w, run);
    return { right: at(1), left: at(-1), fold: f.vertex(add(p, cross(side, way), w * 0.5), 'gold', skin, 1, 10, run) };
  });
  f.net(rows.map((r) => [r.fold, r.left]));
  f.net(rows.map((r) => [r.right, r.fold]));
}

/** A short coat: its hem gives way to the thighs. */
const hem = (z: number): Skin => (z < 0.99 ? { a: BONE.hips, b: BONE.skirt, w: 0.75 * soft(0.99, 0.84, z) } : spine(z));

function golden(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  // the caftan: leather under some thousands of plaques, a short skirt below the belt
  const caftan: Row[] = [[0.79, 0.212, 0.170, -0.004, 0.75], [0.85, 0.204, 0.162, -0.005, 0.95], [0.94, 0.190, 0.146, -0.006], [1.03, 0.164, 0.121, -0.002], [1.12, 0.165, 0.119, 0.003], [1.23, 0.186, 0.130, 0.006], [1.325, 0.198, 0.129, 0.002], [1.385, 0.199, 0.112, -0.004], [1.43, 0.172, 0.09, -0.009], [1.462, 0.122, 0.077, -0.011], [1.485, 0.074, 0.066, -0.01]];
  loft(f, 'plaques', n(28, 8), near ? curve(caftan, 17) : [caftan[0], caftan[3], caftan[6], caftan[8], caftan[10]], { skin: hem, square: 2.4, round: 1.08, base: 0.79, wave: (t, row) => (near ? 0.007 * Math.sin(t * 44) * soft(0.4, 0, row) : 0) });
  const arm = sleeve(0.010, 0.006, 0.885);
  pair(f, 'plaques', n(12, 5), near ? curve(arm, 13) : [arm[0], arm[2], arm[4], arm[7]], armSkin, { round: 0.33, base: 0.885 });
  hands(f, near);
  // trousers with a golden seam, boots with plaques up to the knee, soft shoes
  f.both((side, bone) => loft(f, 'hide', n(12, 5), (near ? curve(LEG, 9) : [LEG[3], LEG[5], LEG[7]]).filter((r) => r[0] > 0.4).map(([z, w, d, y, shade, x]) => [z, w, d, y, shade, side * x]), { skin: leg(bone), round: 0.46, from: side > 0 ? -0.345 : -0.115 }));
  pair(f, 'plaques', n(12, 5), near ? curve([[0.1, 0.05, 0.056, 0.001, 0.85, 0.084], [0.2, 0.053, 0.059, -0.004, 0.9, 0.085], [0.33, 0.062, 0.07, -0.011, 0.95, 0.086], [0.43, 0.063, 0.07, -0.004, 1, 0.087], [0.485, 0.068, 0.076, 0, 1, 0.087]], 8) : [[0.1, 0.05, 0.056, 0, 0.9, 0.084], [0.33, 0.062, 0.07, -0.011, 1, 0.086], [0.485, 0.068, 0.076, 0, 1, 0.087]], leg, { round: 0.36, base: 0.1 });
  shoes(f, 'sheath', near, 0.115);
  // the belt: massive plaques around it
  const belt: Row[] = [[1.0, 0.172, 0.129, -0.003], [1.006, 0.177, 0.134, -0.003], [1.058, 0.174, 0.131, -0.002], [1.064, 0.169, 0.126, -0.002]];
  loft(f, 'hide', n(24, 8), near ? belt : [belt[1], belt[2]], { skin: spine, square: 2.4 });
  const count = n(14, 0);
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * 2 * Math.PI;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const g = (Math.abs(s) ** 2.4 + Math.abs(c) ** 2.4) ** (-1 / 2.4);
    stud(f, 'gold', [s * g * 0.175, c * g * 0.132 - 0.003, 1.032], unit([s / 0.175, c / 0.132, 0]), [0, 0, 1], [0.0265, 0.0245, 0.010], spine(1.03), 30);
  }
  // a long sword at the right thigh, a dagger at the left one
  const hung: Skin = { a: BONE.hips };
  const blade = (slot: Slot, a: P, b: P, w: number, h: number, k = near ? 8 : 4) => rod(f, slot, [a, b], () => [w, h], k, hung, { up: [0, 1, 0] });
  const [mouth, end]: P[] = [[0.214, 0.018, 1.0], [0.238, -0.175, 0.27]];
  const on = (t: number): P => [mix(mouth[0], end[0], t), mix(mouth[1], end[1], t), mix(mouth[2], end[2], t)];
  blade('sheath', mouth, end, 0.011, 0.026);
  blade('gold', on(-0.02), on(0.09), 0.0145, 0.031);
  blade('gold', on(0.93), on(1.02), 0.0145, 0.029);
  if (near) {
    blade('gold', on(0.36), on(0.39), 0.0135, 0.029);
    blade('gold', on(0.66), on(0.69), 0.0135, 0.029);
    blade('gold', on(-0.03), on(-0.18), 0.0095, 0.0125);
    // guard and pommel lie across
    rod(f, 'gold', line([add(on(-0.035), [0, 0.052, -0.006]), add(on(-0.035), [0, 0, 0.008]), add(on(-0.035), [0, -0.05, -0.02])], 5), (t) => [0.013, 0.006 + 0.008 * Math.sin(t * Math.PI)], 6, hung, { up: [0, 0, 1] });
    rod(f, 'gold', line([add(on(-0.19), [0, 0.042, 0.016]), add(on(-0.19), [0, 0, -0.002]), add(on(-0.19), [0, -0.042, -0.004])], 5), () => [0.011, 0.0075], 6, hung, { up: [0, 0, 1] });
  }
  const [top, tip]: P[] = [[-0.206, 0.05, 0.985], [-0.218, 0.105, 0.665]];
  blade('gold', top, tip, 0.011, 0.024);
  if (near) {
    const at = (t: number, y: number): P => [mix(top[0], tip[0], t) - 0.002, mix(top[1], tip[1], t) + y, mix(top[2], tip[2], t)];
    // four lobes, by them it is tied to belt and thigh
    for (const [t, y] of [[0.1, 0.034], [0.1, -0.034], [0.8, 0.028], [0.8, -0.028]]) rod(f, 'gold', [add(at(t, y), [0.008, 0, 0]), add(at(t, y), [-0.012, 0, 0])], () => [0.017, 0.017], 8, hung);
    rod(f, 'sheath', [at(-0.05, 0), at(-0.36, 0)], () => [0.008, 0.012], 6, hung, { up: [0, 1, 0] });
    rod(f, 'gold', [at(-0.04, 0.036), at(-0.04, -0.036)], () => [0.011, 0.009], 6, hung);
    rod(f, 'gold', [at(-0.4, 0.034), at(-0.4, -0.034)], () => [0.010, 0.008], 6, hung);
  }
  // a torque of three coils
  const torque: Row[] = [[1.4435, 0.106, 0.096, -0.004], [1.446, 0.116, 0.104, -0.004], [1.484, 0.096, 0.095, -0.004], [1.4865, 0.087, 0.086, -0.004]];
  loft(f, 'gold', n(24, 6), near ? torque : [torque[1], torque[2]], { skin: spine, square: 2, base: 1.446, from: 5 });
  face(f, { broad: 0.0025 }, { far: !near, lowest: -0.13, highest: 0.09 });

  // ---- the hat: a hood around the face, a cone two feet high, a golden band
  const hood = hooded({ low: 1.474, high: 1.668, wide: 0.0715, more: 0.012 });
  const height = near ? [1.455, 1.468, 1.475, 1.4785, 1.487, 1.501, 1.522, 1.548, 1.575, 1.602, 1.626, 1.646, 1.659, 1.6665] : [1.455, 1.48, 1.54, 1.61, 1.666];
  const wide = n(18, 8);
  f.net(height.map((z) => Array.from({ length: wide + 1 }, (_, i) => {
    const p = hood.at(z, mix(hood.free(z), 2 * Math.PI - hood.free(z), i / wide));
    return f.vertex([-p[0], p[1], z], 'hide', { a: BONE.head, b: BONE.chest, w: 0.5 * soft(1.49, 1.455, z) }, 0.95, (i / wide) * 0.5, z);
  })));
  if (near) rod(f, 'gold', hood.edge(30, 0.004), () => [0.0062, 0.0055], 5, HEAD, { up: [0, 1, 0], ends: false });
  const cone = curve([[1.652, 0.0905, 0.1065, -0.010], [1.70, 0.0855, 0.1, -0.012], [1.78, 0.071, 0.081, -0.016], [1.92, 0.051, 0.056, -0.022], [2.08, 0.034, 0.036, -0.03], [2.22, 0.019, 0.02, -0.038], [2.31, 0.007, 0.007, -0.044]], n(12, 4));
  loft(f, 'hide', n(16, 6), cone, { skin: () => HEAD, square: 2, round: 0.52, top: true });
  const band: Row[] = [[1.654, 0.091, 0.107, -0.010], [1.657, 0.0965, 0.1125, -0.010], [1.691, 0.0940, 0.1090, -0.011], [1.694, 0.088, 0.103, -0.012]];
  loft(f, 'gold', n(24, 6), near ? band : [band[1], band[2]], { skin: () => HEAD, square: 2, round: 0.609, base: 1.656, from: 20 });
  // on the very tip a small golden ram
  rod(f, 'gold', near ? line([[0, -0.052, 2.295], [0, -0.044, 2.318], [0, -0.03, 2.335], [0, -0.014, 2.33], [0, -0.004, 2.316]], 7) : [[0, -0.045, 2.28], [0, -0.03, 2.345]], (t) => [0.0055 + 0.004 * hill(t, 0.35, 0.3), 0.006 + 0.004 * hill(t, 0.4, 0.3)], n(6, 4), HEAD, { up: [1, 0, 0] });
  if (near) for (const side of [1, -1]) rod(f, 'gold', line([[side * 0.004, -0.026, 2.337], [side * 0.012, -0.032, 2.352], [side * 0.016, -0.046, 2.35], [side * 0.015, -0.052, 2.335]], 6), (t) => [0.0035 * (1 - 0.6 * t), 0.0035 * (1 - 0.6 * t)], 4, HEAD, { up: [1, 0, 0] });
  // golden leaves stand around the cone like flames, in front of them four arrows
  const felt = over(cone, 2);
  /** so far to the side of its front, so many metres off it */
  const beside = (t: number, z: number, off: number): P => {
    const { p, out } = felt(0.5 + t, lies(cone, z));
    return add(p, [out[0], out[1], 0], off);
  };
  const flame = (t: number) => 0.0015 + 0.0125 * soft(-0.3, 0.45, t) * soft(1.0, 0.45, t);
  const stands = (t: number, low: number, high: number, leans: number, many: number, k = 1): void => {
    const { out } = felt(0.5 + t, 0.1);
    leaf(f, Array.from({ length: many }, (_, i) => beside(t, mix(low, high, i / (many - 1)), 0.006 + leans * (i / (many - 1)) ** 2)), (s) => flame(s) * k, [out[0], out[1], 0], HEAD);
  };
  for (const side of [1, -1]) {
    for (const [t, high] of [[0.028, 2.17], [0.088, 2.08]]) {
      const from_ = high - 0.13;
      if (near) rod(f, 'gold', [beside(side * t, 1.69, 0.010), beside(side * t, mix(1.69, from_, 0.5), 0.010), beside(side * t, from_ + 0.01, 0.009)], () => [0.0033, 0.0033], 4, HEAD, { up: [0, 1, 0] });
      stands(side * t, near ? from_ : 1.69, high, 0.004, n(6, 3), n(0.95, 1.2));
    }
    const leaves = [[0.140, 1.935, 0.012], [0.185, 2.0, 0.026], [0.232, 1.925, 0.040], [0.280, 1.985, 0.040], [0.335, 1.90, 0.030], [0.400, 1.95, 0.020]] as const;
    for (const [t, high, leans] of near ? leaves : [leaves[1], leaves[3]]) stands(side * t, 1.688, high, leans, n(6, 3), n(1.05, 1.7));
    if (!near) continue;
    // a winged horse with the horns of a ram looks to each side
    rod(f, 'gold', line([[side * 0.004, 0.104, 1.684], [side * 0.012, 0.116, 1.708], [side * 0.023, 0.123, 1.730], [side * 0.030, 0.124, 1.742]], 6), (t) => [mix(0.0105, 0.0055, t), mix(0.0150, 0.0085, t)], 6, HEAD, { up: [0, 1, 0] });
    leaf(f, line([[side * -0.006, 0.112, 1.692], [side * 0.004, 0.120, 1.716], [side * 0.017, 0.126, 1.740], [side * 0.026, 0.127, 1.754]], 5), (t) => 0.0042 * (1.15 - t), [0, 1, 0], HEAD);
    rod(f, 'gold', line([[side * 0.022, 0.124, 1.748], [side * 0.036, 0.125, 1.744], [side * 0.052, 0.122, 1.731], [side * 0.063, 0.119, 1.721]], 6), (t) => [0.0062 - 0.0022 * soft(0, 0.6, t) + 0.0008 * hill(t, 0.92, 0.12), 0.0105 - 0.0048 * soft(0.1, 0.7, t) + 0.0012 * hill(t, 0.92, 0.12)], 6, HEAD, { up: [0, 0, 1] });
    rod(f, 'gold', [[side * 0.028, 0.125, 1.755], [side * 0.031, 0.124, 1.769]], (t) => [0.0042 * (1.1 - t), 0.003 * (1.1 - t)], 4, HEAD, { up: [0, 1, 0] });
    rod(f, 'gold', line([[side * 0.026, 0.126, 1.755], [side * 0.022, 0.129, 1.775], [side * 0.006, 0.129, 1.786], [side * -0.008, 0.126, 1.776], [side * -0.004, 0.123, 1.762]], 9), (t) => [0.0046 * (1.1 - t * 0.8), 0.0046 * (1.1 - t * 0.8)], 5, HEAD, { up: [0, 1, 0] });
    leaf(f, line([[side * 0.012, 0.114, 1.700], [side * 0.034, 0.121, 1.708], [side * 0.056, 0.119, 1.700]], 4), (t) => 0.0065 * (1.05 - t), [0, 1, 0.2], HEAD);
  }
}

// ------------------------------------------------------------ the yeti

interface Fur {
  rows: number;
  around: number;
  long: number;
  wide: number;
  /** how far the tips stand off and how deep the roots are, metres */
  lift: number;
  root?: number;
  skin: (p: P) => Skin;
  way?: (p: P) => P;
  bald?: (p: P, t: number, v: number) => boolean;
  range?: readonly [number, number];
}
/** Locks that grow out of a surface and hang down, lit as if they were round: for wool a strip of two pieces each, for a shaggy coat one, which the shader cuts to a point. */
function fur(f: Figure, grows: Skin3, dice: () => number, { rows, around, long, wide, lift, root = 0.012, skin, way = () => [0, 0, -1], bald = () => false, range = [0, 1] }: Fur, slot: 'wool' | 'shag' = 'wool'): void {
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < around; i++) {
      const [t, v] = [(i + 0.5 * (j % 2) + 0.6 * (dice() - 0.5)) / around, mix(...range, (j + 0.8 * dice()) / rows)];
      const { p, out } = grows(t, v);
      const [l, w, u, turn] = [long * (0.7 + 0.6 * dice()), wide * (0.75 + 0.5 * dice()), dice() * 7, dice() - 0.5];
      if (bald(p, t, v)) continue;
      const falls = way(p);
      const down = unit(add(falls, out, -(falls[0] * out[0] + falls[1] * out[1] + falls[2] * out[2])));
      const flat = cross(down, out);
      const along = unit(add(down, flat, turn * 0.7));
      const side = unit(cross(along, out));
      const at = (far: number, across: number, off: number, shade: number): Vertex => {
        const [x, y, z] = add(add(add(p, along, far * l), side, across * w), out, off);
        return { ...f.vertex([x, y, Math.max(z, 0.01)], slot, skin(p), shade, ...((slot === 'wool' ? [u + across * w, u + far * l] : [Math.floor(u * 2) + 0.5 + 0.49 * across, far]) as [number, number])), n: unit(add(add(out, side, across * 0.75), along, 0.25)) };
      };
      if (slot === 'shag') f.net([[at(-0.06, -1, -root, 0.65), at(-0.06, 1, -root, 0.65)], [at(1, -1, lift, 1), at(1, 1, lift, 1)]]);
      else f.net([[at(-0.08, -0.8, -root, 0.30), at(-0.08, 0.8, -root, 0.30)], [at(0.5, -1, lift * 0.75, 0.80), at(0.5, 1, lift * 0.75, 0.80)], [at(1, -0.5, lift, 1), at(1, 0.5, lift, 1)]]);
    }
  }
}
const diceOf = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

/** Its shoulders are wider than ours by so many metres. */
const BROAD = 0.082;
function yeti(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  const dice = diceOf(11);
  const body = curve([[0.72, 0.15, 0.15, -0.01, 0.4, 0], [0.80, 0.222, 0.19, -0.008, 0.6, 0], [0.95, 0.245, 0.212, 0.008, 0.6, 0], [1.08, 0.252, 0.222, 0.018, 0.6, 0], [1.22, 0.272, 0.212, 0.012, 0.6, 0], [1.34, 0.280, 0.188, -0.004, 0.6, 0], [1.42, 0.248, 0.16, -0.018, 0.6, 0], [1.49, 0.165, 0.13, -0.02, 0.6, 0], [1.54, 0.10, 0.10, -0.01, 0.6, 0]], n(11, 6));
  loft(f, 'wool', n(16, 8), body, { skin: spine, square: 2.2 });
  const arm: Row[] = [[0.80, 0.046, 0.05, 0.03, 0.6, 0.245], [0.95, 0.062, 0.068, 0.018, 0.6, 0.24], [1.10, 0.066, 0.074, 0.004, 0.6, 0.232], [1.22, 0.074, 0.084, 0, 0.6, 0.219], [1.33, 0.080, 0.092, -0.004, 0.6, 0.2], [1.41, 0.066, 0.08, -0.008, 0.6, 0.17], [1.455, 0.03, 0.045, -0.01, 0.6, 0.13]].map(([z, w, d, y, s, x]) => [z, w, d, y, s, x + BROAD]);
  const legs: Row[] = [[0.09, 0.066, 0.074, 0, 0.6, 0.1], [0.2, 0.068, 0.076, -0.004, 0.6, 0.1], [0.34, 0.082, 0.092, -0.01, 0.6, 0.101], [0.48, 0.088, 0.1, 0.002, 0.6, 0.103], [0.62, 0.106, 0.118, 0.002, 0.6, 0.106], [0.78, 0.126, 0.142, -0.006, 0.55, 0.106], [0.93, 0.122, 0.14, -0.008, 0.5, 0.1]];
  pair(f, 'wool', n(9, 6), near ? curve(arm, 9) : [arm[0], arm[2], arm[4], arm[6]], armSkin);
  pair(f, 'wool', n(9, 6), near ? curve(legs, 8) : [legs[0], legs[3], legs[6]], leg);
  const head = curve([[1.455, 0.082, 0.085, 0.01, 0.6, 0], [1.50, 0.108, 0.115, 0.016, 0.6, 0], [1.57, 0.119, 0.128, 0.018, 0.6, 0], [1.65, 0.118, 0.127, 0.012, 0.6, 0], [1.72, 0.102, 0.108, 0, 0.6, 0], [1.77, 0.071, 0.077, -0.01, 0.6, 0], [1.798, 0.028, 0.03, -0.016, 0.6, 0]], n(9, 6));
  const inFace = ([x, y, z]: P) => y > 0.04 && (x / 0.074) ** 2 + ((z - 1.610) / 0.080) ** 2 < 1;
  loft(f, 'wool', n(14, 7), head.map(([z, w, d, y, s, x]) => [z, w * 0.93, d * 0.86, y - 0.012, s, x]), { skin: () => HEAD, top: true });
  // ---- the face: a heavy brow over kind eyes, a broad nose, a mouth that smiles
  const xs = near ? [0, 0.008, 0.017, 0.027, 0.038, 0.05, 0.062, 0.074, 0.085] : [0, 0.04, 0.085];
  const hs = near ? [-0.102, -0.088, -0.075, -0.063, -0.053, -0.043, -0.033, -0.022, -0.011, 0, 0.011, 0.021, 0.031, 0.043, 0.058, 0.075, 0.09] : [-0.1, -0.05, 0, 0.04, 0.09];
  const cols = [...xs.slice(1).reverse().map((x) => -x), ...xs];
  const skin = (x: number, h: number): P => {
    const a = Math.abs(x);
    const y = 0.016 + 0.132 * Math.sqrt(clamp(1 - (x / 0.115) ** 2 - (h / (h > 0 ? 0.138 : 0.19)) ** 2, 0.05))
      + 0.021 * hill(h, 0.034, 0.013) * soft(0.078, 0.045, a) - 0.016 * hill(a, 0.034, 0.018) * hill(h, 0.006, 0.015)
      + 0.024 * hill(a, 0, 0.016) * hill(h, -0.020, 0.014) + 0.012 * hill(a, 0.0165, 0.008) * hill(h, -0.024, 0.008) + 0.010 * hill(a, 0, 0.012) * hill(h, 0.004, 0.018)
      + 0.024 * hill(a, 0, 0.045) * hill(h, -0.056, 0.027) + 0.011 * hill(a, 0.054, 0.018) * hill(h, -0.022, 0.018) + 0.006 * hill(a, 0, 0.03) * hill(h, -0.076, 0.009);
    return [x, y, 1.612 + h];
  };
  f.net(hs.map((h) => cols.map((x0) => {
    const x = x0 * Math.sqrt(clamp(1.02 - (h / 0.104) ** 2, 0.06));
    return f.vertex(skin(x, h), 'face', HEAD, h < -0.09 || Math.abs(x) > 0.075 ? 0.6 : 1, x, h);
  })));
  for (const side of [1, -1]) {
    if (!near) continue;
    const eye = (z: number, k: number): Row => [1.6165 + z, 0.0155 * k, 0.0155 * k, 0.1225, 1, side * 0.0345];
    loft(f, 'eye', 10, [eye(-0.0125, 0.59), eye(-0.0075, 0.87), eye(-0.001, 1), eye(0.0055, 0.93), eye(0.011, 0.70), eye(0.0148, 0.30)], { skin: () => HEAD, square: 2, top: true, foot: true });
    // lids
    rod(f, 'bare', line([[side * 0.0155, 0.1285, 1.6200], [side * 0.026, 0.1375, 1.6305], [side * 0.040, 0.1370, 1.6305], [side * 0.0535, 0.123, 1.6170]], 6), (t) => [0.0040 * Math.sin(0.3 + t * 2.5), 0.0045 * Math.sin(0.3 + t * 2.5)], 5, HEAD, { up: [0, 1, 0] });
    rod(f, 'bare', line([[side * 0.0155, 0.1275, 1.6140], [side * 0.027, 0.1350, 1.6035], [side * 0.041, 0.1340, 1.6035], [side * 0.0535, 0.122, 1.6135]], 6), (t) => [0.0030 * Math.sin(0.3 + t * 2.5), 0.0036 * Math.sin(0.3 + t * 2.5)], 5, HEAD, { up: [0, 1, 0] });
  }
  // ---- hands and feet
  f.both((side, bone) => {
    const [palm, foot]: Skin[] = [{ a: bone(BONE.hand) }, { a: bone(BONE.foot) }];
    const x = side * (0.247 + BROAD);
    loft(f, 'bare', n(9, 5), [[0.665, 0.014, 0.05, 0.033, 0.9, x], [0.69, 0.021, 0.059, 0.032, 1, x], [0.735, 0.025, 0.06, 0.031, 1, x], [0.79, 0.027, 0.045, 0.03, 0.8, x], [0.83, 0.03, 0.04, 0.03, 0.6, x]], { skin: () => palm, foot: true });
    if (near) {
      for (const [i, long] of [0.088, 0.100, 0.096, 0.074].entries()) {
        const y = 0.074 - i * 0.0285;
        rod(f, 'bare', [[x, y - 0.002, 0.688], [x, y + 0.004 - i * 0.003, 0.688 - long * 0.5], [x - side * 0.008, y + 0.006 - i * 0.005, 0.688 - long * 0.9], [x - side * 0.011, y + 0.006 - i * 0.005, 0.688 - long]], (t) => [0.0148 - 0.006 * t ** 3, 0.0148 - 0.006 * t ** 3], 6, palm, { up: [0, 1, 0] });
      }
      rod(f, 'bare', [[x - side * 0.004, 0.066, 0.765], [x - side * 0.012, 0.094, 0.735], [x - side * 0.018, 0.110, 0.700], [x - side * 0.02, 0.114, 0.683]], (t) => [0.0165 - 0.006 * t ** 3, 0.0165 - 0.006 * t ** 3], 6, palm, { up: [1, 0, 0] });
      for (let i = 0; i < 5; i++) rod(f, 'bare', [[side * (0.062 + i * 0.0235), 0.200 - i * i * 0.0045, 0.030], [side * (0.060 + i * 0.0245), 0.236 - i * i * 0.0055, 0.024], [side * (0.060 + i * 0.0245), 0.252 - i * i * 0.0055, 0.017]], (t) => [(0.0175 - i * 0.0014) * (1 - 0.35 * t * t), 0.019 - i * 0.0015 - 0.007 * t * t], 6, foot);
    }
    const sole = (y: number, w: number, h: number): Vertex[] => ([[1, 0], [1, 0.03], [0.6, h * 0.9], [0, h], [-0.6, h * 0.9], [-1, 0.03], [-1, 0], [1, 0]] as const).map(([a, z]) => f.vertex([side * (0.108 + 0.02 * y) + a * w, y, z], 'bare', foot, z < 0.01 ? 0.4 : 0.9));
    f.net([sole(-0.115, 0.025, 0.05), sole(-0.085, 0.055, 0.1), sole(0, 0.062, 0.12), sole(0.12, 0.069, 0.07), sole(0.205, 0.066, 0.045), sole(0.225, 0.045, 0.02)]);
  });
  // ---- fur
  const all = (rows: number, around: number, long: number, wide: number, lift: number) => ({ rows: near ? rows : Math.round(rows * 0.32), around: near ? around : Math.round(around * 0.27), long: long * (near ? 1 : 1.9), wide: wide * (near ? 1 : 2.6), lift: lift * (near ? 1 : 1.5) });
  fur(f, over(body), dice, { ...all(12, 26, 0.170, 0.030, 0.036), skin: (p) => spine(p[2]), range: [0.10, 0.97] });
  f.both((side, bone) => {
    const [a, l] = [arm, legs].map((rows) => over(rows.map(([z, w, d, y, s, x]) => [z, w, d, y, s, side * x])));
    fur(f, a, dice, { ...all(9, 12, 0.150, 0.027, 0.034), skin: (p) => armSkin(bone)(p[2]), range: [0.04, 0.95] });
    fur(f, l, dice, { ...all(8, 12, 0.140, 0.029, 0.028), skin: (p) => leg(bone)(p[2]), range: [0.05, 0.9] });
  });
  fur(f, over(head), dice, { ...all(10, 19, 0.110, 0.023, 0.028), skin: () => HEAD, bald: (p) => near && inFace(p), way: ([x, y, z]) => (y > 0 ? [x * 11, -0.35, (z - 1.625) * 9] : [x * 5, -0.4, -0.7]) });
  if (!near) return;
  // hair grows over the rim of the face
  const rim = (t: number, v: number) => {
    const [s, c] = [Math.sin(t * 2 * Math.PI), Math.cos(t * 2 * Math.PI)];
    const p = skin(s * (0.066 + 0.010 * v), c * (0.072 + 0.012 * v) - 0.004);
    return { p, out: unit([s * 0.5, 1, c * 0.5]) };
  };
  fur(f, rim, dice, { rows: 2, around: 27, long: 0.085, wide: 0.0135, lift: 0.022, skin: () => HEAD, way: ([x, , z]) => [x * 10, -0.5, (z - 1.608) * 10 - 0.15] });
  // brows like an old man's
  for (const side of [1, -1]) fur(f, (t) => ({ p: [side * (0.014 + 0.044 * t), 0.150 - 0.020 * t * t, 1.6475 - 0.006 * t], out: [side * 0.2, 0.95, 0.25] }), dice, { rows: 2, around: 5, long: 0.034, wide: 0.0085, lift: 0.008, skin: () => HEAD, way: () => [side, 0, -0.25] });
  // a pass for the lifts on a ribbon
  const hung: Skin = { a: BONE.chest };
  for (const side of [1, -1]) rod(f, 'ribbon', line([[side * 0.10, -0.11, 1.52], [side * 0.142, 0.02, 1.515], [side * 0.115, 0.165, 1.43], [side * 0.06, 0.255, 1.28], [side * 0.006, 0.292, 1.158]], 9), () => [0.0085, 0.002], 4, hung, { up: [0, 0.8, 0.6] });
  stud(f, 'pass', [0, 0.292, 1.100], unit([0.05, 1, 0.10]), unit([0.03, -0.10, 1]), [0.036, 0.052, 0.004], hung);
}

// ------------------------------------------------------------ a grandmother with baursaks

/** The way along the edge of an opening for a face, and what lies how far from it: metres along, metres away. */
const from = (edge: readonly P[]) => {
  const run = [0];
  for (let i = 1; i < edge.length; i++) run.push(run[i - 1] + Math.hypot(...add(edge[i], edge[i - 1], -1)));
  return (p: P): [number, number] => {
    let best: [number, number] = [0, 9];
    for (let i = 1; i < edge.length; i++) {
      const way = add(edge[i], edge[i - 1], -1);
      const d = add(p, edge[i - 1], -1);
      const t = clamp((d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) / Math.max(way[0] ** 2 + way[1] ** 2 + way[2] ** 2, 1e-9));
      const away = Math.hypot(...add(d, way, -t));
      if (away < best[1]) best = [mix(run[i - 1], run[i], t), away];
    }
    return best;
  };
};

/** Her shoulders are narrower than ours by so many metres. */
const SMALL = -0.016;
function apa(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  const dice = diceOf(5);
  // ---- a long light dress with two flounces, wide sleeves that end in one
  const folds = (deep: number, many: number, from_ = 0) => (t: number, row: number) => (near ? deep * Math.sin(t * 2 * Math.PI * many + from_) * soft(1.1, 0, row) : 0);
  loft(f, 'gown', n(44, 9), near ? curve([[0.075, 0.292, 0.256, 0, 0.75], [0.16, 0.276, 0.240, 0, 0.9], [0.26, 0.258, 0.224, 0, 0.9], [0.345, 0.232, 0.200, 0, 0.45]], 5) : [[0.075, 0.292, 0.256, 0, 0.8], [0.345, 0.236, 0.206, 0, 0.8]], { skin: below, round: 1.7, square: 2.1, wave: folds(0.014, 11) });
  loft(f, 'gown', n(40, 8), near ? curve([[0.325, 0.262, 0.228, 0, 0.85], [0.42, 0.248, 0.214, 0, 0.95], [0.55, 0.230, 0.196, 0, 0.85], [0.70, 0.200, 0.166, 0, 0.5]], 5) : [[0.325, 0.262, 0.228, 0, 0.9], [0.70, 0.206, 0.172, 0, 0.7]], { skin: below, round: 1.5, square: 2.1, wave: folds(0.010, 10, 1) });
  const arm = sleeve(0.030, 0.014, 0.885).map(([z, w, d, y, s, x], i) => [z, w + (i ? 0 : 0.007), d + (i ? 0 : 0.007), y, s, x + SMALL]);
  pair(f, 'gown', n(14, 5), near ? curve(arm, 11) : [arm[0], arm[2], arm[4], arm[7]], armSkin, { round: 0.371, base: 0.885, from: 5, wave: (t, row) => (near ? 0.004 * Math.sin(t * 25 + row * 9) * soft(1, 0.7, row) : 0) });
  hands(f, near, SMALL);
  shoes(f, 'boot', near, 0.115);
  // ---- the kamzol: velvet, no sleeves, silver buttons
  const kamzol: Row[] = [[KAMZOL.hem, 0.250, 0.212, 0, 0.75], [0.75, 0.238, 0.200, 0, 0.95], [0.90, 0.217, 0.177, 0], [1.02, 0.197, 0.158, 0.003], [1.12, 0.192, 0.156, 0.010], [1.235, 0.198, 0.163, 0.016], [1.33, 0.198, 0.146, 0.008], [1.39, 0.184, 0.118, -0.002], [1.42, 0.150, 0.096, -0.008]];
  loft(f, 'kamzol', n(28, 8), near ? curve(kamzol, 12) : [kamzol[0], kamzol[3], kamzol[5], kamzol[8]], { skin: below, square: 2.35, round: KAMZOL.round, base: KAMZOL.hem, wave: (t, row) => (near ? 0.006 * Math.sin(t * 50) * soft(0.35, 0, row) : 0) });
  if (near) for (let i = 0; i < 4; i++) {
    const z = 0.80 + i * 0.085;
    const y = 0.186 - 0.045 * soft(0.75, 1.05, z);
    rod(f, 'silver', [[0, y - 0.006, z], [0, y + 0.007, z], [0, y + 0.0125, z]], (t) => [0.0165 * (1 - 0.6 * t * t), 0.0165 * (1 - 0.6 * t * t)], 8, below(z));
  }
  // ---- the kimeshek: a hood that frames the face, a cape over chest and shoulders, a low turban wound on top
  face(f, { broad: 0.004, old: 1, smile: 0.8 }, { far: !near, lowest: -0.13, highest: 0.09 });
  const hood = hooded({ low: 1.480, high: 1.662, wide: 0.0675, more: 0.010, flare: 0.022 });
  const near_ = from(hood.edge(26, 0.004));
  /** the neck gives way little by little between the head and the shoulders */
  const throat = (z: number): Skin => ({ a: BONE.head, b: BONE.chest, w: soft(1.51, 1.44, z) });
  const wide = n(24, 8);
  f.net((near ? [1.460, 1.471, 1.480, 1.484, 1.493, 1.508, 1.530, 1.557, 1.587, 1.614, 1.636, 1.651, 1.661, 1.69] : [1.46, 1.485, 1.54, 1.61, 1.66]).map((z) => Array.from({ length: wide + 1 }, (_, i) => {
    // more columns near the face, where the thread is
    const t = i / wide;
    const a = mix(hood.free(z), 2 * Math.PI - hood.free(z), t - 0.10 * Math.sin(t * 2 * Math.PI));
    const p = hood.at(z, a, 0.005 * hill(Math.min(a - hood.free(z), 2 * Math.PI - hood.free(z) - a), 0, 0.14));
    const q: P = [-p[0], p[1], z];
    const [u, v] = near ? near_(q) : [0, 1];
    return f.vertex(q, 'linen', throat(z), 0.95, u, v);
  })));
  const cape: Row[] = [[0.94, 0.232, 0.196, -0.006], [1.06, 0.234, 0.196, 0.0], [1.18, 0.246, 0.194, 0.006], [1.29, 0.254, 0.180, 0.004], [1.365, 0.242, 0.156, 0], [1.415, 0.204, 0.132, -0.004], [1.455, 0.142, 0.110, -0.006], [1.485, 0.098, 0.098, -0.006], [1.51, 0.074, 0.086, -0.006]];
  const drape = over(cape, 2.2);
  const [tall, round] = [n(8, 4), n(28, 8)];
  // it hangs down to a rounded tip on the breast, and to a longer one on the back
  const edge = (t: number) => 1.265 - 0.125 * hill(t, 0.5, 0.115) - 0.24 * (hill(t, 0, 0.16) + hill(t, 1, 0.16));
  f.net(Array.from({ length: tall }, (_, j) => Array.from({ length: round + 1 }, (_, i) => {
    const t = i / round;
    const z = mix(edge(t), 1.494 - 0.022 * hill(t, 0.5, 0.10), (j / (tall - 1)) ** 0.85);
    const { p, out } = drape(t, lies(cape, z));
    const fold = near ? 0.0055 * Math.sin(t * 2 * Math.PI * 7) * soft(1.45, 1.28, z) : 0;
    // its upper edge lies close to the hood
    const close = hood.at(z, (2 * t + 1) * Math.PI, 0.0075);
    const at = add(p, out, fold).map((v, k) => mix(v, close[k], soft(1.435, 1.482, z))) as unknown as P;
    return f.vertex(at, 'linen', throat(z), clamp(0.92 + fold * 14), t * 1.35, (z - edge(t)) * 1.06);
  })));
  const turban: Row[] = near ? curve([[1.642, 0.088, 0.106, -0.010, 0.6], [1.655, 0.108, 0.126, -0.011, 0.9], [1.685, 0.117, 0.136, -0.013, 1], [1.715, 0.113, 0.131, -0.016, 1], [1.742, 0.096, 0.111, -0.020, 1], [1.758, 0.066, 0.077, -0.022, 1], [1.765, 0.030, 0.036, -0.022, 1]], 10) : [[1.645, 0.105, 0.12, -0.01], [1.69, 0.116, 0.135, -0.012], [1.735, 0.10, 0.116, -0.018], [1.76, 0.05, 0.06, -0.02]];
  loft(f, 'linen', n(24, 7), turban, { skin: () => HEAD, square: 2, base: -2, top: true });
  // ---- a dish as wide as the shoulders, and what she has baked since five in the morning
  const held: Skin = { a: BONE.hang };
  const [gy, gz] = [HAND.grip[1], HAND.grip[2]];
  loft(f, 'wood', n(26, 9), near ? [[gz - 0.046, 0.115, 0.115, gy, 0.5], [gz - 0.040, 0.150, 0.150, gy, 0.8], [gz - 0.012, 0.187, 0.187, gy], [gz + 0.014, 0.205, 0.205, gy], [gz + 0.018, 0.202, 0.202, gy], [gz + 0.013, 0.192, 0.192, gy, 0.9], [gz - 0.004, 0.172, 0.172, gy, 0.55]] : [[gz - 0.046, 0.115, 0.115, gy, 0.6], [gz + 0.016, 0.205, 0.205, gy], [gz, 0.17, 0.17, gy, 0.7]], { skin: () => held, square: 2, foot: true, top: true, round: 1.3, base: gz - 0.036, from: 10 });
  for (const [many, r, z] of near ? [[15, 0.153, 0.012], [10, 0.100, 0.024], [4, 0.042, 0.032], [9, 0.112, 0.050], [5, 0.056, 0.066], [2, 0.018, 0.094]] : [[6, 0.115, 0.022], [1, 0, 0.055]]) {
    for (let i = 0; i < many; i++) {
      const a = ((i + 0.5 * dice()) / many) * 2 * Math.PI;
      const [x, y, h, s] = [Math.sin(a) * r, Math.cos(a) * r + gy, gz + z + 0.007 * dice(), (near ? 0.0315 : 0.068) * (0.86 + 0.28 * dice())];
      const [skew, long] = [(dice() - 0.5) * 0.014, 1 + 0.22 * dice()];
      loft(f, 'dough', n(7, 5), (near ? [[-0.40, 0.84, 0.55], [0.12, 1, 0.9], [0.62, 0.66, 1]] : [[-0.5, 0.7, 0.7], [0.4, 0.9, 1]]).map(([v, k, shade]) => [h + v * s, s * k * long, s * k, y + skew * v, shade, x]), { skin: () => held, square: 2.3, top: true, round: 0.2, base: h - i * 0.07, from: dice() * 3 });
    }
  }
}

// ------------------------------------------------------------ Aldar Kose, who outwits every rich man of the steppe

/** The fur coat he sells, thrown over the arm that he holds out: the wind goes in through one hole and out through another. */
function rags(f: Figure, near: boolean, chapan: readonly Row[]): void {
  const skin: Skin = { a: BONE.hang };
  // what hangs from a hand is built where that hand is while the arm hangs down
  const [dx, dy, dz] = [0.024, -0.311, -0.311];
  const [round, wide, inner, outer] = [0.086, 0.46, 0.73, 0.48];
  const cloth = over(chapan, 2.35);
  /** a = from the elbow to the hand, d = metres over the arm, on the side of the body more than nothing */
  const at = (a: number, d: number): P => {
    const turn = clamp(d / round, -Math.PI / 2, Math.PI / 2);
    const hangs = Math.abs(d) - Math.abs(turn) * round;
    const y = 0.185 + (a - 0.5) * (0.30 + 0.28 * hangs) + 0.02 * hangs;
    const z = 1.154 - 0.138 * y + round * Math.cos(turn) - hangs;
    let x = -0.254 + round * Math.sin(turn) + hangs * (0.060 * Math.sin(a * 9 + 1.2) + 0.035 * Math.sin(a * 21 + d * 3));
    // inside it lies on what he wears himself
    if (d > 0) {
      const v = lies(chapan, z);
      const [w, deep] = [-cloth(0.25, v).p[0], cloth(0.5, v).p[1]];
      x = Math.min(x - 0.070 * soft(0.1, 0.55, hangs), -w * (1 - clamp(Math.abs(y) / deep) ** 2.35) ** (1 / 2.35) - 0.016);
    } else x -= 0.09 * hangs;
    return [x + dx, y + dy, z + dz];
  };
  const edge = (a: number): [number, number] => [inner + 0.025 * Math.sin(a * 8), -outer - 0.02 * Math.sin(a * 7 + 1)];
  const quarter = round * Math.PI / 2;
  const [down, top, up] = near ? [[1, 0.8, 0.6, 0.4, 0.2], [1, 0.5, 0, -0.5, -1], [0.35, 0.7, 1]] : [[1, 0.5], [1, 0, -1], [1]];
  const rows = (a: number) => [...down.map((k) => mix(quarter, edge(a)[0], k)), ...top.map((k) => k * quarter), ...up.map((k) => mix(-quarter, edge(a)[1], k))];
  const many = near ? 10 : 2;
  const columns = Array.from({ length: many + 1 }, (_, i) => 1 - i / many);
  f.net(rows(0).map((_, j) => columns.map((a) => f.vertex(at(a, rows(a)[j]), 'shag', skin, 1, 20 + a * wide, rows(a)[j]))));
  // its sleeves come out of the far side and hang down
  const sleeves = [[0.385, 0.030, 0.50], [0.030, -0.020, 0.56]].map(([y, away, low]): Row[] => [[low, 0.062, 0.050, y + away, 1, -0.366], [low + 0.055, 0.060, 0.048, y + away, 1, -0.366], [mix(low, 0.96, 0.4), 0.054, 0.042, y + away * 0.2, 1, -0.362], [0.95, 0.046, 0.036, y - away * 1.2, 1, -0.346], [1.08, 0.030, 0.030, y - away * 2.4, 1, -0.312]].map(([z, w, d, y1, shade, x]) => [z + dz, w, d, y1 + dy, shade, x + dx]));
  for (const rows of sleeves) loft(f, 'shag', near ? 8 : 4, near ? rows : [rows[0], rows[3], rows[4]], { skin: () => skin, square: 2, round: 0.3, from: 22, base: rows[0][0], top: true });
  if (!near) return;
  const dice = diceOf(3);
  const grows: Skin3 = (t, v) => {
    const a = 1 - t;
    const d = (k: number) => mix(...edge(a), clamp(k));
    const rise = add(at(a, d(v + 0.01)), at(a, d(v - 0.01)), -1);
    return { p: at(a, d(v)), out: unit(cross(rise, add(at(a - 0.01, d(v)), at(a + 0.01, d(v)), -1))) };
  };
  const shaggy = { long: 0.092, wide: 0.020, lift: 0.022, root: 0.004, skin: () => skin };
  fur(f, grows, dice, {
    // it is thin, from inside nobody sees a root
    ...shaggy, root: -0.001, rows: 15, around: 12, way: ([x]) => [x > -0.23 ? 0.5 : -0.5, 0, -1],
    // nothing grows where a hole is, and nothing hangs over it
    bald: (_, t, v) => {
      const d = mix(...edge(1 - t), v);
      if (t < 0.10 || Math.abs(d) < 0.075) return true;
      const [from_, to] = d > 0 ? [d, d + 0.09] : [d - 0.09, d];
      return HOLES.some(([x, y, r]) => Math.hypot((1 - t) * wide - x, d - clamp(y, from_, to)) < r + 0.010);
    },
  }, 'shag');
  for (const rows of sleeves) fur(f, over(rows, 2), dice, { ...shaggy, rows: 6, around: 7, range: [0.20, 0.95] }, 'shag');
}

function aldar(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  // ---- a velvet chapan down to the knees, open at the breast, wide sleeves, a sash
  const chapan: Row[] = [[CHAPAN.hem, 0.268, 0.226, 0, 0.7], [0.60, 0.250, 0.206, -0.002, 0.9], [0.78, 0.230, 0.180, -0.004], [0.93, 0.212, 0.160, -0.004], [1.035, 0.186, 0.138, 0], [1.14, 0.190, 0.140, 0.004], [1.25, 0.203, 0.146, 0.006], [1.335, 0.209, 0.138, 0.001], [1.39, 0.204, 0.116, -0.005], [1.435, 0.166, 0.094, -0.010], [1.468, 0.108, 0.082, -0.012], [1.50, 0.082, 0.078, -0.012]];
  loft(f, 'chapan', n(30, 8), near ? curve(chapan, 17) : [chapan[0], chapan[3], chapan[4], chapan[7], chapan[9], chapan[11]], { skin: below, square: 2.35, round: CHAPAN.round, base: CHAPAN.hem, wave: (t, row) => (near ? 0.012 * Math.sin(t * 2 * Math.PI * 7 + 1) * soft(0.42, 0, row) : 0) });
  const arm = sleeve(0.030, 0.018, 0.872);
  pair(f, 'chapan', n(13, 5), near ? curve(arm, 11) : [arm[0], arm[2], arm[4], arm[7]], armSkin, { round: 0.42, base: 0.872, from: 10, wave: (t, row) => (near ? 0.0045 * Math.sin(t * 25 + row * 17) * hill(row, 0.4, 0.3) : 0) });
  hands(f, near);
  const sash: Row[] = [[0.985, 0.200, 0.152, -0.001, 0.8], [1.0, 0.207, 0.158, 0], [1.03, 0.204, 0.155, 0], [1.06, 0.201, 0.152, 0], [1.075, 0.192, 0.144, 0, 0.8]];
  loft(f, 'sash', n(26, 8), near ? sash : [sash[1], sash[3]], { skin: spine, square: 2.35, round: 1.1 });
  if (near) for (const [x, low] of [[0.075, 0.70], [0.105, 0.76]]) rod(f, 'sash', line([[x, 0.150, 1.03], [x + 0.010, 0.176, 0.98], [x + 0.014, 0.186, 0.88], [x + 0.012, 0.196, low]], 6), (t) => [0.016 + 0.014 * t, 0.004], 4, (p) => below(p[2]), { up: [0, 1, 0] });
  // ---- trousers in soft boots whose toes turn up
  pair(f, 'boot', n(11, 5), near ? curve([[0.09, 0.049, 0.056, 0.002, 0.8, 0.084], [0.2, 0.055, 0.062, -0.004, 0.9, 0.085], [0.33, 0.066, 0.074, -0.010, 0.9, 0.086], [0.46, 0.070, 0.078, -0.002, 0.9, 0.087]], 6) : [[0.09, 0.049, 0.056, 0.002, 0.8, 0.084], [0.46, 0.070, 0.078, -0.002, 0.9, 0.087]], leg);
  pair(f, 'low', n(10, 5), [[0.44, 0.064, 0.072, 0, 0.7, 0.087], [0.60, 0.072, 0.080, 0, 0.7, 0.089], [0.75, 0.085, 0.095, -0.004, 0.6, 0.09]], leg);
  shoes(f, 'boot', near, 0.115, 1.03, 0.035);
  // ---- the shirt in the opening, a face without a beard, ears that stand off
  loft(f, 'top', n(14, 6), [[1.40, 0.10, 0.108, -0.006, 0.8], [1.47, 0.078, 0.076, -0.008, 0.8], [1.492, 0.070, 0.070, -0.008, 0.9], [1.496, 0.062, 0.062, -0.008, 0.6]], { skin: () => ({ a: BONE.chest, b: BONE.head, w: 0.3 }), square: 2 });
  face(f, { broad: 0.0035, smile: 1 }, { back: true, far: !near });
  if (near) ears(f);
  // short black hair under the hat, before the ears and behind them
  const hair = n(18, 6);
  f.net((near ? [1.522, 1.532, 1.555, 1.580, 1.596, 1.606, 1.630, 1.662] : [1.53, 1.58, 1.61, 1.65]).map((z) => {
    const free = z < 1.59 ? 1.98 : z < 1.60 ? 1.42 : 1.22;
    return Array.from({ length: hair + 1 }, (_, i) => {
      const t = i / hair;
      const p = onHead(z, mix(free, 2 * Math.PI - free, t), (z < 1.53 ? 0.002 : 0.010) * Math.sqrt(Math.sin(Math.PI * t)) + 0.0015);
      return f.vertex([-p[0], p[1], z], 'hair', HEAD, 0.9, t * 0.35, z);
    });
  }));
  // ---- the hat: tall white felt in four gores, the brim split at the sides and turned up, dark horns on it
  const crown: Row[] = [[1.640, 0.0850, 0.1020, -0.008, 0.7], [1.655, 0.0880, 0.1060, -0.008], [1.70, 0.0900, 0.1080, -0.009], [1.75, 0.0860, 0.1020, -0.010], [1.80, 0.0730, 0.0860, -0.011], [1.845, 0.0520, 0.0610, -0.012], [1.876, 0.0280, 0.0320, -0.012], [1.892, 0.0110, 0.0120, -0.012]];
  loft(f, 'felt', n(24, 7), near ? curve(crown, 12) : [crown[0], crown[2], crown[4], crown[6]], { skin: () => HEAD, square: 2, round: 0.62, base: -1, top: true, wave: (t, row) => (near ? 0.0035 * Math.abs(Math.sin(t * 4 * Math.PI)) * soft(0.1, 0.4, row) * soft(1.1, 0.7, row) : 0) });
  if (near) loft(f, 'felt', 6, [[1.885, 0.010, 0.010, -0.012], [1.900, 0.013, 0.013, -0.012], [1.912, 0.008, 0.008, -0.012]], { skin: () => HEAD, square: 2, base: -1, top: true });
  for (const back of [0, 1]) {
    // each half of the brim is a sail: high in the middle, down at the split
    const wide = n(16, 5);
    const at = (t: number, v: number, off: number): P => {
      const a = (t - 0.5) * 2.86;
      const high = 0.108 * Math.sqrt(Math.max(Math.cos(a * 1.02), 0.02));
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const out = 0.0065 + 0.034 * v * (0.45 + 0.55 * c) + off;
      const sign = back ? -1 : 1;
      return [sign * s * (0.0885 + out), sign * c * (0.1070 + out) - 0.008, 1.648 + 0.008 * (1 - c) + high * v];
    };
    const sheet = (off: number) => (near ? [0, 0.25, 0.5, 0.75, 0.93, 1] : [0, 1]).map((v) => Array.from({ length: wide + 1 }, (_, i) => {
      const t = i / wide;
      return f.vertex(at(t, v, v === 1 ? 0.0035 : off), 'felt', HEAD, off < 0.003 && v < 0.8 ? 0.75 : 1, (t - 0.5) * 0.30, off > 0.003 ? v * 0.104 : -1);
    }));
    f.net(sheet(0.0065));
    if (near) f.net(sheet(0));
  }
  rags(f, near, chapan);
  // ---- a dombra on his back, the neck over the left shoulder
  const carried: Skin = { a: BONE.chest };
  const [low, high]: P[] = [[0.150, -0.245, 0.80], [-0.245, -0.180, 1.655]];
  const way = unit(add(high, low, -1));
  const out = unit(cross(way, unit(cross([0, -1, 0], way))));
  const side = cross(way, out);
  const on = (along: number, across: number, off: number): P => add(add(add(low, way, along), side, across), out, off);
  // a pear cut in half: its flat side with the hole looks away from the back
  const pear = (s: number) => 0.112 * Math.sqrt(clamp(s / 0.075)) * (1 - 0.86 * soft(0.09, 0.385, s) ** 1.15);
  const cuts = near ? [0.0, 0.012, 0.035, 0.07, 0.11, 0.16, 0.21, 0.26, 0.31, 0.36, 0.39] : [0, 0.05, 0.16, 0.38];
  const shell = n(9, 4);
  f.net(cuts.map((s) => Array.from({ length: shell + 1 }, (_, i) => {
    const a = (i / shell) * Math.PI;
    const w = pear(s);
    return f.vertex(on(s, -Math.cos(a) * w, -Math.sin(a) * Math.min(w * 0.72, 0.062)), 'neck', carried, 0.9, i * 0.02, s);
  })));
  f.net(cuts.map((s) => [1, 0.33, -0.33, -1].map((k) => f.vertex(on(s, k * pear(s), 0.004 * (1 - k * k)), 'lacquer', carried, 1, 10 + k * pear(s), s - 0.150))));
  rod(f, 'neck', [on(0.355, 0, -0.002), on(0.62, 0, -0.002), on(0.80, 0, -0.002)], () => [0.0125, 0.0105], n(6, 4), carried, { up: out });
  rod(f, 'neck', [on(0.79, 0, -0.004), on(0.84, 0, -0.008), on(0.895, 0, -0.012)], (t) => [0.017 + 0.004 * Math.sin(t * 3), 0.009], n(6, 4), carried, { up: out });
  if (near) {
    for (const k of [-1, 1]) {
      rod(f, 'string', [on(0.055, k * 0.0045, 0.014), on(0.80, k * 0.0035, 0.011)], () => [0.0009, 0.0009], 3, carried, { up: out });
      rod(f, 'neck', [on(0.845 + k * 0.012, k * 0.014, -0.006), on(0.845 + k * 0.012, k * 0.042, -0.006)], (t) => [0.0035 + 0.003 * t, 0.0035 + 0.003 * t], 5, carried, { up: out });
    }
    for (let i = 0; i < 9; i++) rod(f, 'string', [on(0.39 + i * 0.045, -0.0135, 0.0085), on(0.39 + i * 0.045, 0.0135, 0.0085)], () => [0.0012, 0.0012], 3, carried, { up: out });
    rod(f, 'string', [on(0.075, -0.016, 0.008), on(0.075, 0.016, 0.008)], () => [0.0022, 0.0055], 4, carried, { up: out });
    // a strap over the shoulder and under the arm
    const cloth = over(curve(chapan, 19), 2.35);
    const strap = Array.from({ length: 20 }, (_, i) => {
      const t = i / 19;
      const { p, out: off } = cloth(mix(0.17, 0.86, t), lies(chapan, mix(1.458, 1.045, soft(0.12, 1, t) * 0.6 + t * 0.4)));
      return add(p, off, 0.006);
    });
    f.net([-1, 1].map((k) => strap.map((p, i) => f.vertex(add(p, [0, 0, 1], k * 0.013), 'boot', spine(p[2]), 1, i * 0.04, k))));
  }
}

// ------------------------------------------------------------ somebody back from Baikonur

/** The suit keeps his shoulders so much farther apart. */
const SUITED = 0.05;
function cosmonaut(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  // stiff cloth gives way in rings where a joint is
  const at = (rows: Row[], z: number, more: number, light = 1): Row => {
    const i = clamp(rows.findIndex((r) => r[0] >= z), 1, rows.length - 1);
    const t = clamp((z - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]));
    return rows[i].map((v, k) => (mix(rows[i - 1][k], v, t) + (k === 1 || k === 2 ? more : 0)) * (k === 4 ? light : 1));
  };
  const rings = (few: Row[], low: number, many: number): Row[] => {
    if (!near) return few.filter((_, i) => i % 3 === 0 || i === few.length - 1);
    const rows = curve(few, 12);
    const high = low + many * 0.05;
    const folds = Array.from({ length: many * 4 + 1 }, (_, i) => at(rows, low + i * 0.0125, [0.0065, 0, -0.0075, 0][i % 4], [1, 0.9, 0.6, 0.9][i % 4]));
    return [...rows.filter((r) => r[0] < low - 0.008), ...folds, ...rows.filter((r) => r[0] > high + 0.008)];
  };
  const torso = curve([[0.765, 0.150, 0.130, -0.006, 0.55], [0.81, 0.208, 0.170, -0.005, 0.8], [0.88, 0.226, 0.186, -0.004], [0.97, 0.226, 0.184, -0.002], [1.07, 0.222, 0.180, 0.002], [1.17, 0.234, 0.186, 0.006], [1.27, 0.248, 0.190, 0.006], [1.36, 0.248, 0.178, 0], [1.42, 0.214, 0.156, -0.004], [1.462, 0.160, 0.138, -0.004]], 12);
  loft(f, 'suit', n(22, 7), rings(torso, 0.985, 2), { skin: spine, square: 2.4, round: 1.2, from: -0.6 });
  const arm: Row[] = [[0.905, 0.044, 0.047, 0.022, 1, 0.24], [0.99, 0.058, 0.062, 0.016, 1, 0.236], [1.08, 0.063, 0.068, 0.006, 1, 0.23], [1.16, 0.066, 0.072, 0.001, 1, 0.224], [1.25, 0.070, 0.079, 0, 1, 0.214], [1.33, 0.071, 0.084, -0.002, 1, 0.198], [1.39, 0.058, 0.074, -0.004, 1, 0.176], [1.435, 0.030, 0.046, -0.006, 1, 0.144]].map(([z, w, d, y, s, x]) => [z, w, d, y, s, x + SUITED]);
  pair(f, 'suit', n(12, 5), rings(arm, 1.055, 3), armSkin, { round: 0.42, from: -0.105, top: true });
  const legs: Row[] = [[0.090, 0.074, 0.084, 0.002, 0.8, 0.091], [0.13, 0.072, 0.081, 0, 0.95, 0.092], [0.22, 0.078, 0.086, -0.004, 1, 0.093], [0.34, 0.084, 0.093, -0.008, 1, 0.095], [0.46, 0.086, 0.094, 0, 1, 0.096], [0.58, 0.091, 0.100, 0.003, 1, 0.097], [0.72, 0.103, 0.114, -0.002, 0.95, 0.1], [0.84, 0.110, 0.128, -0.006, 0.75, 0.098], [0.93, 0.104, 0.124, -0.008, 0.6, 0.09]];
  pair(f, 'suit', n(12, 5), rings(legs, 0.41, 3), leg, { round: 0.55, from: -0.1375 });
  // bands, belt, boots, gloves
  const band = (rows: Row[], z: number, high: number, more = 0.005): Row[] => (near ? [at(rows, z, 0), at(rows, z + 0.004, more), at(rows, z + high - 0.004, more), at(rows, z + high, 0)] : [at(rows, z, more), at(rows, z + high, more)]);
  for (const [z, high] of [[1.262, 0.032], [0.945, 0.022]]) pair(f, 'trim', n(12, 5), band(arm, z, high), armSkin);
  for (const [z, high] of [[0.70, 0.034], [0.30, 0.024]]) pair(f, 'trim', n(12, 5), band(legs, z, high), leg);
  loft(f, 'trim', n(22, 7), band(torso, 0.935, 0.036, 0.007), { skin: spine, square: 2.4 });
  shoes(f, 'suit', near, 0.098, 1.28);
  f.both((side, bone) => {
    const foot: Skin = { a: bone(BONE.foot) };
    const sole = (y: number, w: number): Vertex[] => [[1, 0], [1, 0.024], [-1, 0.024], [-1, 0]].map(([k, z]) => f.vertex([side * 0.083 + k * w, y, z - 0.003], 'rubber', foot, 0.9));
    if (near) f.net([sole(-0.112, 0.03), sole(-0.07, 0.049), sole(0.0, 0.054), sole(0.13, 0.063), sole(0.215, 0.05), sole(0.245, 0.02)], true);
    const hand: Skin = { a: bone(BONE.hand) };
    const x = side * (0.2385 + SUITED);
    if (near) loft(f, 'steel', 12, [[0.880, 0.040, 0.043, 0.024, 0.8, x], [0.884, 0.049, 0.052, 0.024, 1, x], [0.902, 0.049, 0.052, 0.024, 1, x], [0.906, 0.041, 0.044, 0.024, 0.8, x]], { skin: () => hand, square: 2 });
    loft(f, 'suit', n(10, 4), [[0.745, 0.019, 0.050, 0.032, 0.9, x], [0.775, 0.025, 0.054, 0.032, 1, x], [0.825, 0.029, 0.050, 0.030, 1, x], [0.885, 0.035, 0.038, 0.026, 0.9, x]], { skin: () => hand, foot: true });
    if (!near) return;
    for (const [i, long] of [0.074, 0.084, 0.080, 0.064].entries()) {
      const y = 0.068 - i * 0.0245;
      for (const [slot, a, b] of [['suit', 0, 0.78], ['trim', 0.74, 1]] as const) rod(f, slot, [a, (a + b) / 2, b].map((t): P => [x - side * 0.012 * t * t, y + (0.010 - i * 0.006) * t, 0.758 - long * t]), (t) => [0.0128 - (slot === 'trim' ? 0.005 * t * t : 0), 0.0128 - (slot === 'trim' ? 0.005 * t * t : 0)], 6, hand, { up: [0, 1, 0] });
    }
    rod(f, 'suit', [[x - side * 0.004, 0.060, 0.822], [x - side * 0.012, 0.088, 0.792], [x - side * 0.018, 0.100, 0.760], [x - side * 0.019, 0.102, 0.746]], (t) => [0.0145 - 0.005 * t ** 3, 0.0145 - 0.005 * t ** 3], 6, hand, { up: [1, 0, 0] });
  });
  // ---- the helmet: a white ball, a golden mirror in it
  const ball = (r: number, squeeze: number) => (v: number): Row => [1.624 + r * Math.sin(v) * squeeze, r * Math.cos(v), r * Math.cos(v) * 1.03, 0.012, 1, 0];
  const shell = ball(0.160, 1.02);
  const steps = (a: number, b: number, k: number) => Array.from({ length: k }, (_, i) => mix(a, b, i / (k - 1)));
  loft(f, 'suit', n(22, 8), [[1.478, 0.132, 0.130, 0.004, 0.7], [1.494, 0.128, 0.127, 0.006, 0.8], ...steps(-0.72, 1.5, n(10, 4)).map(shell)], { skin: () => HEAD, square: 2, top: true, round: 3, from: 3 });
  const glass = ball(0.1655, 1.0);
  const [low, high, wide] = [-0.62, 0.70, 0.205];
  const across = n(16, 6);
  f.net((near ? [-0.995, -0.96, -0.88, -0.7, -0.35, 0, 0.35, 0.7, 0.88, 0.96, 0.995] : [-0.98, -0.6, 0.6, 0.98]).map((s) => {
    const [z, w, , y] = glass(mix(low, high, 0.5 + 0.5 * s));
    const turn = wide * 2 * Math.PI * (1 - s ** 4) ** 0.25;
    return Array.from({ length: across + 1 }, (_, i) => {
      const a = mix(turn, -turn, i / across);
      return f.vertex([Math.sin(a) * w, y + Math.cos(a) * w * 1.03, z], 'visor', HEAD);
    });
  }));
  const rim = Array.from({ length: n(25, 9) }, (_, i): P => {
    // a rounded frame: across, up, across, down
    const a = (i / n(24, 8)) * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const g = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** (-1 / 4);
    const [turn, v] = [c * g * wide * 2 * Math.PI, mix(low, high, 0.5 + 0.5 * s * g)];
    const [z, w, d, y] = ball(0.166, 1.0)(v);
    return [Math.sin(turn) * w, y + Math.cos(turn) * d, z];
  });
  rod(f, 'trim', rim, () => [0.0085, 0.0075], n(6, 3), HEAD, { up: [0, 1, 0], ends: false });
  loft(f, 'steel', n(22, 8), near ? [[1.452, 0.146, 0.138, 0.002, 0.8], [1.457, 0.156, 0.147, 0.002], [1.482, 0.153, 0.146, 0.003], [1.489, 0.140, 0.136, 0.004, 0.8]] : [[1.455, 0.155, 0.147, 0.002], [1.488, 0.148, 0.142, 0.003]], { skin: () => ({ a: BONE.chest }), square: 2 });
  if (near) f.both((side) => rod(f, 'steel', [[side * 0.158, 0.014, 1.640], [side * 0.176, 0.014, 1.640]], () => [0.030, 0.030], 12, HEAD));
  // ---- what he breathes: a box on his back, hoses to another one on his chest
  const back: Skin = { a: BONE.chest };
  const pack: Row[] = [[0.93, 0.158, 0.078, -0.290, 0.8], [0.945, 0.182, 0.100, -0.290], [1.20, 0.188, 0.108, -0.296], [1.46, 0.176, 0.098, -0.288], [1.49, 0.146, 0.070, -0.280]];
  loft(f, 'suit', n(18, 6), near ? pack : [pack[1], pack[3]], { skin: () => back, square: 6, top: true, foot: true, round: 1.1, from: 0.2 });
  if (near) loft(f, 'trim', 18, [[1.285, 0.187, 0.107, -0.294], [1.289, 0.191, 0.111, -0.294], [1.311, 0.190, 0.110, -0.293], [1.315, 0.185, 0.105, -0.293]], { skin: () => back, square: 6 });
  if (near) loft(f, 'hose', 12, [[1.10, 0.078, 0.034, 0.206, 0.8], [1.112, 0.088, 0.044, 0.206], [1.225, 0.088, 0.044, 0.208], [1.237, 0.078, 0.034, 0.206]], { skin: spine, square: 6, top: true, foot: true, base: -9.004 });
  if (!near) return;
  const chest = over(torso, 2.4);
  for (const [i, x] of [-0.052, -0.018, 0.018, 0.052].entries()) rod(f, i % 3 ? 'steel' : 'trim', [[x, 0.246, 1.195], [x, 0.262, 1.195]], (t) => [0.0115 - 0.002 * t, 0.0115 - 0.002 * t], 8, spine(1.19));
  stud(f, 'visor', [0, 0.250, 1.142], [0, 1, 0], [0, 0, 1], [0.052, 0.016, 0.004], spine(1.14));
  f.both((side) => {
    rod(f, 'hose', line([[side * 0.150, -0.235, 1.010], [side * 0.232, -0.140, 0.985], [side * 0.262, 0.010, 1.000], [side * 0.225, 0.160, 1.055], [side * 0.130, 0.232, 1.120], [side * 0.076, 0.226, 1.150]], 15), () => [0.0165, 0.0165], 7, (p) => spine(p[2]));
    // straps of the pack, from the box up and over the shoulders
    const strap = steps(0, 1, 9).map((t) => {
      const z = mix(1.205, 1.448, Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) * Math.min(1, 1.35 - 0.35 * t));
      const { p, out } = chest(0.5 + side * mix(0.075, 0.275, t * t), lies(torso, Math.min(z, 1.452)));
      return { p: add(p, out, 0.004), out };
    });
    f.net([-1, 1].map((k) => strap.map(({ p, out }, i) => {
      const way = unit(add(strap[Math.min(i + 1, strap.length - 1)].p, strap[Math.max(i - 1, 0)].p, -1));
      return f.vertex(add(p, cross(way, out), k * side * 0.017), 'trim', back, 1, k, i * 0.03);
    })));
  });
}

// ------------------------------------------------------------ a man in black who walks away

function black(f: Figure, near: boolean): void {
  const n = (a: number, b: number) => (near ? a : b);
  const coat: Row[] = [[0.36, 0.226, 0.196, -0.006, 0.7], [0.55, 0.214, 0.180, -0.006, 0.9], [0.74, 0.200, 0.162, -0.007], [0.90, 0.186, 0.144, -0.007], [1.04, 0.163, 0.120, -0.001], [1.15, 0.168, 0.122, 0.004], [1.26, 0.188, 0.130, 0.006], [1.34, 0.203, 0.127, 0.001], [1.395, 0.208, 0.112, -0.005], [1.437, 0.178, 0.090, -0.010], [1.465, 0.112, 0.075, -0.013], [1.482, 0.076, 0.070, -0.013]];
  loft(f, 'coat', n(30, 8), near ? curve(coat, 20) : [coat[0], coat[4], coat[7], coat[9], coat[11]], { skin: below, square: 2.5, round: 1.1, wave: (t, row) => (near ? 0.010 * Math.sin(t * 2 * Math.PI * 5 + 1.6) * soft(0.5, 0, row) - 0.02 * hill(Math.min(t, 1 - t), 0, 0.012) * soft(0.42, 0.2, row) : 0) });
  const arm = sleeve(0.013, 0.006, 0.872);
  pair(f, 'coat', n(12, 5), near ? curve(arm, 13) : [arm[0], arm[2], arm[4], arm[7]], armSkin, { round: 0.34, foot: true, wave: (t, row) => (near ? 0.0035 * Math.sin(t * 19 + row * 23) * hill(row, 0.45, 0.25) : 0) });
  hands(f, near);
  // the collar is up: high at the neck, open before the chin; lapels
  const collar = (k: number, off: number) => Array.from({ length: n(17, 7) }, (_, i) => {
    const a = mix(-2.65, 2.65, i / n(16, 6));
    const high = mix(1.468, 1.572 - 0.050 * soft(1.2, 2.6, Math.abs(a)), k);
    const r = mix(0.078, 0.094, k) + off;
    return f.vertex([-Math.sin(a) * r * 1.02, -Math.cos(a) * r * 1.02 - 0.012, high], 'coat', { a: BONE.chest, b: BONE.head, w: 0.35 * k }, off ? 0.95 : 0.5, a * 0.09, high);
  });
  f.net([0, 0.5, 1].map((k) => collar(k, 0.004)).concat([collar(1, 0)]));
  f.net([collar(1, 0), collar(0, 0)]);
  if (near) f.both((side) => {
    const cloth = over(coat, 2.5);
    const flap = (t: number, z: number, off: number) => {
      const { p, out } = cloth(0.5 + side * t, lies(coat, z));
      return f.vertex(add(p, out, off), 'coat', below(z), 0.95, 0.5 + t, z);
    };
    // so far from the middle the inner edge, the outer one, and where they are
    f.net([[0.003, 0.006, 1.155, 1.155], [0.012, 0.034, 1.21, 1.215], [0.024, 0.064, 1.29, 1.30], [0.036, 0.092, 1.355, 1.372], [0.052, 0.080, 1.42, 1.392], [0.075, 0.100, 1.455, 1.425]].map(([a, b, za, zb]) => [flap(a, za, 0.003), flap(mix(a, b, 0.5), mix(za, zb, 0.5), 0.011), flap(b, zb, 0.007), flap(b, zb, -0.002)]));
    // the flap of a pocket, the hand is under it
    f.net([[0.905, 0.012], [0.958, 0.011], [0.966, -0.002]].map(([z, off]) => [0.105, 0.150, 0.195].map((t) => flap(t, z + 0.10 * (t - 0.15), off))));
  });
  pair(f, 'low', n(10, 5), (near ? curve(LEG, 8) : [LEG[0], LEG[3], LEG[5]]).filter((r) => r[0] < 0.8), leg);
  shoes(f, 'shoe', near, 0.10);
  face(f, {}, { back: true, far: !near });
  if (near) ears(f);
  // dark hair, longer at the neck
  const line_ = (a: number) => (a < 0.75 ? 1.650 : a < 1.30 ? mix(1.650, 1.582, (a - 0.75) / 0.55) : a < 1.75 ? 1.582 : mix(1.582, 1.468, soft(1.75, 2.4, a)));
  const wide = n(26, 8);
  const tall = n(9, 4);
  f.net(Array.from({ length: tall + 1 }, (_, j) => Array.from({ length: wide + 1 }, (_, i) => {
    const a = -Math.PI + (i / wide) * 2 * Math.PI;
    const low = line_(Math.abs(a));
    // rows lie close together where the crown is round
    const z = j / tall < 0.45 ? mix(low, 1.662, j / tall / 0.45) : mix(1.662, 1.7205, Math.sin(((j / tall - 0.45) / 0.55) * Math.PI / 2));
    const out = z > 1.62 ? clamp(skull(z)[1] / 0.0765) : 1;
    const thick = j === 0 ? 0.004 : 0.012 + 0.010 * soft(1.60, 1.70, z) + (near ? 0.0025 * out * Math.sin(a * 17 + z * 60) : 0);
    const p = onHead(z, a, thick * out);
    return f.vertex([p[0], p[1], p[2] + 1.3 * thick * Math.sqrt(1 - out * out)], 'hair', HEAD, j === 0 ? 0.6 : 0.95, a * 0.085, z - low);
  })));
}

// ------------------------------------------------------------ who they are

export interface Manner {
  /** how the walk differs: metres into the knees, stoop, how far down the head is held, arms off the body (radians) */
  knees: number;
  stoop: number;
  nod: number;
  arms: number;
  /** shoulders wider by so many metres */
  wide: number;
  old: number;
  /** right and left while they stand, right and left while they walk: see ARMS in folk.ts */
  does: readonly [stands: number, stands_: number, walks: number, walks_: number];
  tall: number;
  /** metres a second */
  pace: number;
  /** what their shadow looks like: 0 trousers, 1 a coat, -1 trousers and at night light around them, -2 broad and it waves, -3 broad with a pack on the back */
  cloth: number;
  build: (f: Figure, near: boolean) => void;
}
const plain: Omit<Manner, 'build'> = { knees: 0, stoop: 0, nod: 0, arms: 0, wide: 0, old: 0, does: [0, 0, 0, 0], tall: 1, pace: 1.2, cloth: 0 };
export const MANNERS: Record<Guest, Manner> = {
  golden: { ...plain, arms: 0.13, cloth: -1, pace: 1.05, tall: 1.02, build: golden },
  yeti: { ...plain, knees: 0.055, stoop: 0.20, nod: 0.04, arms: 0.10, wide: BROAD, old: 0.25, does: [7, 0, 0, 0], pace: 1.15, cloth: -2, build: yeti },
  cosmonaut: { ...plain, arms: 0.24, wide: SUITED, old: 0.45, tall: 1.03, pace: 0.7, cloth: -3, build: cosmonaut },
  aldar: { ...plain, arms: 0.10, does: [0, 8, 9, 8], pace: 1.1, cloth: 1, build: aldar },
  black: { ...plain, does: [3, 3, 3, 3], arms: -0.085, nod: 0.10, tall: 1.03, pace: 1.0, cloth: 1, build: black },
  apa: { ...plain, stoop: 0.05, arms: 0.045, wide: SMALL, old: 1, does: [8, 8, 8, 8], tall: 0.92, pace: 0.72, cloth: 1, build: apa },
};
export const guestBody = (who: Guest, near: boolean): FigureData => make((f) => MANNERS[who].build(f, near));
