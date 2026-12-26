/** `npm run data`: downloads what is missing, writes public/data and stats.json. */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encode, type Column } from '../shared/container.ts';
import { ORIGIN, unproject } from '../shared/projection.ts';
import { AREA_CLASSES, type AreaClass, areaClass, LINE_CLASSES, lineClass, ROAD_CLASSES } from './classes.ts';
import { BBOX, OSM_URL, TERRAIN } from './config.ts';
import { cached, md5 } from './download.ts';
import { drape } from './drape.ts';
import { area, centroid, inside, type Ring, simplify } from './geometry.ts';
import { Estimator, fromLevels, parseHeight, parseLevels, type Sample, SOURCE, type Source, type Type, TYPES, typeOf } from './heights.ts';
import { extract, inBox } from './osm.ts';
import { loadTerrain } from './terrain.ts';

const root = resolve(import.meta.dirname, '..');
const cache = join(root, '.cache');
const out = join(root, 'public/data');
const TILE = 2000;

const started = performance.now();
const say = (text: string) => console.log(`${((performance.now() - started) / 1000).toFixed(1).padStart(6)} s  ${text}`);
const sizes: Record<string, number> = {};
function save(name: string, bytes: Uint8Array) {
  const path = join(out, `${name}.bin`);
  mkdirSync(dirname(path), { recursive: true });
  const packed = gzipSync(bytes, { level: 9 });
  packed.fill(0, 4, 8); // no modification time, so that the same data gives the same file
  writeFileSync(path, packed);
  sizes[name] = packed.length;
}

const pbf = await cached(OSM_URL, join(cache, 'osm/kazakhstan-latest.osm.pbf'));
const terrain = await loadTerrain(join(cache, 'terrain'));
say(`terrain ${terrain.cols} x ${terrain.rows}`);
const osm = extract(pbf);
say(`OpenStreetMap as of ${osm.timestamp?.toISOString()}: ${osm.buildings.length} buildings`);

for (const f of readdirSync(join(root, 'public'), { withFileTypes: true })) if (f.name === 'data') rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });

const inCity = (x: number, y: number) => osm.city.some((ring) => inside(ring, x, y));

// ---------------------------------------------------------------- buildings

interface Building {
  id: number;
  polygons: Ring[][];
  type: Type;
  height: number;
  source: Source;
  city: boolean;
  x: number;
  y: number;
}

const samples: Sample[] = [];
const drafts = osm.buildings.map((shape) => {
  const [ring] = shape.polygons[0];
  const [x, y] = centroid(ring);
  const size = shape.polygons.reduce((sum, [outer, ...holes]) => sum + holes.reduce((s, h) => s + area(h), area(outer)), 0);
  const type = typeOf(shape.tags);
  const levels = parseLevels(shape.tags['building:levels']);
  if (levels !== null) samples.push({ type, area: size, x, y, levels });
  return { shape, x, y, size, type, levels, height: parseHeight(shape.tags.height) };
});
const estimator = new Estimator(samples);
const buildings: Building[] = drafts.map(({ shape, x, y, size, type, levels, height }) => ({
  id: shape.relation ? -shape.id : shape.id,
  polygons: shape.polygons,
  type,
  height: height ?? (levels !== null ? fromLevels(levels) : estimator.height(type, size, x, y)),
  source: height !== null ? SOURCE.height : levels !== null ? SOURCE.levels : SOURCE.guess,
  city: inCity(x, y),
  x,
  y,
}));
say(`heights: ${buildings.filter((b) => b.source !== SOURCE.guess).length} known`);

const tiles = new Map<string, Building[]>();
for (const b of buildings) {
  const key = `${Math.floor(b.x / TILE)}_${Math.floor(b.y / TILE)}`;
  const list = tiles.get(key);
  if (list) list.push(b);
  else tiles.set(key, [b]);
}

