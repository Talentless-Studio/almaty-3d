/**
 * `npm run data`: downloads what is missing and writes
 *   public/data  what the browser loads,
 *   data         the finer terrain, lines and areas for Blender,
 *   stats.json   the numbers quoted in the README.
 * With --street it writes only public/data/street and rides.json.
 */
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encode, type Column } from '../shared/container.ts';
import { ORIGIN, unproject } from '../shared/projection.ts';
import { type Addressed, buildStreets } from './addresses.ts';
import { AREA_CLASSES, type AreaClass, areaClass, LINE_CLASSES, type LineClass, lineClass, ROAD_CLASSES } from './classes.ts';
import { colour565, roofShape, wallMaterial } from './colours.ts';
import { BBOX, GROUND, OSM_URL, TERRAIN } from './config.ts';
import { cached, md5 } from './download.ts';
import { drape } from './drape.ts';
import { area, centroid, inside, type Ring, simplify } from './geometry.ts';
import { buildGrounds } from './grounds.ts';
import { Estimator, fromLevels, parseHeight, parseLevels, type Sample, SOURCE, type Source, type Type, TYPES, typeOf } from './heights.ts';
import { extract, inBox } from './osm.ts';
import type { Tags } from './pbf.ts';
import { buildRides, buildStreetTiles, countSpots, type Sign } from './streets.ts';
import { loadTerrain, type Terrain } from './terrain.ts';

const root = resolve(import.meta.dirname, '..');
const cache = join(root, '.cache');
// written next to the old files and swapped in at the end, so a reader never meets a half-built folder
const FINAL = { web: join(root, 'public/data'), blender: join(root, 'data') };
const FRESH = { web: join(root, 'public/.data-new'), blender: join(root, '.data-new') };
const TILE = 2000;

const started = performance.now();
const say = (text: string) => console.log(`${((performance.now() - started) / 1000).toFixed(1).padStart(6)} s  ${text}`);
const sizes: Record<string, number> = {};
function save(name: string, bytes: Uint8Array, where: keyof typeof FRESH = 'web') {
  const path = join(FRESH[where], `${name}.bin`);
  mkdirSync(dirname(path), { recursive: true });
  const packed = gzipSync(bytes, { level: 9 });
  packed.fill(0, 4, 8); // no modification time, so that the same data gives the same file
  writeFileSync(path, packed);
  sizes[name] = packed.length;
}

const pbf = await cached(OSM_URL, join(cache, 'osm/kazakhstan-latest.osm.pbf'));
const terrain = await loadTerrain(join(cache, 'terrain'), TERRAIN);
const ground = await loadTerrain(join(cache, 'terrain'), GROUND);
say(`terrain ${terrain.cols} x ${terrain.rows}`);
const osm = extract(pbf);
say(`OpenStreetMap as of ${osm.timestamp?.toISOString()}: ${osm.buildings.length} buildings`);

for (const dir of Object.values(FRESH)) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

const inCity = (x: number, y: number) => osm.city.some((ring) => inside(ring, x, y));

// ---------------------------------------------------------------- buildings

