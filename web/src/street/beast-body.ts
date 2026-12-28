import { BufferAttribute, BufferGeometry } from 'three';

export const BEASTS = ['leopard', 'saiga', 'ram', 'camel', 'tulpar', 'donkey'] as const;
export const HEIGHT = [0.6, 0.75, 0.75, 1.8, 1.6, 1.05];
export const FRONT = [0.54, 0.41, 0.43, 0.39, 0.4, 0.42];
export const WIDTH = [0.235, 0.184, 0.31, 0.224, 0.194, 0.215];
export const COAT = { fur: 0, dark: 1, milk: 2, eye: 3, horn: 4, hoof: 5, nose: 6, ear: 7, box: 8, rug: 9, bow: 10, hair: 11, feather: 12, leather: 13, iris: 14 } as const;
type Ink = keyof typeof COAT;
type Cut = [y: number, z: number, width: number, depth?: number, x?: number];
const { sin, cos, PI } = Math;

/** Sections in shoulder heights. Front is north. Bones 1..4 are paired legs, 5 neck, 6 skull,
 * 7 pinnae, 8 jaw, 9 tail, 10 wings, 11 mane. */
export function beastBody(k: number, far = false): BufferGeometry {
  const h = HEIGHT[k],
    cat = k === 0,
    buck = k === 1,
    sheep = k === 2,
    camel = k === 3,
    horse = k === 4,
    ass = k === 5;
  const xyz: number[] = [],
    skin: number[] = [],
    index: number[] = [];
  const point = (x: number, y: number, z: number, ink: Ink, bone: number, t: number, u: number) => {
    xyz.push(x * h, y * h, z * h);
    skin.push(COAT[ink], bone, t, u);
  };
  // A fixed section for the rib cage and legs, a moving frame for tails and horns.
  function sweep(ink: Ink, bone: number, cuts: Cut[], axis = 'curve', sides = 10, square = 1) {
    const n = far ? (axis === 'y' && !bone ? 8 : ink === 'box' ? 8 : 4) : sides,
      base = xyz.length / 3;
    const rows = far && cuts.length > 4 ? cuts.filter((_, i) => i % 2 === 0 || i === cuts.length - 1) : cuts;
    for (let j = 0; j < rows.length; j++) {
      const [y, z, w, d = w, x = 0] = rows[j],
        a = rows[Math.max(0, j - 1)],
        b = rows[Math.min(rows.length - 1, j + 1)];
      const angle = axis === 'y' ? 0 : axis === 'z' ? PI / 2 : Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let i = 0; i < n; i++) {
        const q = (2 * PI * (i + (far && square < 0.7 ? 0.5 : 0))) / n,
          c = cos(q),
          s = sin(q);
        const r = Math.sign(s) * Math.abs(s) ** square * d;
        point(x + Math.sign(c) * Math.abs(c) ** square * w, y + r * sin(angle), axis === 'z' ? z : z - r * cos(angle), ink, bone, j / (rows.length - 1), c);
        if (j) {
          const p = base + j * n + i,
            l = base + j * n + ((i + 1) % n);
          index.push(p - n, l - n, p, p, l - n, l);
        }
      }
    }
    for (const j of [0, rows.length - 1]) {
      const p = base + j * n;
      for (let i = 1; i < n - 1; i++) index.push(p, p + i + Number(!j), p + i + Number(!!j));
    }
  }
  function oval(ink: Ink, bone: number, x: number, y: number, z: number, w: number, d: number, r: number, n = 8) {
    sweep(
      ink,
      bone,
      (far ? [-0.93, 0, 0.93] : [-0.98, -0.68, 0, 0.68, 0.98]).map((t) => [y, z + t * r, w * Math.sqrt(1 - t * t), d * Math.sqrt(1 - t * t), x]),
      'z',
      n,
    );
  }
  const front = FRONT[k],
    rear = cat ? 0.62 : front;
  const width = WIDTH[k],
    belly = [0.46, 0.5, 0.37, 0.51, 0.51, 0.48][k];
  const depth = (1 - belly) / 2;
  sweep(
    'fur',
    0,
    [
      [-rear - 0.26, 0.77, 0.035, 0.064],
      [-rear - 0.21, 0.77, width * 0.67, 0.175],
      [-rear - 0.1, 0.78, width * 0.94, 0.224],
      [-rear, sheep ? 0.72 : 0.78, width, sheep ? 0.295 : 0.23],
      [-rear * 0.55, sheep ? 0.695 : 0.77, width * (sheep ? 1 : 0.92), sheep ? 0.31 : 0.204],
      [-0.07, 1 - depth - 0.03, width, depth - 0.018],
      [front * 0.45, 1 - depth - 0.02, width * 1.04, depth + 0.006],
      [front, 0.99 - depth, width * 0.91, depth + 0.018],
      [front + 0.125, 0.74, width * 0.74, 0.225],
      [front + 0.2, 0.75, width * 0.36, 0.15],
      [front + 0.218, 0.77, 0.04, 0.08],
    ],
    'y',
    16,
  );
  const hy = [1.01, 0.865, 0.82, 1.025, 0.79, 0.84][k],
    hz = [1.05, 1.185, 1.135, 1.28, 1.285, 1.26][k];
  sweep(
    'fur',
    5,
    camel
      ? [
          [0.36, 0.79, 0.18, 0.21],
          [0.57, 0.726, 0.133, 0.162],
          [0.7, 0.72, 0.102, 0.138],
          [0.8, 0.78, 0.085, 0.12],
          [0.86, 0.92, 0.08, 0.112],
          [0.875, 1.09, 0.071, 0.096],
          [0.907, 1.207, 0.073, 0.095],
          [1, 1.26, 0.071, 0.08],
        ]
      : [
          [front - 0.09, 0.76, width * 0.76, 0.24],
          [front + 0.075, 0.844, width * 0.85, 0.236],
          [front + 0.16, 0.928, width * 0.73, 0.193],
          [hy - 0.139, hz - 0.081, width * 0.615, cat ? 0.188 : 0.146],
          [hy - 0.055, hz - 0.01, width * 0.57, cat ? 0.166 : 0.124],
          [hy, hz, 0.087, 0.09],
        ],
    'curve',
    14,
  );
  const head = (cuts: Cut[], ink: Ink = 'fur', bone = 6) =>
    sweep(
      ink,
      bone,
      cuts.map(([y, z, w, d, x]) => [hy + y, hz + z, w, d, x]),
      'y',
      14,
    );
  const scale = camel ? 0.67 : horse ? 0.89 : ass ? 1.04 : 1;
  if (cat) {
    head([
      [-0.17, 0, 0.085, 0.1],
      [-0.096, 0.012, 0.165, 0.17],
      [0, 0, 0.19, 0.184],
      [0.092, -0.01, 0.17, 0.15],
      [0.153, -0.031, 0.122, 0.103],
      [0.202, -0.057, 0.092, 0.07],
      [0.235, -0.06, 0.057, 0.045],
    ]);
    oval('milk', 8, 0, hy + 0.163, hz - 0.125, 0.09, 0.08, 0.043);
    oval('nose', 6, 0, hy + 0.24, hz - 0.031, 0.045, 0.024, 0.026);
  } else {
    head(
      [
        [-0.137, 0.022, 0.042, 0.056],
        [-0.089, 0.008, 0.104, 0.112],
        [0, 0, 0.126, 0.14],
        [0.07, -0.008, 0.112, 0.124],
        [0.136, -0.04, 0.089, 0.092],
        [0.221, -0.108, 0.071, 0.068],
        [0.272, -0.143, 0.074, 0.062],
        [0.31, -0.16, 0.054, 0.04],
      ].map(([y, z, w, d]) => [y * scale, z * scale, w * scale, d * scale]),
    );
    head(
      [
        [0.01, -0.08, 0.076, 0.05],
        [0.154, -0.142, 0.064, 0.051],
        [0.26, -0.193, 0.059, 0.036],
        [0.304, -0.202, 0.038, 0.016],
      ].map(([y, z, w, d]) => [y * scale, z * scale, w * scale, d * scale]),
      ass ? 'milk' : 'fur',
      8,
    );
    if (buck)
      head([
        [0.082, 0.012, 0.084, 0.072],
        [0.154, -0.012, 0.093, 0.093],
        [0.236, -0.043, 0.101, 0.1],
        [0.307, -0.104, 0.101, 0.124],
        [0.35, -0.173, 0.091, 0.117],
        [0.377, -0.213, 0.063, 0.067],
      ]);
    else oval(ass ? 'milk' : sheep ? 'dark' : 'nose', 6, 0, hy + 0.28 * scale, hz - 0.151 * scale, 0.08 * scale, 0.064 * scale, 0.068 * scale);
  }
  for (const s of [-1, 1]) {
    const ear = ass ? 0.335 : cat ? 0.112 : sheep ? 0.05 : camel ? 0.077 : 0.158;
    const ex = (cat ? 0.113 : 0.073 * scale) * s,
      ez = hz + (cat ? 0.104 : sheep ? 0.032 : 0.083 * scale);
    const tip = ex + s * (sheep ? 0.177 : buck ? 0.112 : ass ? 0.098 : 0.048);
    sweep(
      'fur',
      7,
      [
        [hy - 0.055, ez, 0.046, 0.035, ex],
        [hy - 0.06, ez + ear * 0.42, 0.056, 0.029, (ex + tip) / 2],
        [hy - 0.07, ez + ear * 0.84, cat ? 0.043 : 0.033, 0.021, tip],
        [hy - 0.068, ez + ear, 0.009, 0.009, tip],
      ],
      'z',
      8,
    );
    if (!far) {
      sweep(
        'ear',
        7,
        [
          [hy - 0.027, ez + ear * 0.17, 0.012, 0.007, ex],
          [hy - 0.032, ez + ear * 0.47, 0.036, 0.009, (ex + tip) / 2],
          [hy - 0.049, ez + ear * 0.86, 0.012, 0.006, tip],
        ],
        'z',
        6,
      );
      const x = s * (cat ? 0.092 : 0.106 * scale),
        y = hy + (cat ? 0.141 : 0.07 * scale),
        z = hz + (cat ? 0.035 : 0.029 * scale);
      oval('dark', 6, x, y, z, cat ? 0.043 : 0.024 * scale, cat ? 0.025 : 0.034 * scale, 0.028 * scale);
      oval('iris', 6, x + s * 0.009 * scale, y + 0.014 * scale, z, 0.024 * scale, 0.016 * scale, 0.021 * scale);
      oval('eye', 6, x + s * 0.014 * scale, y + 0.024 * scale, z, 0.013 * scale, 0.009 * scale, 0.017 * scale);
      oval('milk', 6, x + s * 0.021 * scale, y + 0.03 * scale, z + 0.009 * scale, 0.004, 0.004, 0.004, 5);
      if (!cat) {
        sweep(
          'fur',
          6,
          [
            [y - 0.044 * scale, z + 0.011 * scale, 0.009 * scale, 0.007 * scale, x],
            [y - 0.012 * scale, z + 0.024 * scale, 0.016 * scale, 0.014 * scale, x * 1.061],
            [y + 0.024 * scale, z + 0.017 * scale, 0.009 * scale, 0.009 * scale, x],
            [y + 0.052 * scale, z - 0.016 * scale, 0.002, 0.003, x * 0.89],
          ],
          'y',
          6,
        );
        sweep(
          'dark',
          6,
          [
            [hy + 0.197 * scale, hz - 0.157 * scale, 0.002, 0.004, s * 0.066 * scale],
            [hy + 0.251 * scale, hz - 0.187 * scale, 0.005, 0.005, s * 0.062 * scale],
            [hy + 0.301 * scale, hz - 0.201 * scale, 0.004, 0.005, s * 0.048 * scale],
          ],
          'y',
          5,
        );
      }
      if (cat) {
        sweep(
          'dark',
          6,
          [
            [hy + 0.089, hz - 0.063, 0.004, 0.005, s * 0.158],
            [hy + 0.144, hz - 0.004, 0.009, 0.011, s * 0.117],
            [hy + 0.147, hz + 0.016, 0.005, 0.006, s * 0.114],
          ],
          'z',
          6,
        );
        sweep(
          'dark',
          6,
          [
            [hy + 0.202, hz - 0.123, 0.003, 0.004, s * 0.082],
            [hy + 0.237, hz - 0.117, 0.006, 0.005, s * 0.042],
            [hy + 0.25, hz - 0.101, 0.004, 0.004, 0],
          ],
          'y',
          6,
        );
        oval('milk', 6, s * 0.056, hy + 0.201, hz - 0.078, 0.065, 0.056, 0.053);
        for (let i = 0; i < 4; i++) {
          const z = hz - 0.059 - i * 0.012;
          sweep(
            'milk',
            6,
            [
              [hy + 0.214, z, 0.0018, 0.0018, s * 0.097],
              [hy + 0.26, z + 0.009, 0.0016, 0.0016, s * 0.17],
              [hy + 0.258 + i * 0.018, z + 0.037 - i * 0.023, 0.0006, 0.0006, s * 0.283],
            ],
            'y',
            4,
          );
        }
        for (let i = -1; i <= 1; i++)
          for (const fore of [true, false]) oval('milk', (fore ? 1 : 3) + Number(s > 0), width * s * 0.62 + i * 0.044, (fore ? front : -rear) + 0.091 - 0.011 * i * i, 0.034, 0.027, 0.048, 0.031, 6);
      } else oval('dark', 6, s * (buck ? 0.046 : 0.056) * scale, hy + (buck ? 0.372 : 0.318) * scale, hz - (buck ? 0.226 : 0.14) * scale, 0.019 * scale, 0.018 * scale, (buck ? 0.036 : 0.014) * scale);
    }
    if (sheep || buck) {
      const cuts: Cut[] = [];
      const n = far ? 10 : sheep ? 38 : 32;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          a = t * PI * 2.12 + 0.11,
          r = 0.216 - 0.13 * t;
        const w = (sheep ? 0.089 : 0.035) * (1 - 0.944 * t) * (1 + 0.081 * cos(i * PI));
        cuts.push(
          sheep
            ? [hy - 0.02 - r * sin(a), hz + 0.043 + r * cos(a) - 0.076 * (1 - t), w, w, s * (0.072 + 0.265 * t ** 0.59)]
            : [hy - 0.021 - 0.089 * sin(PI * t) + 0.052 * t, hz + 0.09 + 0.371 * t, w, w, s * (0.058 + 0.089 * sin(PI * t * 0.84) ** 2 + 0.023 * t)],
        );
      }
      sweep('horn', 6, cuts, 'curve', 10);
    }
    for (const fore of [true, false]) {
      const bone = (fore ? 1 : 3) + Number(s > 0),
        y = fore ? front : -rear,
        x = width * s * 0.62;
      const b = cat ? 1.94 : buck ? 0.82 : 1,
        foot = 0.038 * b;
      sweep(
        cat ? 'fur' : 'hoof',
        bone,
        [
          [y + 0.022, 0, foot, foot * 1.45, x],
          [y + 0.02, 0.038, foot * 1.05, foot * 1.42, x],
          [y, 0.078, foot * 0.74, foot * 0.87, x],
        ],
        'z',
        10,
        0.77,
      );
      const leg: Cut[] = [
        [0.0, 0.047, 0.029 * b, 0.032 * b],
        [-0.021, 0.11, 0.024 * b, 0.028 * b],
        [-0.018, 0.145, 0.029 * b, 0.033 * b],
        [fore ? -0.003 : -0.055, 0.29, 0.021 * b, 0.026 * b],
        [fore ? 0.007 : -0.083, 0.394, 0.031 * b, 0.038 * b],
        [fore ? -0.012 : -0.047, 0.453, 0.032 * b, 0.047 * b],
        [fore ? -0.044 : 0.042, 0.563, 0.056 * b, fore ? 0.092 : 0.15],
        [fore ? -0.014 : 0.014, 0.69, width * 0.462, fore ? 0.13 : 0.178],
        [0, 0.792, width * 0.45, 0.13],
        [0, 0.94, width * 0.22, 0.066],
      ];
      sweep(
        'fur',
        bone,
        leg.map(([dy, z, w, d]) => [y + dy, z, w, d, x * (z > 0.8 ? 0.77 : 1)]),
        'z',
        10,
      );
    }
  }
  if (cat) {
    const tail: Cut[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      tail.push([-0.802 - 1.41 * t, 0.86 - 0.67 * sin(2.26 * t) + 0.094 * sin(6 * t), 0.077 + 0.017 * sin(t * PI) - 0.055 * t ** 24]);
    }
    sweep('fur', 9, tail, 'curve', 12);
  } else if (sheep) {
    for (const s of [-1, 1]) oval('fur', 9, s * 0.096, -0.628, 0.66, 0.143, 0.132, 0.206);
  } else {
    sweep('hair', 9, [
      [-rear - 0.162, 0.907, 0.046],
      [-rear - 0.252, 0.85, 0.05],
      [-rear - 0.289, buck ? 0.754 : 0.634, horse ? 0.08 : 0.024],
      [-rear - 0.32, buck ? 0.71 : 0.39, horse ? 0.094 : 0.033],
      [-rear - 0.381, buck ? 0.664 : 0.213, horse ? 0.062 : 0.053],
      [-rear - 0.426, buck ? 0.659 : 0.146, 0.006],
    ]);
  }
  if (buck) {
    sweep(
      'box',
      0,
      [
        [0, 0.936, 0.259, 0.237],
        [0, 0.965, 0.277, 0.248],
        [0, 1.323, 0.277, 0.248],
        [0, 1.354, 0.255, 0.231],
      ],
      'z',
      16,
      0.24,
    );
    if (!far)
      for (const y of [-0.16, 0.16])
        sweep(
          'leather',
          0,
          [
            [y, 0.479, 0.084, 0.022],
            [y, 0.529, 0.163, 0.025],
            [y, 0.642, 0.192, 0.026],
            [y, 0.754, 0.201, 0.026],
            [y, 0.874, 0.194, 0.026],
            [y, 1.005, 0.245, 0.026],
          ],
          'z',
          12,
          0.36,
        );
  }
  if (sheep) {
    // The hem breaks into locks where the fleece hangs clear of the flank.
    if (!far)
      for (let i = 0; i < 10; i++) {
        const y = -0.417 + i * 0.093;
        for (const side of [-1, 1]) oval('fur', 0, side * (0.124 + 0.03 * sin(i * 4)), y, 0.468 + 0.022 * sin(i * 4) + 0.32 * (y - 0.06) ** 2, 0.092, 0.101, 0.085, 5);
      }
    sweep(
      'bow',
      5,
      [
        [0.502, 0.855, 0.265, 0.301],
        [0.571, 0.914, 0.244, 0.28],
      ],
      'curve',
      20,
    );
    for (const s of [-1, 1]) {
      if (!far) {
        const loop: Cut[] = [
          [0.547, 0.894, 0.012, 0.028, 0.284],
          [0.547 + s * 0.056, 0.908, 0.035, 0.054, 0.296],
          [0.547 + s * 0.095, 0.931, 0.044, 0.064, 0.282],
          [0.547 + s * 0.127, 0.947, 0.018, 0.042, 0.268],
        ];
        sweep('bow', 5, s < 0 ? loop.reverse() : loop, 'y', 10, 0.6);
        if (s > 0) oval('bow', 5, 0.298, 0.547, 0.89, 0.04, 0.035, 0.039);
      }
      if (!far)
        sweep(
          'bow',
          5,
          [
            [0.56 + s * 0.078, 0.672 + s * 0.024, 0.009, 0.042, 0.299],
            [0.55 + s * 0.037, 0.792, 0.012, 0.042, 0.285],
            [0.528, 0.903, 0.015, 0.032, 0.291],
          ],
          'z',
          6,
        );
    }
  }
  if (camel && !far) {
    for (const side of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const y = -rear - 0.142 + i * 0.028,
          x = side * (0.178 - 0.051 * ((i - 5) / 5) ** 2);
        sweep(
          'hair',
          side < 0 ? 3 : 4,
          [
            [y - 0.046, 0.438 + 0.003 * (i - 5) ** 2 + 0.037 * sin(i * 5), 0.003, 0.005, x * 0.89],
            [y - 0.02, 0.602, 0.032, 0.047, x],
            [y, 0.732, 0.044, 0.053, x * 0.94],
            [y, 0.811, 0.022, 0.036, x * 0.86],
          ],
          'z',
          6,
        );
      }
    for (let i = -4; i <= 4; i++)
      sweep(
        'hair',
        5,
        [
          [0.768 + i * 0.016, 0.383 + 0.006 * i * i, 0.003],
          [0.743 + i * 0.016, 0.573, 0.041],
          [0.73 + i * 0.016, 0.686, 0.043],
        ],
        'z',
        5,
      );
  }
  if (camel || ass) {
    if (!far)
      for (const side of [-1, 1]) {
        const x = width * side * 1.25;
        for (const y of [-0.129, 0.129])
          sweep(
            'leather',
            0,
            [
              [y, 0.554, 0.079, 0.009, x],
              [y, 0.606, 0.101, 0.011, x],
              [y, 0.831, 0.097, 0.009, x],
              [y, 0.89, 0.082, 0.009, x],
            ],
            'z',
            10,
            0.5,
          );
        sweep(
          'rug',
          0,
          [
            [0, 0.733, 0.017, 0.165, x + side * 0.093],
            [0, 0.761, 0.026, 0.19, x + side * 0.09],
            [0, 0.857, 0.029, 0.184, x + side * 0.071],
          ],
          'z',
          10,
          0.45,
        );
      }
    if (camel) {
      for (const y of [-0.254, 0.227]) {
        sweep(
          'fur',
          0,
          [
            [y, 0.871, 0.185, 0.218],
            [y, 1.011, 0.153, 0.206],
            [y, 1.157, 0.091, 0.126],
            [y - 0.016, 1.222, 0.054, 0.074],
            [y - 0.025, 1.248, 0.018, 0.032],
          ],
          'z',
          14,
        );
        if (!far)
          for (let i = -4; i <= 4; i++)
            sweep(
              'hair',
              0,
              [
                [y + i * 0.018, 1.171, 0.039],
                [y + i * 0.018 - 0.02, 1.225, 0.024],
                [y + i * 0.018 - 0.055, 1.273 - 0.004 * i * i, 0.002],
              ],
              'z',
              6,
            );
      }
      sweep(
        'hair',
        5,
        [
          [0.779, 0.408, 0.007],
          [0.761, 0.587, 0.056],
          [0.726, 0.724, 0.076],
          [0.773, 0.809, 0.047],
        ],
        'z',
      );
    }
    sweep(
      'rug',
      0,
      [
        [0, 0.785, width + 0.016, 0.195],
        [0, 0.951, width, 0.193],
        [0, 1.015, 0.123, 0.182],
      ],
      'z',
      12,
      0.56,
    );
    for (const s of [-1, 1])
      sweep(
        'rug',
        0,
        [
          [0, 0.55, 0.068, 0.156, width * s * 1.23],
          [0, 0.594, 0.099, 0.194, width * s * 1.25],
          [0, 0.838, 0.091, 0.188, width * s * 1.25],
          [0, 0.895, 0.071, 0.169, width * s * 1.19],
        ],
        'z',
        12,
        0.44,
      );
  }
  if (horse || ass) {
    for (let i = 0; i < (far ? 1 : 14); i++) {
      const t = i / 14;
      sweep(
        'hair',
        11,
        [
          [0.415 + t * 0.317, 0.926 + t * 0.4, 0.046, 0.074],
          [0.355 + t * 0.32, 1.016 + t * 0.397, 0.028, 0.053],
          [(horse ? 0.216 : 0.329) + t * 0.35, (horse ? 0.965 : 1.053) + t * 0.39 + 0.022 * cos(i * 3), 0.005, 0.021, 0.022 * sin(i)],
        ],
        'z',
        6,
      );
    }
  }
  if (horse && !far)
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.013;
      sweep(
        'hair',
        9,
        [
          [-0.603, 0.893, 0.022, 0.026, x * 0.52],
          [-0.679, 0.73, 0.041, 0.052, x],
          [-0.74, 0.442, 0.049, 0.062, x * 1.37],
          [-0.776, 0.21, 0.032, 0.044, x * 1.14],
          [-0.815 + 0.034 * sin(i * 3), 0.094 + 0.003 * i * i + 0.024 * sin(i * 2), 0.002, 0.003, x * 1.65],
        ],
        'curve',
        6,
      );
    }
  if (horse)
    for (const s of [-1, 1]) {
      const count = far ? 6 : 15;
      for (let row = 0; row < (far ? 1 : 3); row++)
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1),
            len = (0.72 + 0.49 * t) * (1 - row * 0.29),
            p = xyz.length / 3;
          const a = -1.49 + 1.27 * t,
            x = 0.152 + 0.864 * t,
            y = 0.23 + 0.098 * sin(PI * t);
          const steps = far ? 2 : 5;
          for (let j = 0; j <= steps; j++) {
            const u = j / steps,
              w = (far ? 0.25 : 0.128) * (j === steps ? 0.26 : 0.59 + 0.41 * sin(PI * u));
            for (const v of [-1, 0, 1])
              point(
                s * (x + len * u * cos(a) - v * w * sin(a)),
                y + len * u * sin(a) + v * w * cos(a),
                1 + 0.153 * sin(PI * t) + 0.064 * sin(PI * u) - 0.073 * u + 0.038 * row + 0.016 * (1 - v * v) + 0.013 * t,
                'feather',
                10,
                u,
                v,
              );
            if (j)
              for (let l = 0; l < 2; l++) {
                const q = p + 3 * j + l;
                index.push(q - 3, q - 2, q, q, q - 2, q + 1);
              }
          }
        }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  g.setAttribute('aSkin', new BufferAttribute(new Float32Array(skin), 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
