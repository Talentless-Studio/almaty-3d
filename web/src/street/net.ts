/** What the traffic has to know about the roads of a tile. */
import { SPOT, WAY } from '../../../shared/street.ts';
import { parkingOf } from './block.ts';
import type { Plan } from './plan.ts';
import type { Net } from './traffic.ts';

export function netOf({ roads, things }: Plan): Net {
  const drive = roads.filter((r) => r.way <= WAY.service);
  return {
    roads: Float32Array.from(drive.flatMap((r) => [r.way, r.half, r.flags, r.lanes, parkingOf(r), r.x.length])),
    points: Float32Array.from(drive.flatMap((r) => Array.from(r.x).flatMap((x, i) => [x, r.y[i]]))),
    signals: Float32Array.from(things.filter((t) => t.spot === SPOT.signals).flatMap((t) => [t.x, t.y])),
  };
}