interface Building {
  id: number;
  tags: Tags;
  /** the outline, or the parts that somebody has drawn with heights of their own; the largest first */
  shapes: { rings: Ring[]; height: number; raise: number; tags: Tags }[];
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

const PARTS = 200; // m, cells to find them by
const parts = new Map<string, { rings: Ring[]; tags: Tags; x: number; y: number }[]>();
for (const { tags, polygons } of osm.parts) {
  for (const rings of polygons) {
    const [x, y] = centroid(rings[0]);
    const key = `${Math.floor(x / PARTS)}/${Math.floor(y / PARTS)}`;
    parts.set(key, [...(parts.get(key) ?? []), { rings, tags, x, y }]);
  }
}
/** A tower on a podium is drawn in OpenStreetMap as parts of one building. Parts that cover most of the outline replace it, otherwise the taller ones stand on it. */
function shapesOf(polygons: Ring[][], tags: Tags, height: number, size: number): Building['shapes'] {
  const whole = polygons.map((rings) => ({ rings, height, raise: 0, tags }));
  const found: Building['shapes'] = [];
  for (const [outer] of polygons) {
    const [xs, ys] = [0, 1].map((o) => outer.filter((_, i) => i % 2 === o));
    for (let i = Math.floor(Math.min(...xs) / PARTS); i <= Math.floor(Math.max(...xs) / PARTS); i++) {
      for (let j = Math.floor(Math.min(...ys) / PARTS); j <= Math.floor(Math.max(...ys) / PARTS); j++) {
        for (const p of parts.get(`${i}/${j}`) ?? []) {
          if (p.tags['building:part'] === 'roof' || !inside(outer, p.x, p.y)) continue;
          const levels = parseLevels(p.tags['building:levels']);
          const low = Number.parseFloat(p.tags.min_height ?? '') || (Number.parseFloat(p.tags['building:min_level'] ?? '') || 0) * 3;
          const high = parseHeight(p.tags.height) ?? (levels !== null ? fromLevels(levels) : height);
          if (high - low >= 1.5) found.push({ rings: p.rings, height: high, raise: low, tags: { ...tags, ...p.tags } });
        }
      }
    }
  }
  const covered = found.filter((p) => p.raise < 4).reduce((s, p) => s + area(p.rings[0]), 0);
  const list = found.length && covered > size * 0.6 ? found : [...whole, ...found.filter((p) => p.height > height + 1.5)];
  return list.sort((a, b) => area(b.rings[0]) - area(a.rings[0]) || b.height - a.height);
}

const buildings: Building[] = drafts.map(({ shape, x, y, size, type, levels, height: tagged }) => {
  const height = tagged ?? (levels !== null ? fromLevels(levels) : estimator.height(type, size, x, y));
  return {
    id: shape.relation ? -shape.id : shape.id,
    tags: shape.tags,
    shapes: shapesOf(shape.polygons, shape.tags, height, size),
    type,
    height,
    source: tagged !== null ? SOURCE.height : levels !== null ? SOURCE.levels : SOURCE.guess,
    city: inCity(x, y),
    x,
    y,
  };
});
say(`heights: ${buildings.filter((b) => b.source !== SOURCE.guess).length} known`);

const tiles = new Map<string, Building[]>();
for (const b of buildings) {
  const key = `${Math.floor(b.x / TILE)}_${Math.floor(b.y / TILE)}`;
  const list = tiles.get(key);
  if (list) list.push(b);
  else tiles.set(key, [b]);
}

// tiles are numbered from the centre outwards, the address index points at them by number
const order = [...tiles].sort(([a], [b]) => {
  const far = (key: string) => Math.hypot(...key.split('_').map((v) => (Number(v) + 0.5) * TILE));
  return far(a) - far(b);
});
const index: { key: string; x: number; y: number; n: number; top: number; low: number; bytes: number }[] = [];
const addressed: Addressed[] = [];
const pois: { names: [string, string, string]; tile: number; slot: number; volume: number }[] = [];
const signs: Sign[] = [];
for (const [key, list] of order) {
  // OSM ids of neighbours are often consecutive, which keeps both id and position deltas short
  list.sort((a, b) => a.id - b.id);
  const [tx, ty] = key.split('_').map(Number);
  const [ox, oy] = [tx * TILE, ty * TILE];
  const c = { id: [] as number[], info: [] as number[], rings: [] as number[], corners: [] as number[], x: [] as number[], y: [] as number[], base: [] as number[], height: [] as number[], raise: [] as number[], wall: [] as number[], roof: [] as number[], shape: [] as number[] };
  let top = -Infinity;
  let low = Infinity;
  for (const b of list) {
    const place = { tile: index.length, slot: c.id.length };
    if (b.tags['addr:housenumber']) addressed.push({ tags: b.tags, x: b.x, y: b.y, ...place });
    if (b.tags.name) pois.push({ names: [b.tags['name:ru'] ?? b.tags.name, b.tags['name:kk'] ?? b.tags.name, b.tags['name:en'] ?? ''], volume: b.height * area(b.shapes[0].rings[0]), ...place });
    if (b.tags.name) signs.push({ tile: key, slot: place.slot, tags: b.tags });
    b.shapes.forEach(({ rings, height, raise, tags }, part) => {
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
      c.height.push(Math.round((height - raise) * 10));
      c.raise.push(Math.round(raise * 10));
      c.wall.push(colour565(tags['building:colour']));
      c.roof.push(colour565(tags['roof:colour']));
      c.shape.push(roofShape(tags['roof:shape']) | (wallMaterial(tags['building:material'] ?? tags['building:facade:material']) << 3));
      top = Math.max(top, base + height);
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
    // what is known of its looks, 0 for most: how high its foot hangs, colours (RGB565), shape of the roof and material (3 bits each)
    raise: { type: 'u16', values: c.raise, scale: 0.1 },
    wall: { type: 'u16', values: c.wall },
    roof: { type: 'u16', values: c.roof },
    shape: { type: 'u8', values: c.shape },
  };
  save(`buildings/${key}`, encode('buildings', { origin: [ox, oy], size: TILE, types: TYPES }, columns));
  index.push({ key, x: ox, y: oy, n: c.id.length, top: Math.ceil(top), low: Math.floor(low), bytes: sizes[`buildings/${key}`] });
}
say(`${index.length} building tiles, ${(index.reduce((s, t) => s + t.bytes, 0) / 1e6).toFixed(2)} MB`);

// ---------------------------------------------------------------- what a pedestrian sees

const streetTiles = buildStreetTiles(osm.lines, osm.areas, osm.spots, signs);
for (const [key, bytes] of streetTiles) save(`street/${key}`, bytes);
const streetBytes = [...streetTiles.keys()].reduce((s, key) => s + sizes[`street/${key}`], 0);
const rides = buildRides(osm.lines, osm.spots, osm.places, (x, y) => terrain.at(x, y));
writeFileSync(join(FRESH.web, 'rides.json'), JSON.stringify(rides));
say(`${streetTiles.size} street tiles, ${(streetBytes / 1e6).toFixed(2)} MB, the largest ${(Math.max(...[...streetTiles.keys()].map((key) => sizes[`street/${key}`])) / 1e3).toFixed(0)} KB; ${rides.lifts.length} lifts, ${rides.runs.length} ski runs, ${rides.metro.length} metro stations`);
if (process.argv.includes('--street')) {
  // half a minute shorter: everything else stays as it is
  rmSync(join(FINAL.web, 'street'), { recursive: true, force: true });
  for (const name of ['street', 'rides.json']) renameSync(join(FRESH.web, name), join(FINAL.web, name));
  for (const dir of Object.values(FRESH)) rmSync(dir, { recursive: true });
  process.exit();
}

// ---------------------------------------------------------------- lines

const km: Record<string, { all: number; city: number }> = {};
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
}

/** `tolerance` in metres, `unit` in metres per stored step. */
function packLines(kinds: readonly LineClass[], tolerance: number, unit: number): Uint8Array {
  const c = { class: [] as number[], lanes: [] as number[], flags: [] as number[], points: [] as number[], x: [] as number[], y: [] as number[] };
  for (const l of drawn) {
    if (!kinds.includes(l.kind)) continue;
    const { tags } = l;
    const points = simplify(l.points, tolerance);
    c.class.push(LINE_CLASSES.indexOf(l.kind));
    c.lanes.push(Math.min(Number.parseInt(tags.lanes ?? '0', 10) || 0, 12));
    c.flags.push((tags.bridge && tags.bridge !== 'no' ? 1 : 0) | (tags.tunnel && tags.tunnel !== 'no' ? 2 : 0) | (tags.oneway === 'yes' || l.kind === 'motorway' ? 4 : 0));
    c.points.push(points.length / 2);
    for (let i = 0; i < points.length; i += 2) {
      c.x.push(Math.round(points[i] / unit));
      c.y.push(Math.round(points[i + 1] / unit));
    }
  }
  return encode('lines', { classes: LINE_CLASSES }, {
    class: { type: 'u8', values: c.class },
    lanes: { type: 'u8', values: c.lanes },
    flags: { type: 'u8', values: c.flags },
    points: { type: 'u16', values: c.points },
    x: { type: 'i32', values: c.x, delta: true, scale: unit },
    y: { type: 'i32', values: c.y, delta: true, scale: unit },
  });
}
save('lines', packLines(LINE_CLASSES, 0.6, 0.1), 'blender');
save('roads-main', packLines(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'rail', 'aerialway', 'river', 'canal'], 1, 0.5));
save('roads-street', packLines(['street', 'pedestrian', 'stream'], 1.2, 0.5));
save('roads-service', packLines(['service'], 1.2, 0.5));
say(`${drawn.length} lines, ${(sizes.lines / 1e6).toFixed(2)} MB; for the browser ${['main', 'street', 'service'].map((n) => `${n} ${(sizes[`roads-${n}`] / 1e3).toFixed(0)} KB`).join(', ')}`);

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
  'blender',
);
{
  // the browser paints areas into a texture, so it gets plain outlines
  const smallest: Record<AreaClass, number> = { water: 150, park: 500, wood: 1500, grass: 3000, cemetery: 0 };
  const c = { class: [] as number[], rings: [] as number[], corners: [] as number[], x: [] as number[], y: [] as number[] };
  for (const kind of AREA_CLASSES) {
    for (const polygon of byClass[kind]) {
      if (area(polygon[0]) < smallest[kind]) continue;
      const rings = polygon.map((r) => simplify([...r, r[0], r[1]], 2).slice(0, -2)).filter((r, i) => r.length >= 6 && (i === 0 || Math.abs(area(r)) > 100));
      if (!rings.length || rings[0].length < 6) continue;
      c.class.push(AREA_CLASSES.indexOf(kind));
      c.rings.push(Math.min(rings.length, 255));
      for (const ring of rings.slice(0, 255)) {
        c.corners.push(ring.length / 2);
        for (let i = 0; i < ring.length; i += 2) {
          c.x.push(ring[i]);
          c.y.push(ring[i + 1]);
        }
      }
    }
  }
  // ski runs are lanes in the woods: a piece for every straight part, a little longer than it is
  for (const { points, lit } of rides.runs) {
    const p = simplify(points, 3);
    for (let i = 2; i < p.length; i += 2) {
      const [ax, ay, bx, by] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      const d = Math.hypot(bx - ax, by - ay);
      const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
      c.class.push(AREA_CLASSES.length + Number(lit));
      c.rings.push(1);
      c.corners.push(4);
      for (const [x, y, along, side] of [[ax, ay, -6, 1], [ax, ay, -6, -1], [bx, by, 6, -1], [bx, by, 6, 1]]) {
        c.x.push(x + ux * along - uy * side * 16);
        c.y.push(y + uy * along + ux * side * 16);
      }
    }
  }
  save(
    'land',
    encode('land', { classes: [...AREA_CLASSES, 'run', 'lit run'] }, {
      class: { type: 'u8', values: c.class },
      rings: { type: 'u8', values: c.rings },
      corners: { type: 'u16', values: c.corners },
      x: { type: 'i32', values: c.x, delta: true, scale: 1 },
      y: { type: 'i32', values: c.y, delta: true, scale: 1 },
    }),
  );
}
say(`areas: ${mesh.index.length / 3} triangles, ${(sizes.areas / 1e6).toFixed(2)} MB, km2 ${JSON.stringify(km2)}`);

