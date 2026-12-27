/** Turns the .osm.pbf into buildings, lines and areas in local metres. */
import { BBOX, CITY, TERRAIN } from './config.ts';
import { area, inside, type Ring, tidy } from './geometry.ts';
import { type Member, readPbf, type Tags } from './pbf.ts';
import { project, unproject } from '../shared/projection.ts';

export interface Shape {
  /** OSM id; `relation` tells the two id spaces apart */
  id: number;
  relation: boolean;
  tags: Tags;
  /** outer rings counter-clockwise, each followed by its holes, clockwise */
  polygons: Ring[][];
}

export interface Line {
  id: number;
  tags: Tags;
  /** x, y, x, y… */
  points: number[];
  /** ids of the nodes behind the points: two roads meet where they share one */
  refs: number[];
}

export interface Place {
  id: number;
  tags: Tags;
  x: number;
  y: number;
}

export interface District {
  tags: Tags;
  rings: Ring[];
}

export interface Extract {
  timestamp: Date | null;
  city: Ring[];
  /** administrative districts of the city */
  districts: District[];
  buildings: Shape[];
  parts: Shape[];
  areas: Shape[];
  lines: Line[];
  places: Place[];
  /** what stands in the street: trees, benches, stops, doors, shops */
  spots: Place[];
  /** buildings of the map that could not be used: open or incomplete outlines, specks under 1 m², outlines that a relation repeats */
  dropped: { broken: number; tiny: number; outlineOfRelation: number };
}

const LINE_KEYS = ['highway', 'waterway', 'railway', 'aerialway', 'aeroway', 'barrier', 'piste:type'];
const AREA_KEYS = ['natural', 'leisure', 'landuse', 'water', 'amenity', 'waterway', 'aeroway', 'area:highway', 'place'];
const SPOT_KEYS = ['amenity', 'shop', 'tourism', 'historic', 'office', 'craft', 'healthcare', 'leisure', 'playground', 'highway', 'barrier', 'entrance', 'advertising', 'man_made', 'aerialway', 'power', 'emergency', 'beauty'];

export const inBox = (lon: number, lat: number) =>
  lat >= BBOX.south && lat <= BBOX.north && lon >= BBOX.west && lon <= BBOX.east;

/** Growable node store; ids arrive in ascending order, so lookup is a binary search. */
class Nodes {
  ids = new Float64Array(1 << 20);
  xy = new Float32Array(1 << 21);
  n = 0;
  /** one bit per id modulo 2^27: rejects almost every foreign node before the search */
  hint = new Uint8Array(1 << 24);
  add(id: number, x: number, y: number) {
    if (this.n === this.ids.length) {
      const ids = new Float64Array(this.n * 2);
      const xy = new Float32Array(this.n * 4);
      ids.set(this.ids);
      xy.set(this.xy);
      this.ids = ids;
      this.xy = xy;
    }
    this.ids[this.n] = id;
    this.xy[2 * this.n] = x;
    this.xy[2 * this.n + 1] = y;
    this.n++;
    const h = id % 134217728;
    this.hint[h >> 3] |= 1 << (h & 7);
  }
  find(id: number): number {
    const h = id % 134217728;
    if (!(this.hint[h >> 3] & (1 << (h & 7)))) return -1;
    let lo = 0;
    let hi = this.n - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const v = this.ids[mid];
      if (v === id) return mid;
      if (v < id) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }
}

