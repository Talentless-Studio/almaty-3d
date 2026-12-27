/** Cars, buses and everything else on wheels, as models for things.ts. Front towards +y, wheels on z = 0. */
import type { Solid } from './mold.ts';
import type { Kind } from './things.ts';
import { BUS, BUS_ART, busOf, LORRY, LORRY_ART, lorryOf } from './vehicle-big.ts';
import { type Art, ART_ROWS, artOf, type Body, carOf, type Outline, outlineOf } from './vehicle-body.ts';
import { COURIER, COURIER_ART, courierOf, SCOOTER, SCOOTER_ART, scooterOf } from './vehicle-two.ts';

/** What one sees most in this town: a big Japanese sedan. */
const SEDAN: Body = {
  long: 4.88, wide: 1.84, axles: [1.47, -1.355], wheel: [0.335, 0.215],
  lines: [
    [[0.19, 0.2, 0.175, 0.2, 0.24], [0.09, 0.01, 0.07, 0.01, 0.12]],
    [[0.34, 0.42, 0.33, 0.42, 0.4], [0.015, 0, 0.025, 0, 0.03]],
    [[0.53, 0.72, 0.62, 0.74, 0.62], [0, 0, 0, 0, 0]],
    [[0.69, 0.865, 0.885, 0.945, 0.9], [0.03, 0.008, 0.008, 0.005, 0.045]],
    [[0.795, 0.935, 0.985, 1.045, 1.075], [0.13, 0.055, 0.05, 0.075, 0.11]],
  ],
  nose: [0.52, 3.3], tail: [0.55, 3.4],
  foot: [1.06, 1.0, 0.7], head: [0.28, 1.405, 0.565, 0.16, 1.37], back: [-1.02, 1.385, 0.555, -0.98, 1.345], end: [-1.8, 1.1, -1.62], roof: [-0.25, 1.445],
  shelf: [0.05, 0.1], pillars: [-0.28, -0.3, 0.05, -1.02, -0.84],
  art: {
    grille: [0.56, 0.66, 0.27, 0.6, 1], mouth: [0, 0, 0], lamp: [0.48, 1.14, 0.675, 0.785, 0.08, 0.5, 0], stop: [0.42, 1.0, 0.78, 0.93, 0.02, 0.7, 0], lid: [0.5, 0.62],
    doors: [0.62, -0.28, -1.12, 0.82], flank: [0.24, 0], stripe: 0, rim: 1, chrome: 1,
  },
};

/** The big one on a frame, for the mountains and for the traffic jam. */
const JEEP: Body = {
  long: 4.95, wide: 1.97, axles: [1.575, -1.275], wheel: [0.395, 0.28],
  lines: [
    [[0.36, 0.34, 0.33, 0.34, 0.42], [0.1, -0.012, 0.07, -0.012, 0.1]],
    [[0.5, 0.55, 0.47, 0.55, 0.56], [0.015, -0.012, 0.025, -0.012, 0.01]],
    [[0.72, 0.93, 0.84, 0.93, 0.8], [0, 0, 0, 0, 0]],
    [[0.97, 1.13, 1.15, 1.17, 1.1], [0.015, 0.008, 0.008, 0.008, 0.03]],
    [[1.115, 1.205, 1.235, 1.26, 1.25], [0.08, 0.05, 0.045, 0.05, 0.07]],
  ],
  nose: [0.36, 3.5], tail: [0.3, 3.8],
  foot: [1.2, 1.26, 0.93], head: [0.63, 1.84, 0.67, 0.53, 1.8], back: [-2.14, 1.845, 0.67, -2.09, 1.8], end: [-2.37, 1.27, -2.29], roof: [-0.5, 1.9],
  shelf: [0.05, 0.06], pillars: [0.02, -0.02, 0.05, -2.03, -1.93], extra: 'rails',
  art: {
    grille: [0.48, 0.5, 0.77, 1.07, 3], mouth: [0.55, 0.45, 0.6], lamp: [0.54, 0.99, 0.86, 1.05, 0.03, 0.9, 0], stop: [0.64, 0.97, 0.86, 1.2, 0, 1, 2], lid: [0.62, 0.74],
    doors: [0.86, 0.02, -0.93, 1.02], flank: [0.47, 0], stripe: 0, rim: 3, chrome: 1,
  },
};

