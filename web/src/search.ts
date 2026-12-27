/** Offline address search over addresses.bin. No DOM here, so tests can run it in Node. */
import { decode } from '../../shared/container.ts';
import { fold, houseNumber, match, parseQuery, streetName, type StreetName } from '../../shared/address.ts';

export interface Spot {
  tile: number;
  slot: number;
}

export interface Hit {
  /** a house has a spot; a street or a district only a point to look at */
  spot: Spot | null;
  x: number;
  y: number;
  number: string | null;
  names: Names;
  /** asked for a number this street does not have; `number` is then the nearest one */
  instead?: string;
  /** found by a name it had before, or by another one it has today */
  former: string | null;
  also: string | null;
  houses: number;
  score: number;
  /** settlement or district, set when another hit has the same name or the street is outside the city */
  place?: Names;
  outside?: boolean;
  /** something of ours that is not on the map */
  mark?: string;
  /** a park, a campus, an estate: an area of OpenStreetMap instead of a building */
  ground?: Ground;
}

export interface Ground {
  /** negative for relations */
  id: number;
  hectares: number;
}

export interface Names {
  ru: string;
  kk: string;
  en: string;
}

interface Key {
  name: StreetName;
  former?: string;
  also?: string;
}

interface Entry {
  names: Names;
  x: number;
  y: number;
  keys: Key[];
  first: number;
  count: number;
  spot: Spot | null;
  bonus?: number;
  place?: Names;
  outside?: boolean;
  mark?: string;
  ground?: Ground;
}

/** The name of a building or a park: every word counts, none is "street". */
const plain = (n: string): StreetName => ({ type: null, words: fold(n).split(' ') });
const digits = (s: string) => Number.parseInt(s, 10) || 0;

export class Search {
  private entries: Entry[] = [];
  private numbers: string[];
  private folded: (string | undefined)[] = [];
  private tile: Int32Array;
  private slot: Int32Array;
  readonly size: number;
  /** addresses by house, written down when the first one is asked for */
  private homes: Map<number, { names: Names; number: string | null }> | null = null;

  constructor(bytes: Uint8Array) {
    const file = decode(bytes);
    const meta = file.header as unknown as { streets: [string, string, string, string, number, number, number, number, string?][]; places: [string, string, string][]; numbers: string; pois: [string, string, string, number, number][]; grounds: [string, string, string, number, number, number, number, string, string][] };
    this.numbers = meta.numbers.split('|');
    this.size = this.numbers.length;
    this.tile = file.raw('tile');
    this.slot = file.raw('slot');
    const count = file.raw('count');
    let first = 0;
    const places = meta.places.map(([ru, kk, en]) => ({ ru, kk, en }));
    // three streets on the map have a former name that begins with a capital "Улица"; it is read inside a sentence here
    const split = (list?: string) => (list ? list.split(';').map((n) => n.replace(/^Улица /, 'улица ')) : []);
    meta.streets.forEach(([ru, kk, en, old, x, y, place, outside, also], i) => {
      const names = { ru, kk: kk || ru, en: en || ru };
      const keys: Key[] = [...new Set([ru, kk, en])].filter(Boolean).map((n) => ({ name: streetName(n) }));
      for (const former of split(old)) keys.push({ name: streetName(former), former });
      for (const other of split(also)) keys.push({ name: streetName(other), also: other });
      this.entries.push({ names, x, y, keys, first, count: count[i], spot: null, place: places[place], outside: !!outside });
      first += count[i];
    });
    meta.pois.forEach(([ru, kk, en, tile, slot], i) => {
      const keys = [...new Set([ru, kk, en])].filter(Boolean).map((n) => ({ name: plain(n) }));
      // they come sorted by size, so a mall wins over the kiosk named after it
      this.entries.push({ names: { ru, kk, en: en || ru }, x: 0, y: 0, keys, first, count: 0, spot: { tile, slot }, bonus: 0.6 * (1 - i / meta.pois.length) });
    });
    meta.grounds.forEach(([ru, kk, en, x, y, id, hectares, old, also], i) => {
      // "парк Первого Президента" is typed and written in the same case, so the endings go on both sides
      const bare = (n: string): StreetName => ({ type: null, words: streetName(n).words });
      const keys: Key[] = [...new Set([ru, kk, en])].filter(Boolean).map((n) => ({ name: bare(n) }));
      for (const former of split(old)) keys.push({ name: bare(former), former });
      for (const other of split(also)) keys.push({ name: bare(other), also: other });
      this.entries.push({ names: { ru, kk: kk || ru, en: en || ru }, x, y, keys, first, count: 0, spot: null, bonus: 0.6 * (1 - i / meta.grounds.length), ground: { id, hectares } });
    });
  }

  /** A landmark or something else of ours, under all the names people may try. */
  add(mark: string, names: Names, aliases: string[], x: number, y: number): void {
    const keys = [names.ru, names.kk, names.en, ...aliases].map((n) => ({ name: plain(n) }));
    this.entries.push({ names, x, y, keys, first: 0, count: 0, spot: null, bonus: 0.9, mark });
  }

