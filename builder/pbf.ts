/**
 * A reader for .osm.pbf, only what this project needs: nodes, ways, relations with tags.
 * https://wiki.openstreetmap.org/wiki/PBF_Format
 */
import { closeSync, openSync, readSync, fstatSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export type Tags = Record<string, string>;

export interface Handler {
  /** lat and lon in units of 1e-7 degree; tags only when the node has any */
  node(id: number, lat: number, lon: number, tags: Tags | null): void;
  way(id: number, refs: Float64Array, tags: () => Tags): void;
  relation(id: number, members: Member[], tags: () => Tags): void;
}

export interface Member {
  type: 'node' | 'way' | 'relation';
  ref: number;
  role: string;
}

class Reader {
  b: Uint8Array;
  p: number;
  end: number;
  constructor(b: Uint8Array, p = 0, end = b.length) {
    this.b = b;
    this.p = p;
    this.end = end;
  }
  /** unsigned varint, exact up to 2^53 */
  varint(): number {
    const b = this.b;
    let c = b[this.p++];
    if (c < 128) return c;
    let v = c & 127;
    c = b[this.p++];
    v |= (c & 127) << 7;
    if (c < 128) return v;
    c = b[this.p++];
    v |= (c & 127) << 14;
    if (c < 128) return v;
    c = b[this.p++];
    v |= (c & 127) << 21;
    if (c < 128) return v;
    let m = 2 ** 28;
    do {
      c = b[this.p++];
      v += (c & 127) * m;
      m *= 128;
    } while (c >= 128);
    return v;
  }
  /** zigzag varint */
  signed(): number {
    const v = this.varint();
    return v % 2 ? -(v + 1) / 2 : v / 2;
  }
  /** a length-delimited field as a reader over the same buffer */
  sub(): Reader {
    const n = this.varint();
    const r = new Reader(this.b, this.p, this.p + n);
    this.p += n;
    return r;
  }
  bytes(): Uint8Array {
    const n = this.varint();
    this.p += n;
    return this.b.subarray(this.p - n, this.p);
  }
  skip(wire: number): void {
    if (wire === 0) this.varint();
    else if (wire === 2) this.bytes(); // not `p += varint()`: that reads p before varint moves it
    else if (wire === 5) this.p += 4;
    else if (wire === 1) this.p += 8;
    else throw new Error(`wire type ${wire}`);
  }
}

const text = new TextDecoder();

function inflate(blob: Uint8Array): Uint8Array {
  const r = new Reader(blob);
  while (r.p < r.end) {
    const key = r.varint();
    if (key >> 3 === 1) return r.bytes();
    if (key >> 3 === 3) return inflateSync(r.bytes());
    r.skip(key & 7);
  }
  throw new Error('blob without raw or zlib data');
}

/** Reads the whole file, returns the time of the data (from the replication header). */
export function readPbf(path: string, handler: Handler): { timestamp: Date | null } {
  const fd = openSync(path, 'r');
  let timestamp: Date | null = null;
  try {
    const { size } = fstatSync(fd);
    const read = (at: number, n: number) => {
      const buf = new Uint8Array(n);
      if (readSync(fd, buf, 0, n, at) !== n) throw new Error('unexpected end of file');
      return buf;
    };
    let at = 0;
    while (at < size) {
      const head = read(at, 4);
      const headLength = new DataView(head.buffer).getUint32(0);
      const h = new Reader(read(at + 4, headLength));
      let type = '';
      let length = 0;
      while (h.p < h.end) {
        const key = h.varint();
        if (key >> 3 === 1) type = text.decode(h.bytes());
        else if (key >> 3 === 3) length = h.varint();
        else h.skip(key & 7);
      }
      const data = inflate(read(at + 4 + headLength, length));
      at += 4 + headLength + length;
      if (type === 'OSMData') block(data, handler);
      else if (type === 'OSMHeader') {
        const r = new Reader(data);
        while (r.p < r.end) {
          const key = r.varint();
          if (key >> 3 === 32) timestamp = new Date(r.varint() * 1000);
          else r.skip(key & 7);
        }
      }
    }
  } finally {
    closeSync(fd);
  }
  return { timestamp };
}

function block(data: Uint8Array, handler: Handler): void {
  const r = new Reader(data);
  const raw: Uint8Array[] = [];
  const cache: string[] = [];
  const groups: Reader[] = [];
  let granularity = 100;
  let latOffset = 0;
  let lonOffset = 0;
  while (r.p < r.end) {
    const key = r.varint();
    switch (key >> 3) {
      case 1: {
        const s = r.sub();
        while (s.p < s.end) {
          s.varint();
          raw.push(s.bytes());
        }
        break;
      }
      case 2:
        groups.push(r.sub());
        break;
      case 17:
        granularity = r.varint();
        break;
      case 19:
        latOffset = r.varint();
        break;
      case 20:
        lonOffset = r.varint();
        break;
      default:
        r.skip(key & 7);
    }
  }
  if (latOffset || lonOffset) throw new Error('offsets are not supported');
  const unit = granularity / 100;
  const str = (i: number) => (cache[i] ??= text.decode(raw[i]));
  const packed = (s: Reader) => {
    const out: number[] = [];
    while (s.p < s.end) out.push(s.varint());
    return out;
  };
  const tagsOf = (keys: Reader | null, vals: Reader | null): Tags => {
    const tags: Tags = {};
    if (!keys || !vals) return tags;
    const k = packed(keys);
    const v = packed(vals);
    for (let i = 0; i < k.length; i++) tags[str(k[i])] = str(v[i]);
    return tags;
  };

  for (const g of groups) {
    while (g.p < g.end) {
      const key = g.varint();
      const field = key >> 3;
      if (field === 2) dense(g.sub());
      else if (field === 3) way(g.sub());
      else if (field === 4) relation(g.sub());
      else if (field === 1) throw new Error('plain nodes are not supported');
      else g.skip(key & 7);
    }
  }

  function dense(d: Reader): void {
    let ids: Reader | null = null;
    let lats: Reader | null = null;
    let lons: Reader | null = null;
    let kv: Reader | null = null;
    while (d.p < d.end) {
      const key = d.varint();
      const field = key >> 3;
      if (field === 1) ids = d.sub();
      else if (field === 8) lats = d.sub();
      else if (field === 9) lons = d.sub();
      else if (field === 10) kv = d.sub();
      else d.skip(key & 7);
    }
    if (!ids || !lats || !lons) return;
    let id = 0;
    let lat = 0;
    let lon = 0;
    while (ids.p < ids.end) {
      id += ids.signed();
      lat += lats.signed();
      lon += lons.signed();
      let tags: Tags | null = null;
      if (kv && kv.p < kv.end) {
        for (let k = kv.varint(); k !== 0; k = kv.varint()) (tags ??= {})[str(k)] = str(kv.varint());
      }
      handler.node(id, lat * unit, lon * unit, tags);
    }
  }

  function way(w: Reader): void {
    let id = 0;
    let keys: Reader | null = null;
    let vals: Reader | null = null;
    let refs: Reader | null = null;
    while (w.p < w.end) {
      const key = w.varint();
      const field = key >> 3;
      if (field === 1) id = w.varint();
      else if (field === 2) keys = w.sub();
      else if (field === 3) vals = w.sub();
      else if (field === 8) refs = w.sub();
      else w.skip(key & 7);
    }
    if (!refs) return;
    const list: number[] = [];
    let ref = 0;
    while (refs.p < refs.end) list.push((ref += refs.signed()));
    handler.way(id, Float64Array.from(list), () => tagsOf(keys, vals));
  }

  function relation(w: Reader): void {
    let id = 0;
    let keys: Reader | null = null;
    let vals: Reader | null = null;
    let roles: Reader | null = null;
    let refs: Reader | null = null;
    let types: Reader | null = null;
    while (w.p < w.end) {
      const key = w.varint();
      const field = key >> 3;
      if (field === 1) id = w.varint();
      else if (field === 2) keys = w.sub();
      else if (field === 3) vals = w.sub();
      else if (field === 8) roles = w.sub();
      else if (field === 9) refs = w.sub();
      else if (field === 10) types = w.sub();
      else w.skip(key & 7);
    }
    const members: Member[] = [];
    if (roles && refs && types) {
      let ref = 0;
      while (refs.p < refs.end) {
        ref += refs.signed();
        members.push({ ref, role: str(roles.varint()), type: (['node', 'way', 'relation'] as const)[types.varint()] });
      }
    }
    handler.relation(id, members, () => tagsOf(keys, vals));
  }
}