const CROSSOVER: Body = {
  long: 4.6, wide: 1.86, axles: [1.38, -1.31], wheel: [0.355, 0.23],
  lines: [
    [[0.27, 0.25, 0.235, 0.25, 0.32], [0.1, -0.005, 0.07, -0.005, 0.12]],
    [[0.42, 0.47, 0.38, 0.47, 0.46], [0.01, -0.005, 0.03, -0.005, 0.02]],
    [[0.62, 0.8, 0.72, 0.82, 0.72], [0, 0, 0, 0, 0]],
    [[0.84, 0.985, 1.02, 1.07, 1.02], [0.025, 0.008, 0.008, 0.008, 0.04]],
    [[0.965, 1.06, 1.1, 1.165, 1.16], [0.11, 0.055, 0.05, 0.06, 0.1]],
  ],
  nose: [0.46, 3.2], tail: [0.42, 3.2],
  foot: [0.98, 1.12, 0.7], head: [0.26, 1.61, 0.6, 0.14, 1.575], back: [-1.8, 1.575, 0.575, -1.76, 1.535], end: [-2.14, 1.2, -2.02], roof: [-0.35, 1.68],
  shelf: [0.05, 0.08], pillars: [-0.22, -0.26, 0.05, -1.72, -1.5], extra: 'rails',
  art: {
    grille: [0.42, 0.32, 0.52, 0.83, 2], mouth: [0.6, 0.34, 0.45], lamp: [0.46, 1.08, 0.8, 0.93, 0.07, 0.55, 0], stop: [0.46, 1.0, 0.92, 1.06, 0.04, 0.6, 0], lid: [0.62, 0.66],
    doors: [0.62, -0.22, -1.1, 0.93], flank: [0.36, 0.055], stripe: 0, rim: 1, chrome: 0.7,
  },
};

const COMPACT: Body = {
  long: 4.42, wide: 1.72, axles: [1.37, -1.23], wheel: [0.305, 0.19],
  lines: [
    [[0.185, 0.2, 0.175, 0.2, 0.24], [0.08, 0.01, 0.06, 0.01, 0.11]],
    [[0.33, 0.4, 0.33, 0.4, 0.38], [0.015, 0, 0.025, 0, 0.03]],
    [[0.53, 0.68, 0.62, 0.71, 0.64], [0, 0, 0, 0, 0]],
    [[0.7, 0.86, 0.895, 0.96, 0.93], [0.03, 0.008, 0.008, 0.005, 0.045]],
    [[0.815, 0.935, 0.985, 1.05, 1.075], [0.12, 0.055, 0.05, 0.075, 0.1]],
  ],
  nose: [0.46, 3.1], tail: [0.46, 3.2],
  foot: [1.0, 1.0, 0.66], head: [0.2, 1.42, 0.55, 0.09, 1.39], back: [-1.0, 1.405, 0.54, -0.95, 1.365], end: [-1.66, 1.1, -1.5], roof: [-0.3, 1.47],
  shelf: [0.045, 0.085], pillars: [-0.27, -0.29, 0.045, -0.98, -0.8],
  art: {
    grille: [0.36, 0.46, 0.27, 0.56, 2], mouth: [0, 0, 0], lamp: [0.44, 1.02, 0.67, 0.8, 0.1, 0.6, 0], stop: [0.46, 0.95, 0.76, 0.94, 0.04, 0.8, 0], lid: [0.5, 0.6],
    doors: [0.58, -0.27, -1.03, 0.84], flank: [0.23, 0], stripe: 0, rim: 2, chrome: 0.2,
  },
};

