/**
 * The one binary format of the project: named typed arrays behind a JSON header, gzipped.
 *
 *   "ALM1" | u32 header length | JSON header | sections, each padded to 4 bytes
 *
 * The header lists every array as { type, n, at, delta?, scale?, bias? }. A value is
 * restored as  scale * (bias + (delta ? running sum : raw)).
 * Arrays of 2 and 4 byte numbers are stored shuffled, all low bytes first, then all
 * second bytes and so on: gzip packs that 15-25 % tighter, and both numpy and JavaScript
 * undo it in one line. Signed deltas are zigzag-coded for the same reason.
 */
export type Kind = 'u8' | 'i8' | 'u16' | 'i16' | 'u32' | 'i32';

export interface ArraySpec {
  type: Kind;
  n: number;
  at: number;
  delta?: boolean;
  scale?: number;
  bias?: number;
}

export interface Header {
  kind: string;
  arrays: Record<string, ArraySpec>;
  [meta: string]: unknown;
}

export interface Column {
  type: Kind;
  values: ArrayLike<number>;
  /** store running differences instead of values */
  delta?: boolean;
  /** metres per stored unit; `values` are already in stored units */
  scale?: number;
  bias?: number;
}

const MAGIC = 0x314d4c41; // "ALM1", little endian
const SIZE: Record<Kind, number> = { u8: 1, i8: 1, u16: 2, i16: 2, u32: 4, i32: 4 };
const LIMIT: Record<Kind, [number, number]> = {
  u8: [0, 255],
  i8: [-128, 127],
  u16: [0, 65535],
  i16: [-32768, 32767],
  u32: [0, 4294967295],
  i32: [-2147483648, 2147483647],
};

const align = (n: number) => (n + 3) & ~3;

export function encode(kind: string, meta: Record<string, unknown>, columns: Record<string, Column>): Uint8Array {
  const arrays: Record<string, ArraySpec> = {};
  let at = 0;
  for (const [name, c] of Object.entries(columns)) {
    const spec: ArraySpec = { type: c.type, n: c.values.length, at };
    if (c.delta) spec.delta = true;
    if (c.scale !== undefined) spec.scale = c.scale;
    if (c.bias) spec.bias = c.bias;
    arrays[name] = spec;
    at += align(c.values.length * SIZE[c.type]);
  }
  const text = new TextEncoder().encode(JSON.stringify({ kind, ...meta, arrays }));
  const body = 8 + align(text.length);
  const out = new Uint8Array(body + at);
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, align(text.length), true);
  out.fill(32, 8, body);
  out.set(text, 8);

  for (const [name, c] of Object.entries(columns)) {
    const spec = arrays[name];
    const [lo, hi] = LIMIT[c.type];
    const signed = lo < 0;
    const bias = c.bias ?? 0;
    const n = c.values.length;
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.round(c.values[i]) - bias;
      let s = c.delta ? v - prev : v;
      prev = v;
      if (!(s >= lo && s <= hi)) throw new RangeError(`${kind}.${name}[${i}] = ${s} does not fit ${c.type}`);
      if (signed) s = s < 0 ? -2 * s - 1 : 2 * s;
      let p = body + spec.at + i;
      for (let b = 0; b < SIZE[c.type]; b++, p += n) {
        out[p] = s % 256;
        s = Math.floor(s / 256);
      }
    }
  }
  return out;
}

export function readHeader(bytes: Uint8Array): { header: Header; body: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 8 || view.getUint32(0, true) !== MAGIC) throw new Error('not an ALM1 file');
  const length = view.getUint32(4, true);
  return { header: JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length))), body: 8 + length };
}

/** Restores one array in stored units (multiply by `scale` for metres). */
export function column(bytes: Uint8Array, body: number, spec: ArraySpec): Int32Array {
  const { n } = spec;
  const size = SIZE[spec.type];
  const signed = LIMIT[spec.type][0] < 0;
  const base = body + spec.at;
  const out = new Int32Array(n);
  let sum = 0;
  const bias = spec.bias ?? 0;
  for (let i = 0; i < n; i++) {
    let v = bytes[base + i];
    if (size > 1) v |= bytes[base + n + i] << 8;
    if (size > 2) v |= (bytes[base + 2 * n + i] << 16) | (bytes[base + 3 * n + i] << 24);
    if (signed) v = (v >>> 1) ^ -(v & 1);
    if (spec.delta) v = sum = (sum + v) | 0;
    out[i] = v + bias;
  }
  return out;
}

export interface Decoded {
  header: Header;
  /** array in stored units */
  raw(name: string): Int32Array;
}

export function decode(bytes: Uint8Array): Decoded {
  const { header, body } = readHeader(bytes);
  return {
    header,
    raw(name) {
      const spec = header.arrays[name];
      if (!spec) throw new Error(`${header.kind}: no array ${name}`);
      return column(bytes, body, spec);
    },
  };
}
