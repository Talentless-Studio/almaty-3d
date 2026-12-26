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
  former: string | null;
  houses: number;
  score: number;
}

export interface Names {
  ru: string;
  kk: string;
  en: string;
}

interface Entry {
  names: Names;
  former: string[];
  x: number;
  y: number;
  keys: { name: StreetName; former: string | null }[];
  first: number;
  count: number;
  spot: Spot | null;
  bonus?: number;
}

const digits = (s: string) => Number.parseInt(s, 10) || 0;

export class Search {
  private entries: Entry[] = [];
  private numbers: string[];
  private folded: (string | undefined)[] = [];
  private tile: Int32Array;
  private slot: Int32Array;
  readonly size: number;

  constructor(bytes: Uint8Array) {
    const file = decode(bytes);
    const meta = file.header as unknown as { streets: [string, string, string, string, number, number][]; numbers: string; pois: [string, string, string, number, number][] };
    this.numbers = meta.numbers.split('|');
    this.size = this.numbers.length;
    this.tile = file.raw('tile');
    this.slot = file.raw('slot');
    const count = file.raw('count');
    let first = 0;
    meta.streets.forEach(([ru, kk, en, old, x, y], i) => {
      const former = old ? old.split(';') : [];
      const names = { ru, kk: kk || ru, en: en || ru };
      const keys = [...new Set([ru, kk, en])].filter(Boolean).map((n) => ({ name: streetName(n), former: null as string | null }));
      for (const f of former) keys.push({ name: streetName(f), former: f });
      this.entries.push({ names, former, x, y, keys, first, count: count[i], spot: null });
      first += count[i];
    });
    meta.pois.forEach(([ru, kk, en, tile, slot], i) => {
      const keys = [...new Set([ru, kk, en])].filter(Boolean).map((n) => ({ name: { type: null, words: fold(n).split(' ') }, former: null }));
      // they come sorted by size, so a mall wins over the kiosk named after it
      this.entries.push({ names: { ru, kk, en: en || ru }, former: [], x: 0, y: 0, keys, first, count: 0, spot: { tile, slot }, bonus: 0.6 * (1 - i / meta.pois.length) });
    });
  }

  /** The best houses, streets and named buildings for what was typed. */
  find(text: string, limit = 6): Hit[] {
    const hits: Hit[] = [];
    const { street, number } = parseQuery(text);
    if (number) this.collect(street, number, hits);
    if (!number || /\d/.test(street) || hits.length < limit) this.collect(text, null, hits, number ? -1.5 : 0);
    hits.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    return hits
      .filter((h) => {
        const key = `${h.names.ru}|${h.number}|${Math.round(h.x / 400)}|${Math.round(h.y / 400)}`;
        return !seen.has(key) && seen.add(key);
      })
      .slice(0, limit);
  }

  /** The address of a building that was tapped on the map; null when OpenStreetMap has none. */
  at(tile: number, slot: number): { names: Names; number: string | null; former: string | null } | null {
    let named: Entry | null = null;
    for (const e of this.entries) {
      if (e.spot) {
        if (e.spot.tile === tile && e.spot.slot === slot) named ??= e;
        continue;
      }
      for (let i = e.first; i < e.first + e.count; i++) {
        if (this.slot[i] === slot && this.tile[i] === tile) return { names: e.names, number: this.numbers[i], former: null };
      }
    }
    return named && { names: named.names, number: null, former: null };
  }

  private collect(street: string, number: string | null, hits: Hit[], bonus = 0): void {
    const query = streetName(street);
    const { words } = query;
    // a lone letter or a lone type word is not a search yet; "1 мкр" is
    if (!words.length || (words.join('').length < 2 && query.type !== 'district')) return;
    const wanted = number === null ? null : houseNumber(number);
    for (const e of this.entries) {
      if (wanted !== null && !e.count) continue;
      let score = 0;
      let former: string | null = null;
      for (const k of e.keys) {
        let s = match(words, k.name.words);
        if (!s) continue;
        if (query.type && k.name.type) s += query.type === k.name.type ? 0.5 : -0.4;
        if (k.former) s -= 0.35;
        if (s > score) {
          score = s;
          former = k.former;
        }
      }
      if (score <= 0) continue;
      // long streets near the centre first
      score += bonus + (e.bonus ?? 0) + Math.log10(e.count + 1) * 0.45 - Math.hypot(e.x, e.y) / 25000;
      const hit: Hit = { spot: e.spot, x: e.x, y: e.y, number: null, names: e.names, former, houses: e.count, score };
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
        hit.score -= 1.2 + Math.min(gap, 10) * 0.1;
        index = near;
      }
      hit.spot = { tile: this.tile[index], slot: this.slot[index] };
      hit.number = this.numbers[index];
      hits.push(hit);
    }
  }
}