export function extract(path: string): Extract {
  // Everything the terrain covers is kept, the box and the city boundary are applied at the end.
  const [west, south] = unproject(TERRAIN.west, TERRAIN.south);
  const [east, north] = unproject(TERRAIN.west + (TERRAIN.cols - 1) * TERRAIN.step, TERRAIN.south + (TERRAIN.rows - 1) * TERRAIN.step);
  const nodes = new Nodes();
  const ways = new Map<number, { refs: Float64Array; tags: Tags }>();
  const relations: { id: number; members: Member[]; tags: Tags }[] = [];
  const places: Place[] = [];
  const spots: Place[] = [];

  const { timestamp } = readPbf(path, {
    node(id, lat, lon, tags) {
      lat /= 1e7;
      lon /= 1e7;
      if (lat < south || lat > north || lon < west || lon > east) return;
      const [x, y] = project(lon, lat);
      nodes.add(id, x, y);
      if (!tags) return;
      if (tags['addr:housenumber'] || tags.place || tags.natural === 'peak' || tags.railway) places.push({ id, tags, x, y });
      if (tags.natural === 'tree' || tags.railway === 'subway_entrance' || SPOT_KEYS.some((k) => tags[k])) spots.push({ id, tags, x, y });
    },
    way(id, refs, tags) {
      for (const ref of refs) {
        if (nodes.find(ref) >= 0) {
          ways.set(id, { refs, tags: tags() });
          return;
        }
      }
    },
    relation(id, members, tags) {
      if (!members.some((m) => m.type === 'way' && ways.has(m.ref))) return;
      const t = tags();
      if (t.type === 'multipolygon' || t.type === 'boundary') relations.push({ id, members, tags: t });
    },
  });

  const dropped = { broken: 0, tiny: 0, outlineOfRelation: 0 };

  const resolve = (refs: ArrayLike<number>): number[] | null => {
    const out: number[] = [];
    for (let i = 0; i < refs.length; i++) {
      const k = nodes.find(refs[i]);
      if (k < 0) return null;
      out.push(nodes.xy[2 * k], nodes.xy[2 * k + 1]);
    }
    return out;
  };

  /** Joins member ways end to end into closed rings; null when a piece is missing. */
  const assemble = (members: Member[], roles: string[]): Ring[] | null => {
    const pieces: number[][] = [];
    for (const m of members) {
      if (m.type !== 'way' || !roles.includes(m.role)) continue;
      const way = ways.get(m.ref);
      if (!way) return null;
      pieces.push([...way.refs]);
    }
    const rings: Ring[] = [];
    while (pieces.length) {
      const ring = pieces.pop()!;
      while (ring[0] !== ring[ring.length - 1]) {
        const tail = ring[ring.length - 1];
        const i = pieces.findIndex((p) => p[0] === tail || p[p.length - 1] === tail);
        if (i < 0) return null;
        const [next] = pieces.splice(i, 1);
        if (next[0] !== tail) next.reverse();
        for (let k = 1; k < next.length; k++) ring.push(next[k]);
      }
      const points = resolve(ring);
      if (!points) return null;
      rings.push(points);
    }
    return rings;
  };

  const boundary = relations.find((r) => r.tags.name === CITY.name && r.tags.admin_level === CITY.adminLevel && r.tags.boundary === 'administrative');
  if (!boundary) throw new Error(`no boundary relation named ${CITY.name}`);
  const city = assemble(boundary.members, ['outer', '']);
  if (!city) throw new Error('the city boundary does not close');

  const districts = relations
    .filter((r) => r.tags.boundary === 'administrative' && r.tags.admin_level === '6' && r.tags.name)
    .map((r) => ({ tags: r.tags, rings: assemble(r.members, ['outer', '']) ?? [] }))
    .filter((d) => d.rings.length);

  const wanted = (points: ArrayLike<number>): boolean => {
    for (let i = 0; i < points.length; i += 2) {
      const [lon, lat] = unproject(points[i], points[i + 1]);
      if (inBox(lon, lat)) return true;
    }
    return city.some((ring) => inside(ring, points[0], points[1]));
  };

  /** For outlines with missing corners: does the part that is there belong to the map? */
  const partlyWanted = (refs: ArrayLike<number>) => {
    const points = Array.from(refs).flatMap((r) => {
      const k = nodes.find(r);
      return k < 0 ? [] : [nodes.xy[2 * k], nodes.xy[2 * k + 1]];
    });
    return points.length > 0 && wanted(points);
  };

  const buildings: Shape[] = [];
  const parts: Shape[] = [];
  const areas: Shape[] = [];
  const lines: Line[] = [];

  const isBuilding = (t: Tags) => !!t.building && t.building !== 'no';
  const isPart = (t: Tags) => !!t['building:part'] && t['building:part'] !== 'no';
  const isArea = (t: Tags) => AREA_KEYS.some((k) => t[k]) || (!!t.highway && t.area === 'yes');

  const outlines = new Set<number>();
  for (const { id, members, tags } of relations) {
    if (tags.type !== 'multipolygon') continue;
    const building = isBuilding(tags);
    const part = isPart(tags);
    if (!building && !part && !isArea(tags)) continue;
    const outer = assemble(members, ['outer', '']);
    const inner = assemble(members, ['inner']);
    if (!outer || !outer.length || !wanted(outer[0])) {
      if (building && outer === null && members.some((m) => m.type === 'way' && partlyWanted(ways.get(m.ref)?.refs ?? []))) dropped.broken++;
      continue;
    }
    const holes = (inner ?? []).map((r) => tidy(r, -1)).filter((r) => r !== null);
    const polygons: Ring[][] = [];
    for (const o of outer) {
      const ring = tidy(o, 1);
      if (ring) polygons.push([ring, ...holes.filter((h) => inside(ring, h[0], h[1]))]);
    }
    if (!polygons.length) {
      if (building) dropped.broken++;
      continue;
    }
    const shape = { id, relation: true, tags, polygons };
    if (building) {
      buildings.push(shape);
      for (const m of members) if (m.type === 'way' && m.role !== 'inner') outlines.add(m.ref);
    } else if (part) parts.push(shape);
    else areas.push(shape);
  }

  for (const [id, { refs, tags }] of ways) {
    const closed = refs.length > 3 && refs[0] === refs[refs.length - 1];
    const building = isBuilding(tags);
    const part = isPart(tags);
    if (building || part || (closed && isArea(tags))) {
      const points = resolve(refs);
      if (!points) {
        if (building && partlyWanted(refs)) dropped.broken++;
      } else if (wanted(points)) {
        const ring = closed ? tidy(points, 1) : null;
        if (!ring) {
          if (building) dropped.broken++;
        } else if ((building || part) && area(ring) < 1) {
          if (building) dropped.tiny++;
        } else if (building && outlines.has(id)) dropped.outlineOfRelation++;
        else (building ? buildings : part ? parts : areas).push({ id, relation: false, tags, polygons: [[ring]] });
      }
    }
    if ((LINE_KEYS.some((k) => tags[k]) || tags.natural === 'tree_row') && tags.area !== 'yes') {
      const points: number[] = [];
      const known: number[] = [];
      for (const ref of refs) {
        const k = nodes.find(ref);
        if (k < 0) continue;
        points.push(nodes.xy[2 * k], nodes.xy[2 * k + 1]);
        known.push(ref);
      }
      if (points.length >= 4 && wanted(points)) lines.push({ id, tags, points, refs: known });
    }
  }

  return { timestamp, city, districts, buildings, parts, areas, lines, places, spots: spots.filter((s) => wanted([s.x, s.y])), dropped };
}