const HATCH: Body = {
  long: 4.02, wide: 1.71, axles: [1.24, -1.29], wheel: [0.3, 0.185],
  lines: [
    [[0.19, 0.2, 0.18, 0.2, 0.26], [0.08, 0.01, 0.06, 0.01, 0.09]],
    [[0.34, 0.4, 0.34, 0.4, 0.4], [0.01, 0, 0.025, 0, 0.02]],
    [[0.54, 0.68, 0.63, 0.7, 0.62], [0, 0, 0, 0, 0]],
    [[0.72, 0.87, 0.9, 0.96, 0.94], [0.03, 0.008, 0.008, 0.008, 0.03]],
    [[0.84, 0.945, 0.99, 1.06, 1.07], [0.11, 0.055, 0.05, 0.06, 0.08]],
  ],
  nose: [0.44, 2.9], tail: [0.36, 3.1],
  foot: [0.92, 1.0, 0.6], head: [0.18, 1.435, 0.55, 0.07, 1.405], back: [-1.6, 1.42, 0.53, -1.55, 1.38], end: [-1.89, 1.1, -1.78], roof: [-0.35, 1.49],
  shelf: [0.045, 0.06], pillars: [-0.28, -0.31, 0.045, -1.44, -1.26],
  art: {
    grille: [0.32, 0.42, 0.29, 0.5, 2], mouth: [0, 0, 0], lamp: [0.42, 0.98, 0.7, 0.84, 0.12, 0.6, 0], stop: [0.55, 0.88, 0.78, 1.03, 0, 1, 2], lid: [0.55, 0.56],
    doors: [0.52, -0.28, -1.0, 0.86], flank: [0.24, 0], stripe: 0, rim: 0, chrome: 0,
  },
};

/** Came from Germany in the nineties and never left. */
const VETERAN: Body = {
  long: 4.7, wide: 1.77, axles: [1.43, -1.26], wheel: [0.31, 0.19],
  lines: [
    [[0.21, 0.21, 0.19, 0.21, 0.25], [0.06, 0.01, 0.05, 0.01, 0.07]],
    [[0.36, 0.41, 0.35, 0.41, 0.4], [0, 0, 0.02, 0, 0]],
    [[0.53, 0.7, 0.58, 0.7, 0.58], [0, 0, 0, 0, 0]],
    [[0.61, 0.84, 0.845, 0.9, 0.9], [0.03, 0.008, 0.008, 0.008, 0.03]],
    [[0.765, 0.885, 0.92, 0.965, 0.985], [0.07, 0.05, 0.05, 0.06, 0.07]],
  ],
  nose: [0.32, 4], tail: [0.32, 4],
  foot: [0.98, 0.935, 0.74], head: [0.28, 1.365, 0.56, 0.2, 1.34], back: [-0.97, 1.36, 0.555, -0.95, 1.33], end: [-1.62, 1.0, -1.52], roof: [-0.25, 1.42],
  shelf: [0.045, 0.07], pillars: [-0.27, -0.29, 0.045, -1.04, -0.92],
  art: {
    grille: [0.4, 0.4, 0.6, 0.735, 1], mouth: [0.55, 0.26, 0.34], lamp: [0.43, 0.88, 0.605, 0.735, 0, 1, 2], stop: [0.42, 0.88, 0.66, 0.83, 0, 1, 1], lid: [0.48, 0.63],
    doors: [0.66, -0.27, -1.08, 0.79], flank: [0.25, 0], stripe: 4, rim: 2, chrome: 0.5, bar: [0.4, 0.5],
  },
};

const BOXY: Body = {
  long: 4.13, wide: 1.62, axles: [1.395, -1.03], wheel: [0.285, 0.165],
  lines: [
    [[0.27, 0.25, 0.22, 0.25, 0.3], [0.04, 0, 0.04, 0, 0.04]],
    [[0.37, 0.42, 0.36, 0.42, 0.41], [0, 0, 0.015, 0, 0]],
    [[0.53, 0.68, 0.6, 0.68, 0.57], [0, 0, 0, 0, 0]],
    [[0.65, 0.86, 0.87, 0.89, 0.88], [0.015, 0.006, 0.006, 0.006, 0.02]],
    [[0.865, 0.925, 0.945, 0.965, 0.955], [0.05, 0.04, 0.04, 0.045, 0.05]],
  ],
  nose: [0.12, 5], tail: [0.12, 5],
  foot: [0.82, 0.96, 0.72], head: [0.3, 1.385, 0.53, 0.25, 1.365], back: [-0.92, 1.385, 0.53, -0.9, 1.36], end: [-1.38, 0.985, -1.33], roof: [-0.3, 1.44],
  shelf: [0.04, 0.055], pillars: [-0.21, -0.22, 0.035, -0.95, -0.84],
  art: {
    grille: [0.31, 0.31, 0.62, 0.8, 4], mouth: [0, 0, 0], lamp: [0.34, 0.7, 0.62, 0.8, 0, 1, 2], stop: [0.46, 0.75, 0.66, 0.83, 0, 1, 1], lid: [0.42, 0.62],
    doors: [0.64, -0.21, -0.86, 0.8], flank: [0.26, 0], stripe: 0, rim: 0, chrome: 1, bar: [0.41, 0.52],
  },
};