const index: { key: string; x: number; y: number; n: number; corners: number; top: number; low: number; bytes: number }[] = [];
for (const [key, list] of tiles) {
  // OSM ids of neighbours are often consecutive, which keeps both id and position deltas short
  list.sort((a, b) => a.id - b.id);
  const [tx, ty] = key.split('_').map(Number);
  const [ox, oy] = [tx * TILE, ty * TILE];
  const c = { id: [] as number[], info: [] as number[], rings: [] as number[], corners: [] as number[], x: [] as number[], y: [] as number[], base: [] as number[], height: [] as number[] };
  let top = -Infinity;
  let low = Infinity;
  for (const b of list) {
    b.polygons.forEach((rings, part) => {
      let base = Infinity;
      for (const ring of rings) {
        c.corners.push(ring.length / 2);
        for (let i = 0; i < ring.length; i += 2) {
          c.x.push(Math.round((ring[i] - ox) * 10));
          c.y.push(Math.round((ring[i + 1] - oy) * 10));
          base = Math.min(base, terrain.at(ring[i], ring[i + 1]));
        }
      }
      c.id.push(b.id);
      c.info.push(b.source | (b.city ? 4 : 0) | (part ? 8 : 0) | (TYPES.indexOf(b.type) << 4));
      c.rings.push(rings.length);
      c.base.push(Math.round(base * 10));
      c.height.push(Math.round(b.height * 10));
      top = Math.max(top, base + b.height);
      low = Math.min(low, base);
    });
  }
  const columns: Record<string, Column> = {
    id: { type: 'i32', values: c.id, delta: true },
    info: { type: 'u8', values: c.info },
    rings: { type: 'u8', values: c.rings },
    corners: { type: 'u16', values: c.corners },
    x: { type: 'i16', values: c.x, delta: true, scale: 0.1 },
    y: { type: 'i16', values: c.y, delta: true, scale: 0.1 },
    base: { type: 'i16', values: c.base, delta: true, scale: 0.1, bias: Math.floor(low * 10) },
    height: { type: 'u16', values: c.height, scale: 0.1 },
  };
  save(`buildings/${key}`, encode('buildings', { origin: [ox, oy], size: TILE, types: TYPES }, columns));
  index.push({ key, x: ox, y: oy, n: list.length, corners: c.x.length, top: Math.ceil(top), low: Math.floor(low), bytes: sizes[`buildings/${key}`] });
}
index.sort((a, b) => Math.hypot(a.x + TILE / 2, a.y + TILE / 2) - Math.hypot(b.x + TILE / 2, b.y + TILE / 2));
say(`${index.length} building tiles, ${(index.reduce((s, t) => s + t.bytes, 0) / 1e6).toFixed(2)} MB`);

// ---------------------------------------------------------------- lines

const km: Record<string, { all: number; city: number }> = {};
const line = { class: [] as number[], lanes: [] as number[], flags: [] as number[], points: [] as number[], x: [] as number[], y: [] as number[] };
const drawn = osm.lines.flatMap((l) => {
  const kind = lineClass(l.tags);
  return kind ? [{ ...l, kind }] : [];
});
drawn.sort((a, b) => LINE_CLASSES.indexOf(a.kind) - LINE_CLASSES.indexOf(b.kind) || a.id - b.id);
for (const l of drawn) {
  const sum = (km[l.kind] ??= { all: 0, city: 0 });
  for (let i = 2; i < l.points.length; i += 2) {
    const [ax, ay, bx, by] = [l.points[i - 2], l.points[i - 1], l.points[i], l.points[i + 1]];
    const length = Math.hypot(bx - ax, by - ay) / 1000;
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    const city = inCity(mx, my);
    if (city) sum.city += length;
    if (city || inBox(...unproject(mx, my))) sum.all += length;
  }
  const points = simplify(l.points, 0.6);
  line.class.push(LINE_CLASSES.indexOf(l.kind));
  line.lanes.push(Math.min(Number.parseInt(l.tags.lanes ?? '0', 10) || 0, 12));
  line.flags.push((l.tags.bridge && l.tags.bridge !== 'no' ? 1 : 0) | (l.tags.tunnel && l.tags.tunnel !== 'no' ? 2 : 0) | (l.tags.oneway === 'yes' ? 4 : 0));
  line.points.push(points.length / 2);
  for (let i = 0; i < points.length; i += 2) {
    line.x.push(Math.round(points[i] * 10));
    line.y.push(Math.round(points[i + 1] * 10));
  }
}
save(
  'lines',
  encode('lines', { classes: LINE_CLASSES }, {
    class: { type: 'u8', values: line.class },
    lanes: { type: 'u8', values: line.lanes },
    flags: { type: 'u8', values: line.flags },
    points: { type: 'u16', values: line.points },
    x: { type: 'i32', values: line.x, delta: true, scale: 0.1 },
    y: { type: 'i32', values: line.y, delta: true, scale: 0.1 },
  }),
);
say(`${drawn.length} lines, ${(sizes.lines / 1e6).toFixed(2)} MB`);

// ---------------------------------------------------------------- areas

