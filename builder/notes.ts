/**
 * What is written on the way: notes about places and the stops of the tour.
 *   node builder/notes.ts
 * content/*.json holds the texts with the page and the sentence every claim comes from;
 * the browser gets places in metres, the texts and the address of the page.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { project } from '../shared/projection.ts';

const root = join(import.meta.dirname, '..');
const read = <T>(name: string) => JSON.parse(readFileSync(join(root, 'content', name), 'utf8')) as T;

type Words = [title: string, text: string];
interface Source {
  id: string;
  lat: number;
  lon: number;
  kind?: 'story' | 'fact' | 'joke';
  ru: Words;
  kk: Words;
  en: Words;
  source: [page: string, quote: string] | string;
}
/** where to stand for a stop of the tour: metres east and north of the origin, heading, degrees over the horizon, and where no landmark says it: metres ahead without trees, metres to each side at the end of them */
type Stands = Record<string, [x: number, y: number, heading: number, pitch: number, long?: number, wide?: number]>;

const place = (lat: number, lon: number) => project(lon, lat).map((v) => Math.round(v * 10) / 10);
const page = ({ source }: Source) => (Array.isArray(source) && source[0].startsWith('http') ? source[0] : null);

export function buildNotes(notes: Source[], stops: Source[], stands: Stands) {
  return {
    notes: notes.map((n) => {
      const [x, y] = place(n.lat, n.lon);
      return { id: n.id, kind: n.kind, x, y, ru: n.ru, kk: n.kk, en: n.en, page: page(n) };
    }),
    stops: stops.map((s) => {
      const stand = stands[s.id];
      if (!stand) throw new Error(`nowhere to stand for ${s.id}`);
      const [x, y, heading, pitch, long, wide] = stand;
      return { id: s.id, x, y, heading, pitch, ...(long && { clear: [long, wide] }), ru: s.ru, kk: s.kk, en: s.en, page: page(s) };
    }),
  };
}

if (import.meta.main) {
  const built = buildNotes(read('notes.json'), read('tour.json'), read('stands.json'));
  const text = JSON.stringify(built);
  writeFileSync(join(root, 'public/data/notes.json'), text);
  console.log(`${built.notes.length} notes and ${built.stops.length} stops, ${(text.length / 1e3).toFixed(0)} KB`);
}
