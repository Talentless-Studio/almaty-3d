/** The things that walls.ts hangs on the houses. The wall is at y = 0, everything looks to +y. */
import { Mold, type Point, type Solid, type Stuff, type Tone } from './mold.ts';
import type { Kind } from './things.ts';

const mold = (make: (m: Mold) => void): Solid => {
  const m = new Mold(0, 0, 0);
  make(m);
  return m.done();
};

/** A box between two corners with only the faces that are asked for: front, back, left, right, top, down. */
function slab(m: Mold, [x0, y0, z0]: Point, [x1, y1, z1]: Point, stuff: Stuff, tone: Tone, own = 0, faces = 'flrtd'): void {
  const [w, d] = [x1 - x0, y1 - y0];
  if (faces.includes('f')) m.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0], [0, z0, w, z1], stuff, tone, own);
  if (faces.includes('b')) m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [0, z0, w, z1], stuff, tone, own);
  if (faces.includes('r')) m.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], [0, z0, d, z1], stuff, tone, own);
  if (faces.includes('l')) m.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0], [0, z0, d, z1], stuff, tone, own);
  if (faces.includes('t')) m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [0, 0, w, d], stuff, tone, own);
  if (faces.includes('d')) m.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [0, 0, -1], [0, 0, w, d], stuff, tone, own);
}

const CONCRETE: Tone = [0.4, 0.39, 0.365];
const WHITE: Tone = [0.74, 0.75, 0.75];
const BLANK: Tone = [1, 1, 1];

// ---- balconies: three metres wide with a hand's breadth to the neighbour, from floor to floor
const [WIDE, DEEP, LID] = [1.4, 1.1, 2.86];

interface Glazing {
  from: number;
  /** places of the uprights, front */
  posts: number;
  /** and at the sides */
  side: number;
  /** heights of the crossbars */
  bars: number[];
  thick: number;
  tone: Tone;
  own?: number;
}

function glaze(m: Mold, g: Glazing, fine: boolean): void {
  const { from, posts, side, bars, thick: t, tone, own = 0 } = g;
  slab(m, [-WIDE, 0, from], [WIDE, DEEP, LID], 'pane', [0.5, 0.56, 0.58], 0, 'flr');
  if (!fine) return;
  // flat strips a finger in front of the glass
  const o = 0.025;
  for (let i = 0; i <= posts; i++) {
    const x = -WIDE + (2 * WIDE * i) / posts;
    const [a, b] = [Math.max(x - t / 2, -WIDE - o), Math.min(x + t / 2, WIDE + o)];
    m.quad([b, DEEP + o, from], [a, DEEP + o, from], [a, DEEP + o, LID], [b, DEEP + o, LID], [0, 1, 0], [0, 0, b - a, LID - from], 'plaster', tone, own);
  }
  for (const z of [from + t / 2, LID - t / 2, ...bars]) {
    m.quad([WIDE + o, DEEP + o, z - t / 2], [-WIDE - o, DEEP + o, z - t / 2], [-WIDE - o, DEEP + o, z + t / 2], [WIDE + o, DEEP + o, z + t / 2], [0, 1, 0], [0, 0, 2 * WIDE, t], 'plaster', tone, own);
    for (const s of [-1, 1]) {
      const x = s * (WIDE + o);
      m.quad([x, s > 0 ? 0 : DEEP, z - t / 2], [x, s > 0 ? DEEP : 0, z - t / 2], [x, s > 0 ? DEEP : 0, z + t / 2], [x, s > 0 ? 0 : DEEP, z + t / 2], [s, 0, 0], [0, 0, DEEP, t], 'plaster', tone, own);
    }
  }
  for (let i = 0; i <= side; i++) {
    for (const s of [-1, 1]) {
      const [x, y] = [s * (WIDE + o), (DEEP * i) / side];
      const [a, b] = s > 0 ? [Math.max(y - t / 2, 0), Math.min(y + t / 2, DEEP + o)] : [Math.min(y + t / 2, DEEP + o), Math.max(y - t / 2, 0)];
      m.quad([x, a, from], [x, b, from], [x, b, LID], [x, a, LID], [s, 0, 0], [0, 0, t, LID - from], 'plaster', tone, own);
    }
  }
}

