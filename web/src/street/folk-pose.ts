/** Somebody who keeps still on something that moves: a body of folk-body.ts bent once and for all. */
import { ANKLE, BONE, ELBOW, type FigureData, HAND, HIP, KNEE, NECK, SHOULDER } from './folk-body.ts';

export type P = readonly [number, number, number];
export interface Pose {
  /** the joint between back and legs */
  hips: P;
  /** how far hips, back and head lean forwards, radians */
  lean: P;
  /** right and left: what the hand is closed around, the ankle, how far the toes point down */
  hand: readonly [P, P];
  ankle: readonly [P, P];
  toes: readonly [number, number];
  /** where the elbow and the knee of the right side point */
  elbow: P;
  knee: P;
}

type M = readonly number[];
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P): P => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const turned = (m: M, v: P): P => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** Turns by an angle around an axis. */
const around = ([x, y, z]: P, a: number): M => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const t = 1 - c;
  return [c + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, c + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, c + z * z * t];
};
/** The shortest way to turn one direction into another. */
const onto = (from: P, to: P): M => {
  const [a, b] = [unit(from), unit(to)];
  const axis: P = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return around(unit(axis), Math.atan2(Math.hypot(...axis), dot(a, b)));
};
const forwards = (a: number): M => around([1, 0, 0], -a);
const soft = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** The knee of a leg, the elbow of an arm: two bones of these lengths that reach from a to b, bent towards `way`. */
export function bent(a: P, b: P, l1: number, l2: number, way: P): P {
  const far = Math.min(Math.hypot(...add(b, a, -1)), l1 + l2 - 0.002) || 1;
  const u = unit(add(b, a, -1));
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
  const side = unit(add(way, u, -dot(u, way)));
  return add(add(a, u, along), side, Math.sqrt(Math.max(l1 * l1 - along * along, 0)));
}

/** Where every point of a figure is when somebody keeps this pose, three numbers a vertex. */
export function posed({ place, bone }: FigureData, { hips, lean, hand, ankle, toes, elbow, knee }: Pose): Float32Array {
  type Move = (p: P) => P;
  const about = (pivot: P, to: P, m: M): Move => (p) => add(to, turned(m, add(p, pivot, -1)));
  const pelvis = about([0, 0, HIP], hips, forwards(lean[0]));
  const waist: P = [0, 0, 1.02];
  const chest = about(waist, pelvis(waist), forwards(lean[1]));
  const neck: P = [0, -0.008, NECK];
  const moves: Move[] = [];
  moves[BONE.hips] = pelvis;
  moves[BONE.chest] = chest;
  moves[BONE.head] = about(neck, chest(neck), forwards(lean[2]));
  for (const [i, side] of [1, -1].entries()) {
    const left = Number(side > 0);
    // ---- an arm; the hand closes around something with its back up
    const at = ([x, y, z]: P): P => [side * x, y, z];
    const [s, e, g] = [at(SHOULDER), at(ELBOW), at(HAND.grip)];
    const s2 = chest(s);
    const e2 = bent(s2, hand[i], Math.hypot(...add(e, s, -1)), Math.hypot(...add(g, e, -1)), at(elbow));
    const fore = onto(add(g, e, -1), add(hand[i], e2, -1));
    const axis = unit(add(hand[i], e2, -1));
    moves[BONE.arm + left] = about(s, s2, onto(add(e, s, -1), add(e2, s2, -1)));
    moves[BONE.hand + left] = (p) => {
      let q = p;
      for (const [z, from] of [[HAND.joint, HAND.knuckle], [HAND.knuckle, 0.86]]) {
        const a = 1.5 * Math.min(Math.max((from - p[2]) / 0.09, 0), 1);
        const [dx, dz] = [q[0] - side * 0.231, q[2] - z];
        q = [side * 0.231 + dx * Math.cos(a) + side * dz * Math.sin(a), q[1], z - side * dx * Math.sin(a) + dz * Math.cos(a)];
      }
      return add(e2, turned(around(axis, -side * 1.4 * soft(1.12, 0.92, p[2])), turned(fore, add(q, e, -1))));
    };
    // ---- a leg
    const h: P = [side * 0.088, 0, HIP];
    const h2 = pelvis(h);
    const k2 = bent(h2, ankle[i], HIP - KNEE, KNEE - ANKLE, at(knee));
    moves[BONE.thigh + left] = about(h, h2, onto([0, 0, -1], add(k2, h2, -1)));
    moves[BONE.shin + left] = about([side * 0.087, 0, KNEE], k2, onto([0, 0, -1], add(ankle[i], k2, -1)));
    moves[BONE.foot + left] = about([side * 0.084, 0, ANKLE], ankle[i], forwards(toes[i]));
  }
  moves[BONE.skirt] = (p) => add(add([0, 0, 0], moves[BONE.thigh](p), 0.5), moves[BONE.thigh + 1](p), 0.5);
  const out = new Float32Array(place.length);
  for (let i = 0; i < place.length / 3; i++) {
    const p: P = [place[3 * i], place[3 * i + 1], place[3 * i + 2]];
    const w = bone[4 * i + 2] / 255;
    const q = moves[bone[4 * i]](p);
    out.set(w > 0 ? add(add([0, 0, 0], q, 1 - w), moves[bone[4 * i + 1]](p), w) : q, 3 * i);
  }
  return out;
}