// ---------------------------------------------------------------- terrain

/** Each value is stored as the difference from the plane through its three neighbours; a double running sum restores it. */
function packTerrain({ west, south, step, cols, rows, z }: Terrain, unit: number): Uint8Array {
  const q = Int32Array.from(z, (v) => Math.round(v / unit));
  const values = new Int32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      values[k] = q[k] - (i && j ? q[k - 1] + q[k - cols] - q[k - cols - 1] : i ? q[k - 1] : j ? q[k - cols] : 0);
    }
  }
  return encode('terrain', { origin: [west, south], step, cols, rows, predictor: 'plane' }, { z: { type: 'i16', values, scale: unit } });
}
save('terrain', packTerrain(terrain, 0.1), 'blender');
save('ground', packTerrain(ground, 0.5));
say(`terrain ${(sizes.terrain / 1e6).toFixed(2)} MB, for the browser ${(sizes.ground / 1e3).toFixed(0)} KB`);

// ---------------------------------------------------------------- search

const streets = buildStreets(osm.lines, addressed, osm.places, osm.districts, inCity);
const grounds = buildGrounds(osm.areas, buildings.filter((b) => b.tags.name), streets);
pois.sort((a, b) => b.volume - a.volume);
{
  const c = { count: [] as number[], tile: [] as number[], slot: [] as number[] };
  const numbers: string[] = [];
  for (const s of streets) {
    c.count.push(s.numbers.length);
    for (const n of s.numbers) {
      numbers.push(n.text.replace(/\|/g, '/'));
      c.tile.push(n.tile);
      c.slot.push(n.slot);
    }
  }
  const places = [...new Set(streets.flatMap((s) => (s.place ? [s.place.join('|')] : [])))];
  const table = streets.map((s) => [s.ru, s.kk === s.ru ? '' : s.kk, s.en, s.old.join(';'), Math.round(s.x), Math.round(s.y), s.place ? places.indexOf(s.place.join('|')) : -1, Number(s.outside), ...(s.also.length ? [s.also.join(';')] : [])]);
  save(
    'addresses',
    encode('addresses', { streets: table, places: places.map((p) => p.split('|')), numbers: numbers.join('|'), pois: pois.map((p) => [...p.names, p.tile, p.slot]), grounds: grounds.map((g) => [g.ru, g.kk === g.ru ? '' : g.kk, g.en, Math.round(g.x), Math.round(g.y), g.id, Math.round(g.hectares * 10) / 10, g.old.join(';'), g.also.join(';')]) }, {
      count: { type: 'u16', values: c.count },
      tile: { type: 'i16', values: c.tile, delta: true },
      slot: { type: 'i16', values: c.slot, delta: true },
    }),
  );
  say(`${streets.length} streets, ${numbers.length} addresses, ${pois.length} named buildings, ${grounds.length} parks, estates and other areas, ${(sizes.addresses / 1e3).toFixed(0)} KB`);
}