const balcony = (style: number, fine: boolean): Solid =>
  mold((m) => {
    slab(m, [-WIDE, 0, -0.14], [WIDE, DEEP, 0], 'concrete', CONCRETE, 0, style === 0 || style === 4 ? 'flrtd' : 'flrd');
    if (style === 0) {
      // bars, and boards or sheets behind half of them
      for (const s of [-1, 1]) m.quad([s * WIDE, s > 0 ? 0 : DEEP, 0], [s * WIDE, s > 0 ? DEEP : 0, 0], [s * WIDE, s > 0 ? DEEP : 0, 1.08], [s * WIDE, s > 0 ? 0 : DEEP, 1.08], [s, 0, 0], [0, 0, DEEP, 1.08], 'bars', [0.16, 0.17, 0.18], 0);
      m.quad([WIDE, DEEP, 0], [-WIDE, DEEP, 0], [-WIDE, DEEP, 1.08], [WIDE, DEEP, 1.08], [0, 1, 0], [0, 0, 2 * WIDE, 1.08], 'bars', [0.16, 0.17, 0.18], 0);
      slab(m, [-WIDE - 0.03, DEEP - 0.03, 1.05], [WIDE + 0.03, DEEP + 0.03, 1.1], 'wood', [0.26, 0.17, 0.1], 0, 'flrt');
      if (fine) {
        m.quad([WIDE - 0.05, DEEP - 0.03, 0.06], [-0.2, DEEP - 0.03, 0.06], [-0.2, DEEP - 0.03, 0.95], [WIDE - 0.05, DEEP - 0.03, 0.95], [0, 1, 0], [0, 0.4, 1.55, 1.3], 'sheet', BLANK, 1);
        // the washing
        const cloth: [number, number, number, Tone][] = [[-1.1, 0.42, 0.62, [0.62, 0.62, 0.6]], [-0.62, 0.36, 0.5, [0.12, 0.2, 0.42]], [-0.1, 0.5, 0.72, [0.5, 0.12, 0.1]], [0.55, 0.4, 0.55, [0.55, 0.5, 0.36]], [1.02, 0.34, 0.7, [0.7, 0.7, 0.7]]];
        for (const [x, w, h, tone] of cloth) m.quad([x + w / 2, DEEP - 0.25, 1.95 - h], [x - w / 2, DEEP - 0.25, 1.95 - h], [x - w / 2, DEEP - 0.25, 1.95], [x + w / 2, DEEP - 0.25, 1.95], [0, 1, 0], [0, 1.3, w, 1.3 + h], 'plaster', tone, 0);
      }
    } else if (style === 1) {
      slab(m, [-WIDE, 0, -0.1], [WIDE, DEEP + 0.02, 1.05], 'sheet', BLANK, 1, 'flr');
      glaze(m, { from: 1.05, posts: 4, side: 1, bars: [], thick: 0.07, tone: WHITE }, fine);
      if (fine) slab(m, [-WIDE - 0.05, 0, 1.03], [WIDE + 0.05, DEEP + 0.07, 1.07], 'steel', [0.5, 0.51, 0.52], 0, 'flrt');
    } else if (style === 2) {
      slab(m, [-WIDE, 0, -0.1], [WIDE, DEEP, 1.02], 'concrete', BLANK, 1, 'flr');
      glaze(m, { from: 1.02, posts: 7, side: 3, bars: [2.32], thick: 0.055, tone: [0.36, 0.3, 0.22], own: 0 }, fine);
    } else if (style === 3) {
      slab(m, [-WIDE, 0, -0.14], [WIDE, DEEP, 1.0], 'plaster', BLANK, 1, 'flr');
      glaze(m, { from: 0.98, posts: 3, side: 1, bars: [2.3], thick: 0.06, tone: [0.3, 0.31, 0.32] }, fine);
    } else {
      // a balustrade of the fifties on two brackets
      const cream: Tone = [0.68, 0.66, 0.6];
      slab(m, [-WIDE - 0.06, 0, -0.06], [WIDE + 0.06, DEEP + 0.06, 0.03], 'plaster', cream, 0, 'flrt');
      slab(m, [-WIDE, DEEP - 0.16, 0.86], [WIDE, DEEP + 0.03, 1.0], 'plaster', cream, 0, 'fblrtd');
      for (const s of [-1, 1]) {
        slab(m, [s * WIDE - 0.09, 0, 0.86], [s * WIDE + 0.09, DEEP, 1.0], 'plaster', cream, 0, 'lrtd');
        slab(m, [s * WIDE - 0.11, DEEP - 0.19, 0.03], [s * WIDE + 0.11, DEEP + 0.03, 0.87], 'plaster', cream, 0, 'fblr');
        if (fine) slab(m, [s * 0.95 - 0.11, 0, -0.55], [s * 0.95 + 0.11, 0.6, -0.14], 'plaster', cream, 0, 'flrd');
      }
      if (fine) {
        for (let i = 1; i < 9; i++) {
          const x = -WIDE + (2 * WIDE * i) / 9;
          slab(m, [x - 0.055, DEEP - 0.12, 0.03], [x + 0.055, DEEP - 0.01, 0.87], 'plaster', cream, 0, 'fblr');
        }
      } else m.quad([WIDE, DEEP - 0.05, 0.03], [-WIDE, DEEP - 0.05, 0.03], [-WIDE, DEEP - 0.05, 0.87], [WIDE, DEEP - 0.05, 0.87], [0, 1, 0], [0, 0, 2 * WIDE, 0.84], 'plaster', [0.42, 0.41, 0.37], 0);
    }
  });

