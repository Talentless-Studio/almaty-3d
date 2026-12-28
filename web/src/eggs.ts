/**
 * Everything that is hidden in the city: notes inside of apples and surprises that walk, fly and ride
 * about. One list for the map and for the street, and what this visitor has found of it.
 */
import type { When } from './city/climate.ts';
import { type Season, sunOf, sunset, type Weather } from './city/light.ts';
import { json } from './city/load.ts';
import type { Tongue } from './ui/text.ts';

export type Kind = 'wonder' | 'story' | 'fact' | 'joke';
type Words = [title: string, text: string];
export interface Said {
  ru: Words;
  kk: Words;
  en: Words;
  /** where it is written */
  page: string | null;
}
export interface Egg extends Said {
  id: string;
  kind: Kind;
  x: number;
  y: number;
}
/** hangs in an apple */
export interface Note extends Egg {
  kind: 'story' | 'fact' | 'joke';
  /** how one looks at it: degrees from north to where the eye is, metres to it, metres over the ground */
  look: [from: number, far: number, high: number];
}
export type Time = 'day' | 'night' | 'dawn' | 'evening';
/** walks about, but not at any time */
export interface Wonder extends Egg {
  kind: 'wonder';
  riddle: Record<Tongue, string>;
  /** without this nobody is there */
  when?: { time?: Time; season?: Season };
  /** the best time to look at it */
  show?: { time?: Time; season?: Season; weather?: Weather };
}
export interface Stop extends Said {
  id: string;
  x: number;
  y: number;
  heading: number;
  pitch: number;
  clear?: [long: number, wide: number];
}
/** public/data/notes.json */
export interface Written {
  notes: Note[];
  wonders: Wonder[];
  stops: Stop[];
}

/** The sun is still up in the evening and has just come up at dawn. */
export function suits(when: Wonder['when'], { hour, season }: When): boolean {
  if (when?.season && when.season !== season) return false;
  const high = sunOf(season, hour)[2];
  switch (when?.time) {
    case 'day': return high > 0;
    case 'night': return high <= 0;
    case 'dawn': return hour < 12 && high > -0.2 && high < 0.36;
    case 'evening': return hour > 12 && high > -0.3 && high < 0.36;
    default: return true;
  }
}

/** What the clock shows then. */
export function hourOf(time: Time, season: Season): number {
  if (time === 'dawn') return sunset(season, true) + 0.45;
  if (time === 'evening') return sunset(season) - 0.5;
  return time === 'night' ? Math.min(sunset(season) + 2.6, 23.5) : 14.5;
}

const KEY = 'apples';

export class Eggs {
  written: Written = { notes: [], wonders: [], stops: [] };
  readonly found = new Set<string>();
  /** what a guide has shown since the page was opened: nobody has found it, but nobody has to look at it twice */
  readonly shown = new Set<string>();
  private base: string;
  private loading: Promise<Written> | null = null;

  constructor(base: string) {
    this.base = base;
    try {
      for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]) this.found.add(id);
    } catch {} // storage is closed in some in-app browsers
  }

  /** The texts are not needed for the first picture. Without them there is a city without apples, and the next one who asks tries again. */
  load(): Promise<Written> {
    return (this.loading ??= json<Written>(`${this.base}notes.json`).then(
      (w) => (this.written = w),
      () => {
        this.loading = null;
        return this.written;
      },
    ));
  }

  get all(): Egg[] {
    return [...this.written.wonders, ...this.written.notes];
  }

  /** How many of them have been found, and how many there are. */
  count(kind?: Kind): [number, number] {
    const some = kind ? this.all.filter((e) => e.kind === kind) : this.all;
    return [some.filter((e) => this.found.has(e.id)).length, some.length];
  }

  /** True when it was still hidden. */
  take(id: string): boolean {
    if (this.found.has(id)) return false;
    this.found.add(id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.found]));
    } catch {}
    return true;
  }
}