/** Electric, without a grille, with a lamp on its roof. */
const TAXI: Body = {
  long: 4.12, wide: 1.77, axles: [1.29, -1.41], wheel: [0.32, 0.2],
  lines: [
    [[0.2, 0.2, 0.18, 0.2, 0.26], [0.08, 0.01, 0.06, 0.01, 0.1]],
    [[0.36, 0.43, 0.34, 0.43, 0.42], [0.01, 0, 0.025, 0, 0.02]],
    [[0.57, 0.74, 0.66, 0.75, 0.68], [0, 0, 0, 0, 0]],
    [[0.78, 0.91, 0.935, 0.985, 0.96], [0.03, 0.01, 0.01, 0.01, 0.04]],
    [[0.91, 0.995, 1.035, 1.09, 1.09], [0.12, 0.06, 0.05, 0.065, 0.09]],
  ],
  nose: [0.46, 2.8], tail: [0.36, 3],
  foot: [1.06, 1.05, 0.74], head: [0.24, 1.505, 0.58, 0.12, 1.475], back: [-1.66, 1.5, 0.55, -1.62, 1.46], end: [-1.94, 1.14, -1.82], roof: [-0.4, 1.57],
  shelf: [0.05, 0.07], pillars: [-0.26, -0.29, 0.045, -1.5, -1.32], extra: 'taxi',
  art: {
    grille: [0, 0, 0.3, 0.3, 0], mouth: [0.54, 0.25, 0.36], lamp: [0.4, 1.0, 0.75, 0.85, 0.07, 0.5, 0], stop: [0, 0.94, 0.94, 0.995, 0, 1, 3], lid: [0.58, 0.55],
    doors: [0.62, -0.26, -1.1, 0.87], flank: [0.24, 0], stripe: 1, rim: 0, chrome: 0,
  },
};

const VAN: Body = {
  long: 5.9, wide: 2.04, axles: [1.95, -1.62], wheel: [0.345, 0.21],
  lines: [
    [[0.3, 0.28, 0.28, 0.28, 0.36], [0.08, 0, 0.05, 0, 0.05]],
    [[0.46, 0.48, 0.42, 0.48, 0.48], [0.01, 0, 0.015, 0, 0]],
    [[0.72, 0.8, 0.76, 0.8, 0.76], [0, 0, 0, 0, 0]],
    [[0.98, 1.12, 1.16, 1.18, 1.18], [0.03, 0.01, 0.005, 0, 0.005]],
    [[1.13, 1.25, 1.3, 1.32, 1.32], [0.1, 0.04, 0.015, 0.01, 0.01]],
  ],
  nose: [0.5, 2.9], tail: [0.1, 5],
  foot: [2.25, 1.36, 1.78], head: [1.34, 2.3, 0.8, 1.14, 2.2], back: [-2.87, 2.48, 0.86, -2.86, 2.4], end: [-2.91, 1.33, -2.9], roof: [-0.4, 2.55],
  shelf: [0.012, 0.004], pillars: [0.86, 0.8, 0.05, -2.86, -2.84], van: true,
  art: {
    grille: [0.42, 0.5, 0.74, 0.98, 1], mouth: [0.55, 0.36, 0.48], lamp: [0.56, 0.98, 0.86, 1.02, 0.25, 0.7, 2], stop: [0.86, 0.98, 0.78, 1.2, 0, 1, 2], lid: [0.82, 0.6],
    doors: [1.72, 0.86, -0.42, 1.08], flank: [0.36, 0.03], stripe: 0, rim: 0, chrome: 0,
  },
};

