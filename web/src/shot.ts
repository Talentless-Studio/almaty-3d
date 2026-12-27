/**
 * Camera moves for recording. Every frame depends on the time alone, so a film can be drawn
 * slower than it plays, twice the same and in any size.
 *
 *   ?shot=43.2572,76.9280,9000,176,13@0;43.2380,76.9455,900,180,22@6;43.2380,76.9455,900,180,22,day@9&size=1080x1920
 *
 * A key is what follows the # in a shared link plus the second it is reached. Between two keys
 * the camera, the light (day, t18.5), the season, the weather, the smog and the chosen house
 * (w123…) go over smoothly. Without a word about the season it is winter.
 * A key with `walk` or `fly` is in the streets: there the third number says how many metres over the
 * ground the eye is and the fifth how far it looks up. From the map to such a key the camera comes down.
 * The page then offers `shot` to whoever holds the camera, see scripts/record.ts:
 *   await shot.ready; shot.seconds; shot.draw(second); await shot.grab(second)
 */
import type { City, House } from './city/city.ts';
import { type Climate, DAY_HOUR, nightHour, type When } from './city/climate.ts';
import type { Season, Weather } from './city/light.ts';
import type { Pose, Rig } from './city/rig.ts';
import type { View } from './city/view.ts';
import { readLink, type Way } from './link.ts';
import type { Outside } from './outside.ts';

export interface Key {
  time: number;
  pose: Pose;
  day: boolean;
  smog: boolean;
  house: number | null;
  hour: number | null;
  season: Season | null;
  weather: Weather | null;
  way: Way | null;
}

const whenOf = ({ day, hour, season, weather }: Key): When => ({ season: season ?? 'winter', hour: hour ?? (day ? DAY_HOUR : nightHour(season ?? 'winter')), weather: weather ?? 'clear' });

export function readShot(script: string): Key[] {
  const keys: Key[] = [];
  for (const part of script.split(';').filter(Boolean)) {
    const [link, time] = part.split('@');
    const { pose, ...rest } = readLink(link);
    const before = keys.at(-1);
    const usual = rest.way ? { distance: 2, heading: 180, tilt: 0 } : { distance: 7000, heading: 180, tilt: 14 };
    // what a key leaves out stays as it was, but a height over the street is no distance to a map
    const kept = before && !before.way === !rest.way ? before.pose : { x: before?.pose.x ?? 0, y: before?.pose.y ?? 0 };
    keys.push({ time: Number(time ?? (before ? before.time + 4 : 0)), pose: { ...usual, ...kept, ...pose }, ...rest });
  }
  return keys.sort((a, b) => a.time - b.time);
}

/**
 * A smooth curve through the values that never swings past them (Fritsch and Carlson, 1980);
 * it starts, ends and turns back at rest.
 */
