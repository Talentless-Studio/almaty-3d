/** The shape of an aport apple, whole or eaten: an outline that turns around the stalk. The same one hangs in the streets and over the map. */

/** What a vertex belongs to. */
export const [SKIN, WOOD, LEAF, FLESH] = [0, 1, 2, 3];

export type Point = [r: number, z: number];
export const WHOLE: Point[] = [[0, 0.05], [0.055, 0.024], [0.105, 0.0], [0.165, 0.026], [0.218, 0.105], [0.247, 0.205], [0.251, 0.285], [0.236, 0.36], [0.193, 0.42], [0.133, 0.442], [0.072, 0.418], [0.024, 0.372], [0, 0.358]];
export const CORE: Point[] = [[0, 0.05], [0.055, 0.024], [0.105, 0.0], [0.165, 0.026], [0.192, 0.066], [0.14, 0.098], [0.082, 0.15], [0.062, 0.215], [0.078, 0.285], [0.14, 0.345], [0.2, 0.385], [0.193, 0.42], [0.133, 0.442], [0.072, 0.418], [0.024, 0.372], [0, 0.358]];

/** A smooth line through the points, `n` pieces between two of them. */
function smooth(points: Point[], n: number): Point[] {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)];
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as Point);
    }
  }
  return [...out, points.at(-1)!].map(([r, z]) => [Math.max(r, 0), z]);
}

/** Half a metre of apple, its middle at 0. `fine` = pieces between two points of the outline, `round` = corners around it. */
export function shape(profile: Point[], eaten: boolean, fine = 3, round = 28): { place: Float32Array; face: Float32Array; index: number[] } {
  const line = smooth(profile, fine);
  const [place, face, index]: [number[], number[], number[]] = [[], [], []];
  line.forEach(([r, z], i) => {
    const [a, b] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]];
    // the line runs upwards on the outside: its right-hand side looks out
    let [nr, nz] = [b[1] - a[1], a[0] - b[0]];
    const long = Math.hypot(nr, nz) || 1;
    [nr, nz] = [nr / long, nz / long];
    const flesh = eaten && z > 0.075 && z < 0.372 && r < 0.185;
    for (let k = 0; k <= round; k++) {
      const t = (k / round) * 2 * Math.PI;
      // teeth
      const own = flesh ? r * (1 + 0.16 * Math.sin(t * 5 + z * 30) + 0.08 * Math.sin(t * 11)) : r;
      place.push(Math.cos(t) * own, Math.sin(t) * own, z - 0.22);
      face.push(Math.cos(t) * nr, Math.sin(t) * nr, nz, flesh ? FLESH : SKIN);
    }
  });
  const row = round + 1;
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < round; k++) {
    const a = i * row + k;
    index.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
  }
  // the stalk leans to one side
  let first = place.length / 3;
  const stalk: [number, number, number][] = [[0, 0, 0.12], [0.004, 0, 0.2], [0.018, 0, 0.27], [0.04, 0, 0.325]];
  stalk.forEach(([x, y, z], i) => {
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * 2 * Math.PI;
      const r = i === 3 ? 0.013 : 0.0085;
      place.push(x + Math.cos(t) * r, y + Math.sin(t) * r, z);
      face.push(Math.cos(t), Math.sin(t), 0, WOOD);
    }
  });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
    const [a, b] = [first + i * 6 + k, first + i * 6 + ((k + 1) % 6)];
    index.push(a, b, b + 6, a, b + 6, a + 6);
  }
  if (!eaten) {
    first = place.length / 3;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const wide = 0.052 * Math.sin(Math.PI * Math.min(t * 0.96 + 0.02, 1)) ** 0.8;
      for (const side of [-1, 0, 1]) {
        place.push(-0.21 * t + 0.01, side * wide, 0.235 + 0.075 * Math.sin(t * 2.4) + (side ? 0.012 : 0));
        face.push(0.1, side * -0.25, 0.96, LEAF);
      }
    }
    for (let i = 0; i < 6; i++) for (const k of [0, 1]) {
      const a = first + i * 3 + k;
      index.push(a, a + 1, a + 4, a, a + 4, a + 3);
    }
  }
  return { place: Float32Array.from(place), face: Float32Array.from(face), index };
}