/** One of everything that drives. */
interface Model {
  name: string;
  /** of a hundred on the road, of a hundred that are parked */
  share: number;
  parked: number;
  paint: Paint;
  outline: Outline;
  art: Art;
  build: (model: number, fine: boolean) => Solid;
  shade: Vehicle['shade'];
  lamps: number;
}
const car = (name: string, body: Body, share: number, parked: number, paint: Paint): Model => ({
  name, share, parked, paint, outline: outlineOf(body), art: body.art,
  build: (model, fine) => carOf(body, model, fine),
  shade: [body.lines[4][0][2], (body.back[3] + body.end[2]) / 2, (body.head[3] + body.foot[2]) / 2, (body.head[2] + body.wide / 2) / 2],
  lamps: ((body.art.lamp[0] + body.art.lamp[1]) / 2) * (body.art.lamp[6] > 1 ? -1 : 1),
});
const MODELS: Model[] = [
  car('sedan', SEDAN, 20, 21, 'usual'),
  car('jeep', JEEP, 10, 10, 'usual'),
  car('crossover', CROSSOVER, 17, 19, 'usual'),
  car('compact', COMPACT, 16, 18, 'usual'),
  car('hatch', HATCH, 8, 11, 'usual'),
  car('veteran', VETERAN, 5, 8, 'old'),
  car('boxy', BOXY, 2, 5, 'old'),
  car('taxi', TAXI, 7, 2, 'taxi'),
  car('van', VAN, 4, 4, 'van'),
  car('minibus', { ...VAN, van: false, pillars: [0.86, 0.8, 0.05, -2.7, -2.66] }, 2, 2, 'van'),
  car('ambulance', { ...VAN, extra: 'ambulance', art: { ...VAN.art, stripe: 3 } }, 0.6, 0, 'white'),
  car('police', { ...COMPACT, extra: 'police', art: { ...COMPACT.art, stripe: 2 } }, 0.8, 0, 'white'),
  { name: 'bus', share: 3, parked: 0, paint: 'bus', outline: BUS, art: BUS_ART, build: (model, fine) => busOf(model, fine, false), shade: [3, -5.9, 5.7, 1.2], lamps: 0.92 },
  { name: 'trolleybus', share: 1, parked: 0, paint: 'bus', outline: BUS, art: BUS_ART, build: (model, fine) => busOf(model, fine, true), shade: [3, -5.9, 5.7, 1.2], lamps: 0.92 },
  { name: 'lorry', share: 1.4, parked: 0, paint: 'lorry', outline: LORRY, art: LORRY_ART, build: lorryOf, shade: [2.4, 1.8, 3.6, 1.1], lamps: 0.86 },
  { name: 'scooter', share: 0.8, parked: 0, paint: 'coat', outline: SCOOTER, art: SCOOTER_ART, build: scooterOf, shade: [0.2, -0.16, -0.08, 0.17], lamps: 0 },
  { name: 'courier', share: 1.4, parked: 0, paint: 'bag', outline: COURIER, art: COURIER_ART, build: courierOf, shade: [0.66, -0.25, -0.02, 0.17], lamps: 0 },
];

