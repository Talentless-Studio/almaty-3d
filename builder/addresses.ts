/**
 * The search index: streets with all their names, and every house number on them.
 *
 * In OSM the street of a building is plain text ("Абай даңғылы" on one house, "проспект Абая"
 * on the next), and the same name lives in many villages around the city. So first the
 * mapped streets are grouped by name and place, then every address goes to the nearest
 * street that carries its name in any language, today's or a former one.
 */
import { houseNumber, streetName, type StreetType } from '../shared/address.ts';
import { inside } from './geometry.ts';
import type { District, Line, Place } from './osm.ts';
import type { Tags } from './pbf.ts';

export interface Addressed {
  tags: Tags;
  x: number;
  y: number;
  /** where the building is stored */
  tile: number;
  slot: number;
}

export interface Street {
  /** names to show: Russian, Kazakh, English */
  ru: string;
  kk: string;
  en: string;
  /** what it was called before */
  old: string[];
  /** what else it is called today: Arbat, for one */
  also: string[];
  x: number;
  y: number;
  /** the settlement or district it lies in, to tell apart the many streets called Abay: Russian, Kazakh, English */
  place: [string, string, string] | null;
  outside: boolean;
  numbers: { text: string; tile: number; slot: number }[];
}

/** How far a settlement reaches from its point on the map, metres. */
const EXTENT: Record<string, number> = { town: 3500, village: 2500, hamlet: 1200, suburb: 1400, quarter: 900, neighbourhood: 800 };

const LINK = 900; // m between two pieces of one street
const REACH = 1200; // m from a building to its street
const CELL = 600;

interface Group {
  names: Map<string, number>;
  ru: Map<string, number>;
  kk: Map<string, number>;
  en: Map<string, number>;
  old: Map<string, number>;
  also: Map<string, number>;
  points: [number, number][];
  numbers: Map<string, { text: string; tile: number; slot: number }>;
  sum: [number, number, number];
}

const KAZAKH = /[әғқңөұүһі]|көшесі|даңғылы|ауданы/i;
const values = (tags: Tags, test: RegExp) =>
  Object.entries(tags)
    .filter(([k]) => test.test(k))
    .flatMap(([, v]) => v.split(';'))
    .map((v) => v.trim())
    .filter(Boolean);
const bump = (m: Map<string, number>, k: string | undefined, by = 1) => k && m.set(k, (m.get(k) ?? 0) + by);
const best = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]?.[0] ?? '';
export const keyOf = (name: string) => [...streetName(name).words].sort().join(' ');
const typeOf = (name: string): StreetType | null => streetName(name).type;
const compatible = (a: StreetType | null, b: StreetType | null) => !a || !b || a === b || (a !== 'district' && b !== 'district' && (a === 'other' || b === 'other'));

const empty = (): Group => ({ names: new Map(), ru: new Map(), kk: new Map(), en: new Map(), old: new Map(), also: new Map(), points: [], numbers: new Map(), sum: [0, 0, 0] });

