/**
 * Camera moves for recording. Every frame depends on the time alone, so a film can be drawn
 * slower than it plays, twice the same and in any size.
 *
 *   ?shot=43.2572,76.9280,9000,176,13@0;43.2380,76.9455,900,180,22@6;43.2380,76.9455,900,180,22,day@9&size=1080x1920
 *
 * A key is what follows the # in a shared link plus the second it is reached. Between two keys
 * the camera, the light (day), the smog (smog) and the chosen house (w123…) go over smoothly.
 * The page then offers `shot` to whoever holds the camera, see scripts/record.ts:
 *   await shot.ready; shot.seconds; shot.draw(second); await shot.grab(second)
 */
import type { City, House } from './city/city.ts';
import type { Pose, Rig } from './city/rig.ts';
import type { View } from './city/view.ts';
import { readLink } from './link.ts';

export interface Key {
  time: number;
  pose: Pose;
  day: boolean;
  smog: boolean;
  house: number | null;
}

export function readShot(script: string): Key[] {
  const keys: Key[] = [];
  for (const part of script.split(';').filter(Boolean)) {
    const [link, time] = part.split('@');
    const { pose, ...rest } = readLink(link);
    const before = keys.at(-1);
    keys.push({ time: Number(time ?? (before ? before.time + 4 : 0)), pose: { x: 0, y: 0, distance: 7000, heading: 180, tilt: 14, ...before?.pose, ...pose }, ...rest });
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

/** The path of the camera: distances change by equal factors, turns take the short way round. */
export function path(keys: Key[], ground: (x: number, y: number) => number): (t: number) => Pose & { z: number } {
  const times = keys.map((k) => k.time);
  const along = (of: (k: Key) => number) => curve(times, keys.map(of));
  let turned = keys[0]?.pose.heading ?? 0;
  const headings = keys.map(({ pose: { heading } }) => (turned += ((((heading - turned) % 360) + 540) % 360) - 180));
  const [x, y, zoom, tilt] = [along((k) => k.pose.x), along((k) => k.pose.y), along((k) => Math.log(k.pose.distance)), along((k) => k.pose.tilt)];
  const heading = curve(times, headings);
  const z = along((k) => ground(k.pose.x, k.pose.y));
  return (t) => {
    const distance = Math.exp(zoom(t));
    let [px, py] = [x(t), y(t)];
    // coming closer, the target must not race across the picture: what is left of the way shrinks with the distance
    const i = Math.max(times.findIndex((end) => end > t) - 1, 0);
    const [a, b] = [keys[i]?.pose, keys[i + 1]?.pose];
    if (a && b && t > times[i] && Math.abs(Math.log(b.distance / a.distance)) > 0.7) {
      const closer = b.distance < a.distance;
      const [end, scale] = closer ? [b, distance / a.distance] : [a, distance / b.distance];
      px = end.x + (px - end.x) * scale;
      py = end.y + (py - end.y) * scale;
    }
    return { x: px, y: py, distance, heading: ((heading(t) % 360) + 360) % 360, tilt: tilt(t), z: z(t) };
  };
}

export async function shoot(script: string, size: string | null, { city, rig, view }: { city: City; rig: Rig; view: View }): Promise<void> {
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

  const draw = (t: number): void => {
    const camera = path(keys, (x, y) => city.height(x, y))(t);
    const next = times.findIndex((time) => time > t);
    const [from, to] = next < 0 ? [keys.length - 1, keys.length - 1] : [Math.max(next - 1, 0), next];
    const on = (of: (k: Key) => boolean) => curve(times, keys.map((k) => Number(of(k))))(t);
    const u = city.uniforms;
    const night = 1 - on((k) => k.day);
    if (night > 0.5 !== u.uNight.value > 0.5) city.relight();
    u.uNight.value = view.night = night;
    // smog gathers everywhere at once and leaves with the wind
    const smog = on((k) => k.smog);
    if (keys[from].smog && !keys[to].smog) u.uSmog.value.set(1, 32000 - 45000 * smog);
    else u.uSmog.value.set(smog, -20000);
    const house = houses[from] ?? houses[to];
    if (house) city.focus(house);
    u.uDuck.value = house ? on((k) => k.house !== null) : 0;
    u.uDim.value = 1 - 0.9 * u.uDuck.value;
    rig.look(camera, camera.z);
    city.update(rig.camera, t, height, rig.ground(0.5, 0.6), camera.distance);
    view.render(city.scene, rig.camera);
  };

  const grab = async (t: number, type = 'image/jpeg', quality = 0.98): Promise<string> => {
    draw(t);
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
    await Promise.all(city.index.tiles.map((_, i) => city.fetchTile(i)));
    for (const k of keys) houses.push(k.house === null ? null : await city.byId(k.house, k.pose.x, k.pose.y));
    draw(0);
    canvas.classList.add('ready');
  })();
  Object.assign(window, { shot: { ready, seconds, draw, grab } });
  await ready;
}
