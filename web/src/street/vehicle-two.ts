/** Two wheels and somebody on them: a kick scooter, a courier with a square bag on an electric bicycle. */
import { type FigureData, RIDERS, SLOT } from './folk-body.ts';
import { type P, type Pose, posed } from './folk-pose.ts';
import type { Solid } from './mold.ts';
import { rod } from './vehicle-big.ts';
import { type Art, brick, DARK, mark, type Outline, PAINT } from './vehicle-body.ts';
import { type Corner, Shell, type Skin } from './vehicle-shell.ts';

const plain = (r: number, g: number, b: number): Skin => ({ stuff: 'body', tone: [r, g, b], own: 0 });
const [STEEL, BLACK, YELLOW] = [plain(0.045, 0.047, 0.051), plain(0.016, 0.016, 0.017), plain(0.44, 0.27, 0.012)];
const [LAMP, STOP] = [plain(0.9, 0.88, 0.8), plain(0.8, 0.02, 0.02)];

/** What somebody wears by SLOT; the number is the sort of cloth in alive.ts, 20 metres of r.x each. */
type Wear = Partial<Record<keyof typeof SLOT, readonly [Skin['stuff'], P, sort: number, own?: number]>>;
const NAMES = Object.keys(SLOT) as (keyof typeof SLOT)[];
const FACE: P = [0.43, 0.285, 0.205];
const SAME: Wear = { skin: ['skin', FACE, 0], face: ['skin', FACE, 1], hair: ['hair', [0.012, 0.0095, 0.008], 0], dark: ['rubber', [0.014, 0.014, 0.015], 0] };

function sits(s: Shell, f: FigureData, pose: Pose, wear: Wear): void {
  const at = posed(f, pose);
  const all: Wear = { ...SAME, ...wear };
  const skins = NAMES.map((name): Skin => ({ stuff: all[name]?.[0] ?? 'cloth', tone: all[name]?.[1] ?? [0.02, 0.02, 0.022], own: all[name]?.[3] ?? 0 }));
  const corner = (i: number): Corner => [at[3 * i], at[3 * i + 1], at[3 * i + 2], f.run[2 * i] + 20 * (all[NAMES[f.face[4 * i + 3]]]?.[2] ?? 1), f.run[2 * i + 1]];
  for (let t = 0; t < f.index.length; t += 3) s.face(skins[f.face[4 * f.index[t] + 3]], corner(f.index[t]), corner(f.index[t + 1]), corner(f.index[t + 2]));
}

/** The same from afar: a few boxes along the bones. */
function hint(s: Shell, model: number, { hips, hand, ankle }: Pose, neck: P, top: Skin, low: Skin, hat: Skin): void {
  const slab = (skin: Skin, a: P, b: P, w: number, d: number, w2 = w): void => {
    const ring = ([x, y, z]: P, k: number): Corner[] => [[k, -d], [k, d], [-k, d], [-k, -d], [k, -d]].map(([dx, dy]) => [x + dx, y + dy, z, ...mark(model, 'plain', 0, z)]);
    s.sheet(skin, [ring(a, w), ring(b, w2)]);
  };
  slab(top, hips, neck, 0.17, 0.11, 0.18);
  slab(hat, [neck[0], neck[1] + 0.02, neck[2] - 0.02], [neck[0], neck[1] + 0.03, neck[2] + 0.25], 0.06, 0.08, 0.085);
  for (const [i, side] of [1, -1].entries()) {
    slab(top, hand[i], [side * 0.2, neck[1] - 0.02, neck[2] - 0.05], 0.04, 0.045);
    slab(low, ankle[i], [side * 0.09, hips[1], hips[2]], 0.05, 0.06, 0.08);
  }
}