export function curve(times: number[], values: number[]): (t: number) => number {
  const n = times.length;
  const slope = values.slice(1).map((v, i) => (v - values[i]) / (times[i + 1] - times[i] || 1));
  const speed = values.map((_, i) => (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return (t) => {
    if (t <= times[0]) return values[0];
    if (t >= times[n - 1]) return values[n - 1];
    const i = times.findIndex((end) => end > t) - 1;
    const long = times[i + 1] - times[i];
    const s = (t - times[i]) / long;
    const [a, b] = [s * s * (3 - 2 * s), s * (1 - s)];
    return values[i] * (1 - a) + values[i + 1] * a + long * b * (speed[i] * (1 - s) - speed[i + 1] * s);
  };
}

/** Every number of the keys by itself: distances change by equal factors, turns take the short way round. */
function numbers(keys: Key[]): (t: number) => Pose {
  const times = keys.map((k) => k.time);
  const along = (of: (k: Key) => number) => curve(times, keys.map(of));
  let turned = keys[0]?.pose.heading ?? 0;
  const headings = keys.map(({ pose: { heading } }) => (turned += ((((heading - turned) % 360) + 540) % 360) - 180));
  const [x, y, zoom, tilt] = [along((k) => k.pose.x), along((k) => k.pose.y), along((k) => Math.log(k.pose.distance)), along((k) => k.pose.tilt)];
  const heading = curve(times, headings);
  return (t) => ({ x: x(t), y: y(t), distance: Math.exp(zoom(t)), heading: ((heading(t) % 360) + 360) % 360, tilt: tilt(t) });
}

/** The path of the camera over the map. */
export function path(keys: Key[], ground: (x: number, y: number) => number): (t: number) => Pose & { z: number } {
  const times = keys.map((k) => k.time);
  const at = numbers(keys);
  const z = curve(times, keys.map((k) => ground(k.pose.x, k.pose.y)));
  return (t) => {
    const pose = at(t);
    const { distance } = pose;
    let { x: px, y: py } = pose;
    // coming closer, the target must not race across the picture: what is left of the way shrinks with the distance
    const next = times.findIndex((end) => end > t);
    const [a, b] = [keys[next - 1]?.pose, keys[next]?.pose];
    if (a && b && Math.abs(Math.log(b.distance / a.distance)) > 0.7) {
      const closer = b.distance < a.distance;
      const [end, scale] = closer ? [b, distance / a.distance] : [a, distance / b.distance];
      px = end.x + (px - end.x) * scale;
      py = end.y + (py - end.y) * scale;
    }
    return { ...pose, x: px, y: py, z: z(t) };
  };
}

/** Neighbours of the same sort: over the map or in the streets. */
export function runs(keys: Key[]): Key[][] {
  const out: Key[][] = [];
  for (const k of keys) {
    const last = out.at(-1);
    if (last && !last[0].way === !k.way) last.push(k);
    else out.push([k]);
  }
  return out;
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RAD = Math.PI / 180;

export async function shoot(script: string, size: string | null, { city, rig, view, climate, outside }: { city: City; rig: Rig; view: View; climate: Climate; outside: Outside }): Promise<void> {
  const [width, height] = (size?.match(/^(\d+)x(\d+)$/)?.slice(1) ?? [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio]).map(Number);
  document.documentElement.dataset.shot = '';
  const canvas = view.renderer.domElement;
  canvas.style.aspectRatio = `${width} / ${height}`;
  view.resize(width, height);
  rig.resize(width / height);
  city.rise = 0;

  const keys = readShot(script);
  const times = keys.map((k) => k.time);
  const houses: (House | null)[] = [];
  const seconds = times.at(-1) ?? 0;
  const ways = new Map<Key, (t: number) => Pose & { z?: number }>();
  for (const run of runs(keys)) {
    const way = run[0].way ? numbers(run) : path(run, (x, y) => city.height(x, y));
    for (const k of run) ways.set(k, way);
  }
  const streets = keys.some((k) => k.way) ? await outside.film() : null;
  const { camera } = rig;
  let before = Infinity;

  /** Puts the eye into the street and waits for everything that a visitor would see arriving; `share` = how far it is down there. */
  const stroll = async (at: Pose, share: number, dt: number): Promise<void> => {
    const { down, between, sightOf, look, lens, nearness, HIGH } = streets!;
    const { street, lifts } = down;
    const { x, y, distance: over, heading, tilt } = at;
    const above = sightOf(camera);
    // a walker climbs the steps of a landmark, a bird does not
    const bird = Math.min(Math.max(over / 10 - 0.2, 0), 1);
    const stand = () => {
      look(camera, x, y, street.height(x, y) * (1 - bird) + city.height(x, y) * bird + Math.max(over - 0.3, 0.3), heading, tilt);
      lens(camera);
      if (share < 1) between(camera, above, sightOf(camera), share, city.height(camera.position.x, camera.position.y));
    };
    stand();
    view.walk = share * nearness(over);
    if (over > HIGH) {
      if (street.open) street.leave();
      return;
    }
    street.life.sky({ ...climate.when, hour: climate.hour });
    street.update(x, y, camera, dt);
    while (!street.whole) {
      await pause(4);
      stand();
      street.update(x, y, camera);
    }
    lifts?.run(dt);
    lifts?.update(camera);
  };

  const draw = async (t: number): Promise<void> => {
    const next = times.findIndex((time) => time > t);
    const [from, to] = next < 0 ? [keys.length - 1, keys.length - 1] : [Math.max(next - 1, 0), next];
    const on = (of: (k: Key) => boolean) => curve(times, keys.map((k) => Number(of(k))))(t);
    const u = city.uniforms;
    const part = from === to ? 1 : Math.min(Math.max((t - times[from]) / (times[to] - times[from] || 1), 0), 1);
    const eased = part * part * (3 - 2 * part);
    climate.at(whenOf(keys[from]), whenOf(keys[to]), eased);
    const dt = t > before && t < before + 0.2 ? t - before : 0;
    before = t;
    const [a, b] = [ways.get(keys[from])!(t), ways.get(keys[to])!(t)];
    const [map, eye] = [keys[from].way ? b : a, keys[from].way ? a : b];
    const share = !keys[from].way === !keys[to].way ? Number(!!keys[from].way) : keys[from].way ? 1 - eased : eased;
    view.walk = 0;
    if (share < 1) rig.look(map, map.z ?? 0);
    if (share > 0) await stroll(eye, share, dt);
    else if (streets?.down.street.open) streets.down.street.leave();
    city.light(climate.light, climate.growth, view.walk);
    while (city.shading) await pause(2);
    view.exposure = climate.light.exposure;
    view.night = climate.light.lamps;
    // smog gathers everywhere at once and leaves with the wind
    const smog = on((k) => k.smog);
    if (keys[from].smog && !keys[to].smog) u.uSmog.value.set(1, 32000 - 45000 * smog);
    else u.uSmog.value.set(smog, -20000);
    const house = houses[from] ?? houses[to];
    if (house) city.focus(house);
    u.uDuck.value = house ? on((k) => k.house !== null) : 0;
    u.uDim.value = 1 - 0.9 * u.uDuck.value;
    let [focus, reach] = [rig.ground(0.5, 0.6), map.distance];
    if (share > 0) {
      const far = 160 + eye.distance * 2;
      focus = camera.position.clone().setX(eye.x + Math.sin(eye.heading * RAD) * far).setY(eye.y + Math.cos(eye.heading * RAD) * far);
      reach = Math.min(640 + eye.distance * 6, 6000);
    }
    city.update(camera, t, height, focus, reach);
    view.render(city.scene, camera);
  };

  const grab = async (t: number, type = 'image/jpeg', quality = 0.98): Promise<string> => {
    await draw(t);
    // the picture is taken in the same breath: the browser may clear the canvas afterwards
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    const bytes = new Uint8Array(await blob!.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };

  const ready = (async () => {
    await city.addMarks();
    await city.addSmallRoads();
    await city.fall.prepare();
    await Promise.all(city.index.tiles.map((_, i) => city.fetchTile(i)));
    for (const k of keys) houses.push(k.house === null ? null : await city.byId(k.house, k.pose.x, k.pose.y));
    // in the streets some things come over several pictures: signs, trees far away
    for (let i = 0; i < (streets ? 40 : 1); i++) await draw(0);
    canvas.classList.add('ready');
  })();
  Object.assign(window, { shot: { ready, seconds, draw, grab } });
  await ready;
}