/** What people have painted their parapets with. */
const PARAPETS: Tone[] = [[0.62, 0.61, 0.57], [0.52, 0.46, 0.34], [0.26, 0.34, 0.41], [0.17, 0.26, 0.2], [0.17, 0.105, 0.08], [0.38, 0.39, 0.4], [0.33, 0.19, 0.135], [0.66, 0.66, 0.65], [0.46, 0.42, 0.35], [0.13, 0.17, 0.24], [0.6, 0.59, 0.55], [0.43, 0.42, 0.4]];

// ---- the door of a staircase

const stairdoor = (fine: boolean): Solid =>
  mold((m) => {
    slab(m, [-0.95, 0, 2.42], [0.95, 1.25, 2.56], 'concrete', CONCRETE, 0, 'flrtd');
    slab(m, [-0.52, 0, 0], [0.52, 0.05, 2.08], 'steel', BLANK, 1, 'flr');
    for (const s of [-1, 1]) slab(m, [s * 0.66 - 0.14, 0, -0.3], [s * 0.66 + 0.14, 0.2, 2.42], 'plaster', [0.52, 0.5, 0.45], 0, 'flr');
    slab(m, [-0.52, 0, 2.08], [0.52, 0.16, 2.42], 'plaster', [0.52, 0.5, 0.45], 0, 'fd');
    slab(m, [-1.0, 0, -0.35], [1.0, 1.15, 0.1], 'concrete', CONCRETE, 0, 'flrt');
    if (!fine) return;
    // a lamp, the box with the buttons, the handle, notices glued beside each other
    slab(m, [-0.1, 0.16, 2.2], [0.1, 0.3, 2.34], 'glow', [1, 0.74, 0.42], 0, 'flrd');
    slab(m, [0.57, 0.2, 1.28], [0.71, 0.235, 1.52], 'steel', [0.2, 0.21, 0.22], 0, 'flrt');
    slab(m, [-0.42, 0.05, 0.98], [-0.38, 0.11, 1.32], 'steel', [0.6, 0.6, 0.6], 0, 'flrtd');
    for (const [x, z, w, h, tone] of [[-0.74, 1.4, 0.16, 0.23, [0.72, 0.72, 0.68]], [-0.62, 1.63, 0.15, 0.2, [0.7, 0.6, 0.2]], [-0.7, 1.15, 0.2, 0.14, [0.66, 0.68, 0.72]]] as [number, number, number, number, Tone][]) m.quad([x + w / 2, 0.205, z - h / 2], [x - w / 2, 0.205, z - h / 2], [x - w / 2, 0.205, z + h / 2], [x + w / 2, 0.205, z + h / 2], [0, 1, 0], [0, 1, w, 1 + h], 'plaster', tone, 0);
  });
