/** What the things of a street look like, by the names in block.ts. */
import { alongRoads } from './models-street.ts';
import { inTown } from './models-town.ts';
import { inYards } from './models-yard.ts';
import type { Kind } from './things.ts';
import { cars } from './vehicles.ts';

export const kinds = (): Record<string, Kind> => ({ ...alongRoads, ...inYards, ...inTown, car: cars() });