const LAWN = 300; // m2, smaller greens are left out
const byClass = Object.fromEntries(AREA_CLASSES.map((c) => [c, [] as Ring[][]])) as Record<AreaClass, Ring[][]>;
for (const shape of osm.areas) {
  const kind = areaClass(shape.tags);
  if (!kind) continue;
  for (const rings of shape.polygons) if (kind === 'water' || area(rings[0]) >= LAWN) byClass[kind].push(rings);
}
const mesh = { x: [] as number[], y: [] as number[], index: [] as number[] };
const ranges: Record<string, [number, number]> = {};
const km2: Record<string, number> = {};
for (const kind of AREA_CLASSES) {
  const { points, index: tri } = drape(byClass[kind], terrain);
  const first = mesh.x.length;
  const start = mesh.index.length;
  for (let i = 0; i < points.length; i += 2) {
    mesh.x.push(points[i]);
    mesh.y.push(points[i + 1]);
  }
  for (const i of tri) mesh.index.push(first + i);
  ranges[kind] = [start / 3, tri.length / 3];
  km2[kind] = Number((byClass[kind].reduce((s, [o, ...h]) => s + h.reduce((q, r) => q + area(r), area(o)), 0) / 1e6).toFixed(2));
}
save(
  'areas',
  encode('areas', { ranges }, {
    x: { type: 'i32', values: mesh.x, delta: true, scale: 0.1 },
    y: { type: 'i32', values: mesh.y, delta: true, scale: 0.1 },
    index: { type: 'i32', values: mesh.index, delta: true },
  }),
);
say(`areas: ${mesh.index.length / 3} triangles, ${(sizes.areas / 1e6).toFixed(2)} MB, km2 ${JSON.stringify(km2)}`);

// ---------------------------------------------------------------- terrain

{
  // each value is stored as the difference from the plane through its three neighbours
  const { cols, rows, z } = terrain;
  const dm = Int32Array.from(z, (v) => Math.round(v * 10));
  const values = new Int32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      values[k] = dm[k] - (i && j ? dm[k - 1] + dm[k - cols] - dm[k - cols - 1] : i ? dm[k - 1] : j ? dm[k - cols] : 0);
    }
  }
  save('terrain', encode('terrain', { origin: [TERRAIN.west, TERRAIN.south], step: TERRAIN.step, cols, rows, predictor: 'plane' }, { z: { type: 'i16', values, scale: 0.1 } }));
}
say(`terrain ${(sizes.terrain / 1e6).toFixed(2)} MB`);

// ---------------------------------------------------------------- numbers

const count = (list: Building[]) => ({
  buildings: list.length,
  heightTag: list.filter((b) => b.source === SOURCE.height).length,
  levelsTag: list.filter((b) => b.source === SOURCE.levels).length,
  guessed: list.filter((b) => b.source === SOURCE.guess).length,
});
const addressed = osm.buildings.filter((b) => b.tags['addr:housenumber']);
const addressOf = (t: Record<string, string>) => {
  const street = t['addr:street'] ?? t['addr:place'] ?? t['addr:suburb'];
  return street && t['addr:housenumber'] ? `${street}|${t['addr:housenumber']}` : null;
};
const unique = new Set([...osm.buildings.map((b) => addressOf(b.tags)), ...osm.places.filter((p) => inBox(...unproject(p.x, p.y)) || inCity(p.x, p.y)).map((p) => addressOf(p.tags))].filter((a) => a !== null));
const round = (n: number) => Math.floor(n * 10) / 10;
const roads = (which: 'all' | 'city') => round(ROAD_CLASSES.reduce((s, c) => s + (km[c]?.[which] ?? 0), 0));

const stats = {
  data: { source: OSM_URL, timestamp: osm.timestamp?.toISOString(), md5: await md5(pbf) },
  origin: ORIGIN,
  bbox: BBOX,
  city: { ...count(buildings.filter((b) => b.city)), roadKm: roads('city'), serviceKm: round(km.service?.city ?? 0) },
  map: { ...count(buildings), roadKm: roads('all'), serviceKm: round(km.service?.all ?? 0) },
  addresses: { buildingsWithHouseNumber: addressed.length, uniqueStreetAndNumber: unique.size },
  guess: { ...estimator.check(samples), table: estimator.table() },
  roadKmByClass: Object.fromEntries(Object.entries(km).map(([k, v]) => [k, { map: round(v.all), city: round(v.city) }])),
  areasKm2: km2,
  dropped: osm.dropped,
  bytes: { buildings: index.reduce((s, t) => s + t.bytes, 0), lines: sizes.lines, areas: sizes.areas, terrain: sizes.terrain },
};
writeFileSync(join(root, 'stats.json'), `${JSON.stringify(stats, null, 2)}\n`);
writeFileSync(join(out, 'index.json'), JSON.stringify({ timestamp: stats.data.timestamp, origin: ORIGIN, tile: TILE, tiles: index }));
say(`done: ${JSON.stringify(stats.city)}`);
