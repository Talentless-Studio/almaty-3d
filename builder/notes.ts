/**
 * What is written on the way: notes about places, surprises that walk about, the stops of the tour.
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
/** walks, flies or rides about: where it is looked for in metres, when it is there, when it looks best, a hint for those who search */
interface Surprise {
  id: string;
  at: [x: number, y: number];
  when?: { time?: string; season?: string };
  show?: { time?: string; season?: string; weather?: string };
  riddle: { ru: string; kk: string; en: string };
  ru: Words;
  kk: Words;
  en: Words;
  source: Source['source'];
}
/** from where one looks at an apple, see looks.ts */
type Looks = Record<string, [from: number, far: number, high: number]>;
/** where to stand for a stop of the tour: metres east and north of the origin, heading, degrees over the horizon, and where no landmark says it: metres ahead without trees, metres to each side at the end of them */
type Stands = Record<string, [x: number, y: number, heading: number, pitch: number, long?: number, wide?: number]>;

const place = (lat: number, lon: number) => project(lon, lat).map((v) => Math.round(v * 10) / 10);
const page = ({ source }: Pick<Source, 'source'>) => (Array.isArray(source) && source[0].startsWith('http') ? source[0] : null);

export function buildNotes(notes: Source[], wonders: Surprise[], stops: Source[], stands: Stands, looks: Looks) {
  return {
    notes: notes.map((n) => {
      const [x, y] = place(n.lat, n.lon);
      if (!looks[n.id]) throw new Error(`nobody knows how to look at ${n.id}: node builder/looks.ts`);
      return { id: n.id, kind: n.kind, x, y, look: looks[n.id], ru: n.ru, kk: n.kk, en: n.en, page: page(n) };
    }),
    wonders: wonders.map(({ id, at: [x, y], when, show, riddle, ru, kk, en, source }) => ({ id, kind: 'wonder', x, y, ...(when && { when }), ...(show && { show }), riddle, ru, kk, en, page: page({ source }) })),
    stops: stops.map((s) => {
      const stand = stands[s.id];
      if (!stand) throw new Error(`nowhere to stand for ${s.id}`);
      const [x, y, heading, pitch, long, wide] = stand;
      return { id: s.id, x, y, heading, pitch, ...(long && { clear: [long, wide] }), ru: s.ru, kk: s.kk, en: s.en, page: page(s) };
    }),
  };
}

if (import.meta.main) {
  const built = buildNotes(read('notes.json'), read('wonders.json'), read('tour.json'), read('stands.json'), read('looks.json'));
  const text = JSON.stringify(built);
  writeFileSync(join(root, 'public/data/notes.json'), text);
  console.log(`${built.notes.length} notes, ${built.wonders.length} surprises and ${built.stops.length} stops, ${(text.length / 1e3).toFixed(0)} KB`);
}