export function buildStreets(roads: Line[], buildings: Addressed[], places: Place[], districts: District[], inCity: (x: number, y: number) => boolean): Street[] {
  // ---- pieces of streets with one name, close to each other, become one group
  const named = roads.filter((l) => l.tags.highway && l.tags.name);
  const byKey = new Map<string, Line[]>();
  for (const l of named) {
    const key = `${typeOf(l.tags.name) ?? ''}:${keyOf(l.tags['name:ru'] ?? l.tags.name)}`;
    const list = byKey.get(key);
    if (list) list.push(l);
    else byKey.set(key, [l]);
  }
  const groups: Group[] = [];
  for (const list of byKey.values()) {
    const parent = list.map((_, i) => i);
    const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    const boxes = list.map((l) => {
      const xs = l.points.filter((_, i) => i % 2 === 0);
      const ys = l.points.filter((_, i) => i % 2 === 1);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    });
    for (let i = 0; i < list.length; i++) {
      for (let j = 0; j < i; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        const gap = Math.hypot(Math.max(a[0] - b[2], b[0] - a[2], 0), Math.max(a[1] - b[3], b[1] - a[3], 0));
        if (gap < LINK) parent[root(i)] = root(j);
      }
    }
    const made = new Map<number, Group>();
    list.forEach((l, i) => {
      const r = root(i);
      let g = made.get(r);
      if (!g) {
        g = empty();
        made.set(r, g);
        groups.push(g);
      }
      const t = l.tags;
      const length = l.points.length;
      bump(g.names, t.name, length);
      bump(g.ru, t['name:ru'] ?? (KAZAKH.test(t.name) ? undefined : t.name), length);
      bump(g.kk, t['name:kk'] ?? (KAZAKH.test(t.name) ? t.name : undefined), length);
      bump(g.en, t['name:en'] ?? t.int_name, length);
      for (const v of values(t, /^old_name/)) bump(g.old, v, length);
      for (const v of values(t, /^(alt_name|loc_name|short_name)/)) bump(g.also, v, length);
      for (let k = 0; k < l.points.length; k += 2) {
        g.points.push([l.points[k], l.points[k + 1]]);
        if (k + 3 < l.points.length) {
          const n = Math.floor(Math.hypot(l.points[k + 2] - l.points[k], l.points[k + 3] - l.points[k + 1]) / 200);
          for (let q = 1; q <= n; q++) g.points.push([l.points[k] + ((l.points[k + 2] - l.points[k]) * q) / (n + 1), l.points[k + 1] + ((l.points[k + 3] - l.points[k + 1]) * q) / (n + 1)]);
        }
      }
    });
  }

  // ---- name → nearby groups
  interface Spot {
    g: Group;
    type: StreetType | null;
    x: number;
    y: number;
    old: boolean;
  }
  const spots = new Map<string, Spot[]>();
  const put = (g: Group, name: string, old: boolean, points: [number, number][]) => {
    const key = keyOf(name);
    if (!key) return;
    const type = typeOf(name);
    for (const [x, y] of points) {
      const cell = `${key}@${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
      const list = spots.get(cell);
      const spot = { g, type, x, y, old };
      if (list) list.push(spot);
      else spots.set(cell, [spot]);
    }
  };
  for (const g of groups) {
    const current = new Set([...g.names.keys(), ...g.ru.keys(), ...g.kk.keys(), ...g.en.keys()]);
    for (const name of current) put(g, name, false, g.points);
    for (const name of new Set([...g.old.keys(), ...g.also.keys()])) if (!current.has(name)) put(g, name, true, g.points);
  }
  const find = (name: string, x: number, y: number): Group | null => {
    const key = keyOf(name);
    const type = typeOf(name);
    let found: Group | null = null;
    let least = Infinity;
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        for (const s of spots.get(`${key}@${cx + i}:${cy + j}`) ?? []) {
          if (!compatible(type, s.type)) continue;
          // a former or a second name and another type of street only win when nothing better is around
          const d = Math.hypot(s.x - x, s.y - y) + (s.old ? 3000 : 0) + (type && s.type && type !== s.type ? 1500 : 0);
          if (d < least && Math.hypot(s.x - x, s.y - y) < REACH) {
            least = d;
            found = s.g;
          }
        }
      }
    }
    return found;
  };

  // ---- addresses
  for (const b of buildings) {
    const number = b.tags['addr:housenumber'];
    const street = b.tags['addr:street'] ?? b.tags['addr:place'] ?? b.tags['addr:suburb'];
    if (!number || !street) continue;
    let g = find(street, b.x, b.y);
    if (!g) {
      g = empty();
      groups.push(g);
      bump(g.names, street);
      if (KAZAKH.test(street)) bump(g.kk, street);
      else bump(g.ru, street);
    }
    // the group grows with its houses, so the next one finds it even when no street of this name is mapped
    put(g, street, false, [[b.x, b.y]]);
    g.sum[0] += b.x;
    g.sum[1] += b.y;
    g.sum[2]++;
    const key = houseNumber(number);
    if (key && !g.numbers.has(key)) g.numbers.set(key, { text: number.trim(), tile: b.tile, slot: b.slot });
  }

  // ---- districts without house numbers of their own
  for (const p of places) {
    if (!p.tags.name || !['suburb', 'neighbourhood', 'quarter', 'village', 'town'].includes(p.tags.place ?? '')) continue;
    if (find(p.tags.name, p.x, p.y)) continue;
    const g = empty();
    bump(g.names, p.tags.name);
    bump(g.ru, p.tags['name:ru'] ?? p.tags.name);
    bump(g.kk, p.tags['name:kk']);
    bump(g.en, p.tags['name:en']);
    for (const v of values(p.tags, /^old_name/)) bump(g.old, v);
    g.points.push([p.x, p.y]);
    groups.push(g);
  }

  const threeNames = (t: Tags): [string, string, string] => [t['name:ru'] ?? t.name, t['name:kk'] ?? t.name, t['name:en'] ?? t['name:ru'] ?? t.name];
  // one suburb is called just "Microdistricts", which tells nobody anything
  const settlements = places.filter((p) => p.tags.name && (p.tags['name:ru'] ?? p.tags.name) !== 'Микрорайоны' && EXTENT[p.tags.place ?? '']);
  const placeOf = (x: number, y: number): Street['place'] => {
    let found: Place | null = null;
    let least = 1;
    for (const p of settlements) {
      const d = Math.hypot(p.x - x, p.y - y) / EXTENT[p.tags.place!];
      if (d < least) {
        least = d;
        found = p;
      }
    }
    if (found) return threeNames(found.tags);
    const district = districts.find((d) => d.rings.some((r) => inside(r, x, y)));
    return district ? threeNames(district.tags) : null;
  };

  const collator = new Intl.Collator('ru', { numeric: true });
  const streets = groups.map((g): Street => {
    let [x, y, n] = g.sum;
    if (!n) {
      const mid = g.points[g.points.length >> 1];
      [x, y, n] = [mid[0], mid[1], 1];
    }
    const ru = best(g.ru);
    const kk = best(g.kk);
    const shown = new Set([ru, kk, best(g.en)]);
    const others = (names: Iterable<string>) => [...new Set(names)].filter((v) => !shown.has(v) && keyOf(v) !== keyOf(ru) && keyOf(v) !== keyOf(kk));
    const old = others(g.old.keys()).slice(0, 4);
    return {
      ru: ru || kk,
      kk: kk || ru,
      en: best(g.en),
      old,
      also: others([...g.also.keys(), ...g.names.keys(), ...g.ru.keys(), ...g.kk.keys()]).filter((v) => !old.some((o) => keyOf(o) === keyOf(v))).slice(0, 4),
      x: x / n,
      y: y / n,
      place: placeOf(x / n, y / n),
      outside: !inCity(x / n, y / n),
      numbers: [...g.numbers.values()].sort((a, b) => collator.compare(a.text, b.text)),
    };
  });
  return streets.sort((a, b) => b.numbers.length - a.numbers.length || (a.ru < b.ru ? -1 : 1));
}