/** A thin wheel: the tread, and on both sides a square out of which the shader cuts rim and spokes. */
function spoked(s: Shell, model: number, y: number, r: number, wide: number, n: number): void {
  const at = (x: number, u: number, v: number): Corner => [x, y + u, r + v, ...mark(model, 'wheel', u, v)];
  const k = r * 1.02;
  for (const side of [1, -1]) s.face(DARK, at(side * wide * 0.5, -k * side, -k), at(side * wide * 0.5, k * side, -k), at(side * wide * 0.5, k * side, k), at(side * wide * 0.5, -k * side, k));
  const rim = (i: number, x: number): Corner => {
    const a = (i / n) * 2 * Math.PI;
    return [x, y + Math.sin(a) * r, r + Math.cos(a) * r, ...mark(model, 'black', 0, 0.4)];
  };
  for (let i = 0; i < n; i++) s.face(DARK, rim(i, -wide / 2), rim(i, wide / 2), rim(i + 1, wide / 2), rim(i + 1, -wide / 2));
}

const NOTHING: Art = { grille: [0, 0, 0, 0, 0], mouth: [0, 0, 0], lamp: [0, 0, 0, 0, 0, 0, 0], stop: [0, 0, 0, 0, 0, 0, 0], lid: [0, 0], doors: [0, 0, 0, 0], flank: [0, 0], stripe: 0, rim: 5, chrome: 0 };
/** Below this angle an edge of a body is not an edge; boxes stay boxes. */
const CREASE = 0.2;

export const SCOOTER: Outline = { long: 1.25, wide: 0.5, axles: [0.46, -0.5], wheel: 0.11, belt: 1, tall: 1.88, foot: 99, end: -99 };
export const SCOOTER_ART: Art = { ...NOTHING, rim: 0 };
const STANDS: Pose = { hips: [0, -0.13, 1.045], lean: [0.04, 0.1, 0.05], hand: [[0.225, 0.315, 1.165], [-0.225, 0.315, 1.165]], ankle: [[0.055, -0.33, 0.25], [-0.045, -0.02, 0.25]], toes: [0, 0], elbow: [0.45, -0.5, -0.7], knee: [0.12, 1, 0.1] };
export function scooterOf(model: number, fine: boolean): Solid {
  const s = new Shell();
  for (const y of SCOOTER.axles) spoked(s, model, y, SCOOTER.wheel, 0.055, fine ? 12 : 5);
  brick(s, BLACK, model, 'plain', 0, [-0.085, -0.46, 0.115], [0.085, 0.3, 0.168], 0.05);
  rod(s, YELLOW, model, 'plain', [0, 0.45, 0.13], [0, 0.35, 1.13], 0.024, 0.019, fine ? 6 : 3);
  if (fine) {
    rod(s, BLACK, model, 'plain', [0, 0.27, 0.145], [0, 0.445, 0.25], 0.034, 0.026, 6);
    rod(s, BLACK, model, 'black', [-0.27, 0.33, 1.135], [0.27, 0.33, 1.135], 0.0145, 0.0145, 6);
    // a cable to the brake, a mudguard over the rear wheel, a small screen
    rod(s, BLACK, model, 'black', [0.1, 0.345, 1.125], [0.015, 0.435, 0.92], 0.004, 0.004, 3);
    brick(s, YELLOW, model, 'plain', 0, [-0.03, -0.64, 0.205], [0.03, -0.42, 0.235], 0.25);
    brick(s, BLACK, model, 'plain', 0, [-0.03, 0.31, 1.145], [0.03, 0.37, 1.165]);
    brick(s, LAMP, model, 'light', 0, [-0.026, 0.375, 0.96], [0.026, 0.405, 1.0]);
    brick(s, STOP, model, 'light', 0, [-0.028, -0.652, 0.205], [0.028, -0.635, 0.232]);
    sits(s, RIDERS.scooter(), STANDS, { top: ['cloth', [1, 1, 1], 1, 1], denim: ['cloth', [0.034, 0.045, 0.074], 2], shoe: ['cloth', [0.5, 0.5, 0.48], 3], extra: ['cloth', [0.018, 0.019, 0.022], 1] });
  } else {
    hint(s, model, STANDS, [0, -0.08, 1.56], PAINT, plain(0.03, 0.043, 0.08), plain(0.05, 0.035, 0.028));
  }
  return s.done(CREASE);
}