type Paint = 'usual' | 'old' | 'taxi' | 'van' | 'white' | 'bus' | 'lorry' | 'coat' | 'bag';
type Colour = readonly [number, number, number];
const WHITE: Colour = [0.72, 0.72, 0.71];
/** up to which tone a colour goes */
const PAINTS: Record<Paint, [number, Colour][]> = {
  usual: [[0.35, WHITE], [0.52, [0.011, 0.011, 0.012]], [0.66, [0.4, 0.41, 0.42]], [0.74, [0.17, 0.175, 0.185]], [0.81, [0.06, 0.063, 0.068]], [0.87, [0.018, 0.04, 0.13]], [0.91, [0.2, 0.014, 0.016]], [0.945, [0.3, 0.255, 0.19]], [0.97, [0.075, 0.045, 0.03]], [1, [0.02, 0.055, 0.045]]],
  old: [[0.28, [0.62, 0.61, 0.57]], [0.4, [0.42, 0.36, 0.25]], [0.54, [0.02, 0.045, 0.14]], [0.68, [0.014, 0.05, 0.03]], [0.82, [0.16, 0.012, 0.016]], [0.92, [0.3, 0.31, 0.32]], [1, [0.012, 0.012, 0.014]]],
  taxi: [[0.62, [0.78, 0.43, 0.015]], [1, WHITE]],
  van: [[0.78, WHITE], [0.93, [0.36, 0.37, 0.38]], [1, [0.03, 0.08, 0.24]]],
  white: [[1, WHITE]],
  // the green of all buses of the town, older and newer
  bus: [[0.72, [0.012, 0.070, 0.027]], [1, [0.028, 0.112, 0.036]]],
  lorry: [[0.4, [0.37, 0.125, 0.026]], [0.72, [0.58, 0.58, 0.56]], [0.86, [0.035, 0.075, 0.18]], [1, [0.25, 0.032, 0.025]]],
  coat: [[0.3, [0.014, 0.014, 0.016]], [0.5, [0.32, 0.31, 0.29]], [0.7, [0.03, 0.05, 0.12]], [0.85, [0.09, 0.1, 0.05]], [1, [0.35, 0.05, 0.03]]],
  bag: [[0.42, [0.56, 0.34, 0.012]], [0.72, [0.016, 0.19, 0.245]], [0.9, [0.02, 0.13, 0.045]], [1, [0.32, 0.034, 0.022]]],
};

export interface Vehicle {
  name: string;
  /** index into the models of `cars()` */
  model: number;
  length: number;
  wide: number;
  /** metres between the axles */
  base: number;
  /** of a hundred vehicles on the road */
  share: number;
  /** its shadow is that of two boxes: height of the whole, and for the upper one where it stands on the lower, its rear and front end, half its width */
  tall: number;
  shade: readonly [number, number, number, number];
  /** metres from the middle to a headlamp, less than nothing for yellow old ones */
  lamps: number;
}
export const VEHICLES: Vehicle[] = MODELS.map(({ name, outline, share, shade, lamps }, model) => ({ name, model, length: outline.long, wide: outline.wide, base: outline.axles[0] - outline.axles[1], share, tall: outline.tall, shade, lamps }));

/** For the shader: ART_ROWS times four numbers a model. */
export const LOOKS: number[] = MODELS.flatMap(({ outline, art }) => artOf(outline, art));
if (LOOKS.length !== MODELS.length * ART_ROWS * 4) throw new Error('art of vehicles');

/** a hundred parked cars */
const PARKED = MODELS.flatMap(({ parked }, i) => Array<number>(parked).fill(i));
/** Which of the VEHICLES a car is by its `a`. */
export const modelOf = (a: number): number => (a >= 100 ? a - 100 : PARKED[Math.min(Math.floor(a), PARKED.length - 1)]);

/** `a` is 0..99 and picks the model of a parked car, or 100 + model for one that has been chosen; `b` = 0 parked, 1 lights on, 2 braking. */
export const cars = (): Kind => {
  const models = MODELS.map(({ build, outline }, i): { near: Solid; far: Solid; close: number; reach: number; shade: boolean } => ({ near: build(i, true), far: build(i, false), close: outline.long > 7 ? 70 : 45, reach: 330, shade: true }));
  return {
    models,
    leans: true,
    which: (_tone, a) => modelOf(a),
    // no two are quite of the same white; the shader makes its dice of that, too
    colour: (tone, a) => {
      const [r, g, b] = PAINTS[MODELS[modelOf(a)].paint].find(([upTo]) => tone <= upTo)?.[1] ?? WHITE;
      const vary = (k: number) => 0.95 + 0.1 * ((tone * k) % 1);
      return [r * vary(97), g * vary(97) * (0.4 * vary(311) + 0.6), b * vary(97) * (0.4 * vary(733) + 0.6)];
    },
  };
};