  /** The area with this OSM id, for a link that somebody has sent. */
  area(id: number): Hit | null {
    const e = this.entries.find((entry) => entry.ground?.id === id);
    return e ? { spot: null, x: e.x, y: e.y, number: null, names: e.names, former: null, also: null, houses: 0, score: 0, ground: e.ground } : null;
  }

  /** The best houses, streets and named buildings for what was typed. */
  find(text: string, limit = 6): Hit[] {
    const hits: Hit[] = [];
    const { street, number } = parseQuery(text);
    if (number) this.collect(street, number, hits);
    // the number may belong to the name: Samal 2, the station Almaty-2
    this.collect(text, null, hits, number !== null);
    // a long way from any number the map knows: at least the street
    if (!hits.length && number) this.collect(street, null, hits);
    hits.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    const shown = hits
      .filter((h) => {
        const key = `${h.names.ru}|${h.number}|${Math.round(h.x / 400)}|${Math.round(h.y / 400)}`;
        return !seen.has(key) && seen.add(key);
      })
      .slice(0, limit);
    // every village has its own Abay street
    return shown.map((h) => (h.outside || shown.some((o) => o !== h && o.names.ru === h.names.ru) ? h : { ...h, place: undefined }));
  }

  /** The address of a building that was tapped on the map; null when OpenStreetMap has none. */
  at(tile: number, slot: number): { names: Names; number: string | null } | null {
    if (!this.homes) {
      this.homes = new Map();
      for (const e of this.entries) if (!e.spot) for (let i = e.first; i < e.first + e.count; i++) this.keep(this.tile[i], this.slot[i], { names: e.names, number: this.numbers[i] });
      for (const e of this.entries) if (e.spot) this.keep(e.spot.tile, e.spot.slot, { names: e.names, number: null });
    }
    return this.homes.get(tile * 65536 + slot) ?? null;
  }

  /** The first who comes wins: a number before a name, a large house before a small one. */
  private keep(tile: number, slot: number, address: { names: Names; number: string | null }): void {
    const key = tile * 65536 + slot;
    if (!this.homes!.has(key)) this.homes!.set(key, address);
  }

  private collect(street: string, number: string | null, hits: Hit[], guess = false): void {
    const query = streetName(street);
    const { words } = query;
    // a lone letter or a lone type word is not a search yet; "1 мкр" is
    if (!words.length || (words.join('').length < 2 && query.type !== 'district')) return;
    const wanted = number === null ? null : houseNumber(number);
    for (const e of this.entries) {
      if (wanted !== null && !e.count) continue;
      let score = 0;
      let by: Key | null = null;
      for (const k of e.keys) {
        let s = match(words, k.name.words);
        if (!s) continue;
        // "ул." is what people write in front of anything, the other words are meant
        const sure = query.type === 'street' ? 0.4 : 1;
        if (query.type && k.name.type) s += query.type === k.name.type ? 0.5 * sure : -0.4 * sure;
        // a former or second name, or the name in another language: Druzhba lane is Dostyk in Kazakh.
        // The short name of a university and the everyday name of a park are the ones that people say.
        if (k.former || (k.also && !e.ground)) s -= 0.35;
        else if (k !== e.keys[0] && !k.also && !e.mark) s -= 0.3;
        if (s > score) {
          score = s;
          by = k;
        }
      }
      if (score <= 0) continue;
      if (guess) score += score < 3.6 ? -1.5 : 0.4;
      // long streets near the centre first, the villages after the city
      score += (e.bonus ?? 0) + Math.log10(e.count + 1) * 0.6 - Math.hypot(e.x, e.y) / 25000 - (e.outside ? 0.5 : 0);
      const hit: Hit = { spot: e.spot, x: e.x, y: e.y, number: null, names: e.names, former: by?.former ?? null, also: by?.also ?? null, houses: e.count, score, place: e.place, outside: e.outside, mark: e.mark, ground: e.ground };
      if (wanted === null) {
        hits.push(hit);
        continue;
      }
      let index = -1;
      let near = -1;
      let gap = Infinity;
      for (let i = e.first; i < e.first + e.count; i++) {
        const n = (this.folded[i] ??= houseNumber(this.numbers[i]));
        if (n === wanted) {
          index = i;
          break;
        }
        // "44" also finds 44/1 or 44а when there is no plain 44; otherwise the closest number
        const d = Math.abs(digits(n) - digits(wanted)) + (n.startsWith(wanted) ? 0 : 0.5);
        if (d < gap) {
          gap = d;
          near = i;
        }
      }
      if (index < 0) {
        if (near < 0 || gap > 12) continue;
        hit.instead = number!.trim();
        // most people who miss a number on a long avenue still mean the avenue, not the same name in a village
        hit.score -= gap === 0 ? 0.3 : 0.9 + Math.min(gap, 10) * 0.06;
        index = near;
      }
      hit.spot = { tile: this.tile[index], slot: this.slot[index] };
      hit.number = this.numbers[index];
      hits.push(hit);
    }
  }
}
