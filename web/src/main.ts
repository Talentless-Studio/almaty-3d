import { City } from './city/city.ts';
import { Rig } from './city/rig.ts';
import { View } from './city/view.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#city')!;
const view = new View(canvas);
const city = new City(view.renderer, new URL('./data/', document.baseURI).href, { hidden: [], detail: 1.1 });
const rig = new Rig(canvas, (x, y) => city.height(x, y));
rig.set({ x: 300, y: -1500, distance: 7000, heading: 176, tilt: 13 });

const size = () => {
  const ratio = Math.min(devicePixelRatio, 2);
  view.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio));
  rig.resize(innerWidth / innerHeight);
};
addEventListener('resize', size);
size();

let last = performance.now();
const frame = (now: number) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  rig.step(now / 1000, dt);
  const focus = rig.ground(0.5, 0.6);
  city.pull((t) => Math.hypot(t.x + 1000 - rig.pose.x, t.y + 1000 - rig.pose.y), 6);
  city.update(rig.camera, now / 1000, canvas.height, focus, rig.pose.distance);
  view.render(city.scene, rig.camera);
  requestAnimationFrame(frame);
};
await city.start();
requestAnimationFrame(frame);
void city.addSmallRoads();
Object.assign(window, { app: { city, rig, view } });