const DOORS: Tone[] = [[0.12, 0.055, 0.035], [0.1, 0.105, 0.11], [0.05, 0.12, 0.07], [0.07, 0.1, 0.17], [0.22, 0.19, 0.15], [0.16, 0.07, 0.045]];

// ---- small things

const cooler = (fine: boolean): Solid =>
  mold((m) => {
    slab(m, [-0.41, 0.08, 0], [0.41, 0.38, 0.56], 'plaster', BLANK, 1, 'flrtd');
    if (!fine) return;
    const [cx, cz, y] = [0.13, 0.28, 0.383];
    const middle = m.vertex(cx, y + 0.012, cz, 0, 1, 0, 0, 1, 'steel', [0.06, 0.06, 0.065]);
    const ring = Array.from({ length: 12 }, (_, i) => m.vertex(cx + Math.cos((i / 12) * 2 * Math.PI) * 0.225, y, cz + Math.sin((i / 12) * 2 * Math.PI) * 0.225, 0, 1, 0, 0, 1, 'steel', [0.13, 0.13, 0.135]));
    ring.forEach((a, i) => m.triangle(middle, ring[(i + 1) % 12], a));
    for (const x of [-0.3, 0.3]) slab(m, [x - 0.02, 0, -0.05], [x + 0.02, 0.36, 0], 'steel', [0.3, 0.31, 0.32], 0, 'flrd');
  });

const dish = (fine: boolean): Solid =>
  mold((m) => {
    const n = fine ? 14 : 8;
    const tilt = 0.27;
    const at = (a: number, r: number, d: number): Point => {
      const [x, z] = [Math.cos(a) * r * 0.9, Math.sin(a) * r];
      return [x, 0.3 + d * Math.cos(tilt) - z * Math.sin(tilt), z * Math.cos(tilt) + d * Math.sin(tilt)];
    };
    const grey: Tone = [0.52, 0.53, 0.54];
    const c = m.vertex(...at(0, 0, -0.07), 0, 0.96, 0.27, 0, 1, 'plaster', grey);
    const ring = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 2 * Math.PI;
      return m.vertex(...at(a, 0.4, 0), -Math.cos(a) * 0.3, 0.92, 0.25 - Math.sin(a) * 0.3, 0, 1, 'plaster', grey);
    });
    ring.forEach((a, i) => m.triangle(c, ring[(i + 1) % n], a));
    slab(m, [-0.025, -0.05, -0.05], [0.025, 0.26, 0], 'steel', [0.25, 0.26, 0.27], 0, 'lrtd');
    if (fine) {
      slab(m, [-0.012, 0.3, -0.36], [0.012, 0.72, -0.335], 'steel', [0.25, 0.26, 0.27], 0, 'lrtd');
      slab(m, [-0.035, 0.68, -0.36], [0.035, 0.76, -0.24], 'steel', [0.6, 0.6, 0.6], 0, 'fblrt');
    }
  });

const chimney = mold((m) => {
  m.box(0, 0, 0, 0.55, 0.55, 1.75, 1, 0, 'brick', [0.34, 0.16, 0.1]);
  m.box(0, 0, 1.75, 0.7, 0.7, 0.07, 1, 0, 'concrete', CONCRETE);
  m.box(0, 0, 1.82, 0.4, 0.4, 0.22, 1, 0, 'steel', [0.22, 0.22, 0.23]);
});
const vent = mold((m) => {
  m.box(0, 0, 0, 1.5, 0.62, 0.95, 1, 0, 'concrete', [0.38, 0.37, 0.35]);
  m.box(0, 0, 0.95, 1.75, 0.9, 0.08, 1, 0, 'concrete', [0.3, 0.3, 0.29]);
});
const liftroom = mold((m) => {
  m.box(0, 0, 0, 4.2, 5.4, 2.8, 1, 0, 'concrete', [0.44, 0.43, 0.41]);
  m.box(0, 0, 2.8, 4.6, 5.8, 0.18, 1, 0, 'concrete', [0.3, 0.3, 0.29]);
  m.box(1.2, 2.72, 0, 0.8, 0.06, 1.95, 1, 0, 'steel', [0.16, 0.17, 0.18]);
});

