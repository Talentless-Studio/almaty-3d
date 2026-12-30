import { unproject } from '../../shared/projection.ts';

interface Point {
  x: number;
  y: number;
  heading?: number;
  pitch?: number;
}

/** A house is the target, not the observer. Only a street view has a known gaze. */
export function panoramas({ x, y, heading, pitch = 0 }: Point) {
  const [lon, lat] = unproject(x, y).map((v) => v.toFixed(6));
  const google = new URL('https://www.google.com/maps/@');
  const yandex = new URL('https://yandex.kz/maps/');
  google.searchParams.set('api', '1');
  google.searchParams.set('map_action', 'pano');
  google.searchParams.set('viewpoint', lat + ',' + lon);
  yandex.searchParams.set('panorama[point]', lon + ',' + lat);
  if (heading !== undefined) {
    const bearing = String(((Math.round(heading) % 360) + 360) % 360);
    const tilt = String(Math.max(-85, Math.min(85, Math.round(pitch))));
    google.searchParams.set('heading', bearing);
    google.searchParams.set('pitch', tilt);
    yandex.searchParams.set('panorama[direction]', bearing + ',' + tilt);
  }
  return { google, yandex };
}