// ---------------------------------------------------------------- numbers

const count = (list: Building[]) => ({
  buildings: list.length,
  heightTag: list.filter((b) => b.source === SOURCE.height).length,
  levelsTag: list.filter((b) => b.source === SOURCE.levels).length,
  guessed: list.filter((b) => b.source === SOURCE.guess).length,
});
const round = (n: number) => Math.floor(n * 10) / 10;
const roads = (which: 'all' | 'city') => round(ROAD_CLASSES.reduce((s, c) => s + (km[c]?.[which] ?? 0), 0));

const stats = {
  data: { source: OSM_URL, timestamp: osm.timestamp?.toISOString(), md5: await md5(pbf) },
  origin: ORIGIN,
  bbox: BBOX,
  city: { ...count(buildings.filter((b) => b.city)), roadKm: roads('city'), serviceKm: round(km.service?.city ?? 0) },
  map: { ...count(buildings), roadKm: roads('all'), serviceKm: round(km.service?.all ?? 0) },
  addresses: {
    buildingsWithHouseNumber: { map: addressed.length, city: addressed.filter((b) => inCity(b.x, b.y)).length },
    searchable: streets.reduce((s, g) => s + g.numbers.length, 0),
    streets: streets.length,
    streetsWithFormerNames: streets.filter((s) => s.old.length).length,
    streetsWithOtherNames: streets.filter((s) => s.also.length).length,
    namedBuildings: pois.length,
    namedAreas: grounds.length,
  },
  guess: { ...estimator.check(samples), table: estimator.table() },
  street: { tiles: streetTiles.size, lifts: rides.lifts.length, metroStations: rides.metro.length, things: countSpots(osm.spots) },
  roadKmByClass: Object.fromEntries(Object.entries(km).map(([k, v]) => [k, { map: round(v.all), city: round(v.city) }])),
  areasKm2: km2,
  dropped: osm.dropped,
  bytes: {
    browser: Object.fromEntries([['buildings', index.reduce((s, t) => s + t.bytes, 0)], ['street', streetBytes], ...['ground', 'land', 'roads-main', 'roads-street', 'roads-service', 'addresses'].map((n) => [n, sizes[n]])]),
    blender: { terrain: sizes.terrain, lines: sizes.lines, areas: sizes.areas },
  },
};
writeFileSync(join(root, 'stats.json'), `${JSON.stringify(stats, null, 2)}\n`);
writeFileSync(
  join(FRESH.web, 'index.json'),
  JSON.stringify({ timestamp: stats.data.timestamp, origin: ORIGIN, tile: TILE, city: { buildings: stats.city.buildings, guessed: stats.city.guessed }, map: { buildings: stats.map.buildings, guessed: stats.map.guessed }, tiles: index, streets: [...streetTiles.keys()] }),
);
for (const where of ['web', 'blender'] as const) {
  if (existsSync(FINAL[where])) rmSync(FINAL[where], { recursive: true });
  renameSync(FRESH[where], FINAL[where]);
}
say(`done: ${JSON.stringify(stats.city)}`);