// ---- steps to the doors of the shops: three metres wide and tall, to be stretched

const STEP: Tone = [0.34, 0.33, 0.315];
const tread = (deep: number): Solid => mold((m) => slab(m, [-1.5, 0, 0], [1.5, deep, 3], 'granite', STEP, 0, 'flrt'));
/** a rail beside a step that goes down to the right (0.3 m along, 0.16 m down), or level along a landing */
const banister = (level: boolean): Solid =>
  mold((m) => {
    const grey: Tone = [0.5, 0.51, 0.52];
    const [y, w] = [1.05, level ? 0.95 : 0.15];
    const drop = level ? 0 : 0.16;
    for (const z of [0.92, 0.5]) {
      m.quad([w, y, z - drop], [-w, y, z], [-w, y, z + 0.045], [w, y, z + 0.045 - drop], [0, 1, 0], [0, 0, 2 * w, 0.045], 'steel', grey);
      m.quad([-w, y, z + 0.045], [-w, y - 0.045, z + 0.045], [w, y - 0.045, z + 0.045 - drop], [w, y, z + 0.045 - drop], [0, 0, 1], [0, 0, 0.045, 2 * w], 'steel', grey);
    }
    for (const x of level ? [-0.93, 0, 0.93] : [0]) slab(m, [x - 0.02, y - 0.04, 0], [x + 0.02, y, 0.92], 'steel', grey, 0, 'fblr');
  });

export const wallKinds = (): Record<string, Kind> => ({
  balcony: {
    models: [0, 1, 2, 3, 4].map((s) => ({ near: balcony(s, true), far: balcony(s, false), close: 55, reach: 460, shade: true })),
    which: (tone) => Math.floor(tone * 8),
    colour: (tone) => PARAPETS[Math.floor(((tone * 8) % 1) * PARAPETS.length)],
    stretch: (_t, a, b) => [a, b],
    hangs: true,
  },
  stairdoor: { models: [{ near: stairdoor(true), far: stairdoor(false), close: 35, reach: 260, shade: true }], colour: (tone) => DOORS[Math.floor(tone * DOORS.length) % DOORS.length] },
  cooler: { hangs: true, models: [{ near: cooler(true), far: cooler(false), close: 26, reach: 150, shade: true }], colour: (tone) => (tone < 0.8 ? [0.72, 0.72, 0.7] : [0.55, 0.5, 0.4]) },
  dish: { hangs: true, models: [{ near: dish(true), far: dish(false), close: 26, reach: 150, shade: true }] },
  chimney: { hangs: true, models: [{ near: chimney, close: 60, reach: 420, shade: true }] },
  vent: { hangs: true, models: [{ near: vent, close: 60, reach: 500, shade: true }] },
  landing: { hangs: true, models: [{ near: tread(1.1), close: 60, reach: 170, shade: true }], stretch: (_t, a, b) => [a, b] },
  step: { hangs: true, models: [{ near: tread(0.31), close: 60, reach: 110, shade: true }], stretch: (_t, a, b) => [a, b] },
  tread: { hangs: true, models: [{ near: tread(1.1), close: 60, reach: 130, shade: true }], stretch: (_t, a, b) => [a, b] },
  banister: { hangs: true, models: [{ near: banister(false), close: 60, reach: 70, shade: true }] },
  railing: { hangs: true, models: [{ near: banister(true), close: 60, reach: 90, shade: true }] },
  liftroom: { hangs: true, models: [{ near: liftroom, close: 60, reach: 900, shade: true }] },
});
