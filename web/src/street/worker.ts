/** A worker of its own for the neighbourhood of a walker, so that nobody who runs has to wait for the houses at the horizon. */
import { STREET_TILE } from '../../../shared/street.ts';
import { serve } from '../city/crew.ts';
import type { GroundData } from '../city/ground.ts';
import { load } from '../city/load.ts';
import { buildYurt, readMark } from '../city/marks.ts';
import { buildBlock, freight, type Setup } from './block.ts';
import { feetOf } from './feet.ts';
import { netOf } from './net.ts';
import { BLOCK, type Plan, readHomes, readPlan } from './plan.ts';

export type StreetJob =
  | { kind: 'start'; ground: GroundData; base: string; hidden: number[]; houses: string[]; streets: string[]; setup: Setup }
  /** one block by its numbers from the origin of the map */
  | { kind: 'block'; x: number; y: number }
  /** where feet can go at a landmark */
  | { kind: 'feet'; id: string; x: number; y: number; radius: number }
  /** the roads of a tile, for whoever drives on them */
  | { kind: 'net'; x: number; y: number };

let start: Extract<StreetJob, { kind: 'start' }>;
let hidden = new Set<number>();
const plans = new Map<string, Promise<Plan>>();

async function read(tx: number, ty: number): Promise<Plan> {
  const key = `${tx}_${ty}`;
  const [houses, street] = await Promise.all([start.houses.includes(key) ? load(`${start.base}buildings/${key}.bin`) : null, start.streets.includes(key) ? load(`${start.base}street/${key}.bin`) : null]);
  return readPlan(street, houses ? readHomes(houses, start.ground, hidden) : [], tx, ty, STREET_TILE, start.ground);
}

/** The window of a walker touches four tiles at most; two more in case somebody turns back. */
function planOf(tx: number, ty: number): Promise<Plan> {
  const key = `${tx}_${ty}`;
  const known = plans.get(key);
  plans.delete(key);
  const plan = known ?? read(tx, ty);
  plans.set(key, plan);
  plan.catch(() => plans.delete(key));
  if (plans.size > 6) plans.delete(plans.keys().next().value!);
  return plan;
}

serve<StreetJob>(async (job) => {
  if (job.kind === 'start') {
    start = job;
    hidden = new Set(job.hidden);
    return [null, []];
  }
  if (job.kind === 'net') {
    const net = netOf(await planOf(job.x, job.y));
    return [net, [net.roads.buffer, net.points.buffer, net.signals.buffer]];
  }
  if (job.kind === 'feet') {
    const mesh = job.id === 'yurt' ? buildYurt() : readMark(await load(`${start.base}landmarks/${job.id}.bin`));
    const feet = feetOf(mesh, job.x, job.y, job.radius, start.ground);
    return [feet, [feet.floor.buffer, feet.room.buffer, feet.ice.buffer]];
  }
  const across = STREET_TILE / BLOCK;
  const plan = await planOf(Math.floor(job.x / across), Math.floor(job.y / across));
  const block = buildBlock(plan, job.x, job.y, start.ground, start.setup);
  return [block, freight(block)];
});
