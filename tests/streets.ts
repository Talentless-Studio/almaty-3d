/** The real streets around a place, for the tests that need them. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { STREET_TILE } from '../shared/street.ts';
import { readGround } from '../web/src/city/ground.ts';
import { type BlockData, buildBlock } from '../web/src/street/block.ts';
import { netOf as roadsOf } from '../web/src/street/net.ts';
import { BLOCK, type Plan, readHomes, readPlan } from '../web/src/street/plan.ts';
import type { Sight } from '../web/src/street/sights.ts';
import type { Net } from '../web/src/street/traffic.ts';

const data = join(import.meta.dirname, '..', 'public', 'data');
export const json = (name: string) => JSON.parse(readFileSync(join(data, name), 'utf8'));
export const file = (name: string): Uint8Array => gunzipSync(readFileSync(join(data, name)));

export const ground = readGround(file('ground.bin'));
export const index = json('index.json') as { tiles: { key: string }[]; streets: string[] };
export const marks = json('landmarks.json') as { id: string; ids: number[]; x: number; y: number; heading: number; radius: number; height: number }[];
const hidden = new Set(marks.flatMap((m) => m.ids));

const plans = new Map<string, Plan>();
/** What the worker of the street knows about one tile. */
export function planOf(tx: number, ty: number): Plan {
  const key = `${tx}_${ty}`;
  let plan = plans.get(key);
  if (!plan) {
    const homes = index.tiles.some((t) => t.key === key) ? readHomes(file(`buildings/${key}.bin`), ground, hidden) : [];
    plans.set(key, (plan = readPlan(index.streets.includes(key) ? file(`street/${key}.bin`) : null, homes, tx, ty, STREET_TILE, ground)));
  }
  return plan;
}

/** The block around a point, as sharp as on a phone. */
export function blockAt(x: number, y: number, sights: Sight[] = [], swaths: Sight[] = []): BlockData {
  const plan = planOf(Math.floor(x / STREET_TILE), Math.floor(y / STREET_TILE));
  return buildBlock(plan, Math.floor(x / BLOCK), Math.floor(y / BLOCK), ground, { texels: 256, cells: 25, sights, swaths });
}

export function netOf(key: string): Net {
  const [tx, ty] = key.split('_').map(Number);
  return roadsOf(planOf(tx, ty));
}

/** The same luck every time. */
export function luck(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const finite = (numbers: ArrayLike<number>): boolean => {
  for (let i = 0; i < numbers.length; i++) if (!Number.isFinite(numbers[i])) return false;
  return true;
};
