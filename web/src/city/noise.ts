import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

/** A tileable 256 x 256 texture: slope of soft noise in r and g, the noise itself in b, a finer one in a. */
export function noiseTexture(): DataTexture {
  const S = 256;
  const layer = (cells: number, seed: number): Float32Array => {
    const at = (i: number, j: number) => {
      const s = Math.sin(((i + cells) % cells) * 127.1 + ((j + cells) % cells) * 311.7 + seed * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const out = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const fx = (x / S) * cells;
        const fy = (y / S) * cells;
        const i = Math.floor(fx);
        const j = Math.floor(fy);
        const u = fade(fx - i);
        const v = fade(fy - j);
        out[y * S + x] = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
      }
    }
    return out;
  };
  const sum = (from: number, octaves: number, seed: number) => {
    const out = new Float32Array(S * S);
    let weight = 0;
    for (let o = 0; o < octaves; o++) {
      const w = 0.55 ** o;
      weight += w;
      const l = layer(from * 2 ** o, seed + o);
      for (let k = 0; k < out.length; k++) out[k] += l[k] * w;
    }
    for (let k = 0; k < out.length; k++) out[k] = Math.min(Math.max((out[k] / weight - 0.5) * 1.7 + 0.5, 0), 1);
    return out;
  };
  const broad = sum(4, 5, 1);
  const fine = sum(16, 4, 9);
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const k = y * S + x;
      const dx = broad[y * S + ((x + 1) % S)] - broad[y * S + ((x + S - 1) % S)];
      const dy = broad[((y + 1) % S) * S + x] - broad[((y + S - 1) % S) * S + x];
      data.set([128 + dx * 900, 128 + dy * 900, broad[k] * 255, fine[k] * 255].map((v) => Math.min(Math.max(Math.round(v), 0), 255)), 4 * k);
    }
  }
  const t = new DataTexture(data, S, S, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
