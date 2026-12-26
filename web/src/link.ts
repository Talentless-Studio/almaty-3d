/**
 * The state of the map in the address bar:
 * #43.23812,76.94551,420,180,22,w123456789,day,smog
 * latitude, longitude, metres to the eye, heading, tilt; then, in any order, a building of
 * OpenStreetMap (w = way, r = relation) and the switches. Any part may be missing.
 */
import { project, unproject } from '../../shared/projection.ts';
import type { Pose } from './city/rig.ts';

export interface Link {
  pose: Partial<Pose> | null;
  /** negative for relations, as in the data files */
  house: number | null;
  day: boolean;
  smog: boolean;
}

export function readLink(hash: string): Link {
  const link: Link = { pose: null, house: null, day: false, smog: false };
  const numbers: number[] = [];
  for (const part of decodeURIComponent(hash.replace(/^#/, '')).split(',')) {
    const id = part.match(/^([wr])(\d{1,15})$/);
    if (id) link.house = (id[1] === 'r' ? -1 : 1) * Number(id[2]);
    else if (part === 'day') link.day = true;
    else if (part === 'smog') link.smog = true;
    else if (/^-?\d+(\.\d+)?$/.test(part) && numbers.length < 5) numbers.push(Number(part));
  }
  const [lat, lon, distance, heading, tilt] = numbers;
  if (lat > 40 && lat < 46 && lon > 73 && lon < 81) {
    const [x, y] = project(lon, lat);
    link.pose = { x, y, ...(distance ? { distance } : {}), ...(heading !== undefined ? { heading } : {}), ...(tilt ? { tilt } : {}) };
  }
  return link;
}

export function writeLink(pose: Pose, rest: { house: number | null; day: boolean; smog: boolean }): string {
  const [lon, lat] = unproject(pose.x, pose.y);
  const parts = [lat.toFixed(5), lon.toFixed(5), Math.round(pose.distance), Math.round(pose.heading) % 360, Math.round(pose.tilt)].map(String);
  if (rest.house) parts.push(`${rest.house < 0 ? 'r' : 'w'}${Math.abs(rest.house)}`);
  if (rest.day) parts.push('day');
  if (rest.smog) parts.push('smog');
  return `#${parts.join(',')}`;
}