export const COURIER: Outline = { long: 1.74, wide: 0.6, axles: [0.54, -0.52], wheel: 0.33, belt: 1, tall: 1.75, foot: 99, end: -99 };
export const COURIER_ART: Art = NOTHING;
const RIDES: Pose = { hips: [0, -0.25, 0.965], lean: [0.22, 0.46, 0.1], hand: [[0.27, 0.3, 1.055], [-0.27, 0.3, 1.055]], ankle: [[0.1, -0.13, 0.225], [-0.1, -0.2, 0.545]], toes: [0.1, 0.12], elbow: [0.6, -0.35, -0.6], knee: [0.18, 1, 0.1] };
export function courierOf(model: number, fine: boolean): Solid {
  const s = new Shell();
  for (const y of COURIER.axles) spoked(s, model, y, COURIER.wheel, 0.05, fine ? 18 : 5);
  const [crank, seat, neck, grip]: P[] = [[0, -0.06, 0.29], [0, -0.2, 0.84], [0, 0.37, 0.84], [0, 0.36, 1.0]];
  const bar = (a: P, b: P, r: number, skin = STEEL) => rod(s, skin, model, 'plain', a, b, r, r, fine ? 5 : 3);
  bar(crank, seat, 0.017);
  bar(crank, [0, 0.39, 0.72], 0.028);
  if (fine) {
    bar([0, -0.18, 0.76], neck, 0.018);
    bar([0, 0.4, 0.7], grip, 0.02);
    // the battery on the lower tube, what makes him so fast
    const [a, b]: P[] = [[0, 0.055, 0.45], [0, 0.29, 0.67]];
    rod(s, BLACK, model, 'plain', a, b, 0.05, 0.05, 4);
    for (const x of [0.045, -0.045]) {
      bar([x, 0.4, 0.7], [x, 0.54, 0.33], 0.013);
      bar([x, -0.52, 0.33], [x * 0.4, -0.06, 0.29], 0.01);
      bar([x, -0.52, 0.33], [x * 0.4, -0.18, 0.76], 0.009);
    }
    rod(s, BLACK, model, 'black', [-0.31, 0.32, 1.025], [0.31, 0.32, 1.025], 0.0145, 0.0145, 6);
    const pad = (y: number, z: number, w: number): Corner[] => [[-w, 0], [-w * 0.7, 0.022], [w * 0.7, 0.022], [w, 0]].map(([x, up]) => [-x, y, z + up, ...mark(model, 'black', x, z)]);
    s.sheet(BLACK, [pad(-0.09, 0.862, 0.016), pad(-0.19, 0.862, 0.035), pad(-0.31, 0.866, 0.075), pad(-0.36, 0.87, 0.06)]);
    // cranks and pedals, a phone on the bar that says where to go
    bar([0.05, -0.06, 0.29], [0.075, -0.02, 0.135], 0.01);
    bar([-0.05, -0.06, 0.29], [-0.075, -0.1, 0.445], 0.01);
    brick(s, BLACK, model, 'plain', 0, [0.06, -0.06, 0.122], [0.15, 0.02, 0.14]);
    brick(s, BLACK, model, 'plain', 0, [-0.15, -0.14, 0.436], [-0.06, -0.06, 0.454]);
    brick(s, BLACK, model, 'plain', 0, [-0.045, 0.3, 1.045], [0.035, 0.44, 1.057]);
    brick(s, LAMP, model, 'light', 0, [-0.03, 0.42, 0.9], [0.03, 0.46, 0.95]);
    brick(s, STOP, model, 'light', 0, [-0.022, -0.262, 0.735], [0.022, -0.222, 0.775]);
    sits(s, RIDERS.courier(), RIDES, { top: ['cloth', [0.02, 0.021, 0.024], 1], low: ['cloth', [0.018, 0.019, 0.022], 1], shoe: ['cloth', [0.42, 0.42, 0.4], 3], extra: ['cloth', [1, 1, 1], 4, 1], light: ['cloth', [1, 1, 1], 5, 1] });
  } else {
    const back: P = [0, 0.0, 1.46];
    hint(s, model, RIDES, back, plain(0.02, 0.021, 0.024), plain(0.018, 0.019, 0.022), PAINT);
    brick(s, PAINT, model, 'plain', 0, [-0.21, -0.63, 1.06], [0.21, -0.23, 1.5]);
  }
  return s.done(CREASE);
}
