/**
 * A stand for the things of a street, only in `npm run dev`: /stand.html
 *
 *   ?show=lamp,car,car,bench     what stands in a row, by the names in models.ts; `kind:a:b:tone` picks one of several
 *   &trees=0,1,2,3,4,5           species of trees behind them
 *   &hour=16&season=winter&weather=clear&light=1 (a lamp over everything at night)
 *   &x=0&y=-9&z=1.7&look=0,0,1&fov=45   where the eye is and what it looks at
 *   &gap=4                       metres between two things
 *
 * The light, the materials and the shaders are the ones of the real street.
 */
import { Vector3 } from 'three';
import { City } from '../city/city.ts';
import { Climate } from '../city/climate.ts';
import type { GroundData } from '../city/ground.ts';
import type { Season, Weather } from '../city/light.ts';
import { Rig } from '../city/rig.ts';
import { View } from '../city/view.ts';
import type { BlockData } from './block.ts';
import { Mold } from './mold.ts';
import { Street } from './street.ts';

const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);
const canvas = document.querySelector<HTMLCanvasElement>('#stand')!;
const view = new View(canvas);
const climate = new Climate({ hour: number('hour', 16), season: (asked.get('season') ?? 'summer') as Season, weather: (asked.get('weather') ?? 'clear') as Weather });
const city = new City(view.renderer, './data/', { detail: 1, plan: 256, trees: [0, 1], drops: 0, light: climate.light, growth: climate.growth });

// a plain of asphalt between two lawns instead of a city
const Z = 800;
const ground: GroundData = { west: -4096, south: -4096, step: 64, size: 129, z: new Float32Array(129 * 129).fill(Z) };
city.ground = ground;
city.index = { timestamp: '', tile: 2000, city: { buildings: 0, guessed: 0 }, map: { buildings: 0, guessed: 0 }, tiles: [], streets: [] };
city.marks = [];
const street = new Street(city, view.renderer, './data/', { texels: 512, cells: 10, stuff: 1024, shadow: 2048, life: { cars: 0, cars_: 0, people: 0, people_: 0 } });
await street.settle();

const things: Record<string, number[]> = {};
const gap = number('gap', 4);
const put = (kind: string, x: number, y: number, a = 0, b = 0, tone = 0.4, turn = Math.PI) => (things[kind] ??= []).push(x, y, Z, turn, 1, tone, a, b);
const row = (asked.get('show') ?? '').split(',').filter(Boolean);
row.forEach((text, i) => {
  const [kind, a = '0', b = '0', tone = String((i * 0.37 + 0.1) % 1), turn = '180'] = text.split(':');
  put(kind, (i - (row.length - 1) / 2) * gap, 0, Number(a), Number(b), Number(tone), (Number(turn) * Math.PI) / 180);
});
const trees = (asked.get('trees') ?? '').split(',').filter(Boolean).map(Number);
const wide = number('treegap', 9);
trees.forEach((sort, i) => put('tree', (i - (trees.length - 1) / 2) * wide, number('treey', 0), sort, 0, (i * 0.37 + 0.1) % 1, i));
if (number('light', 0)) put('lamp', 4, -4, 9);

const N = 512;
for (let j = -1; j <= 1; j++) {
  for (let i = -1; i <= 1; i++) {
    const near = new Uint8Array(N * N * 4);
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) near.set([255 * Number(Math.abs(j * 125 + (y / N) * 125) < number('road', 6)), 0, 255, 220], o);
    const own = i === 0 && j === 0;
    const block: BlockData = {
      x: i * 125, y: j * 125, z: Z, near, kind: new Uint8Array(N * N), tint: new Uint8Array(N * N), solid: new Uint8Array((N * N) / 4).fill(255), roofs: new Uint8Array(32 * 32), ground: new Float32Array(121 * 3),
      still: new Mold(0, 0, 0).done(), marks: new Mold(0, 0, 0).done(), things: own ? Object.fromEntries(Object.entries(things).map(([k, v]) => [k, Float32Array.from(v)])) : {}, walks: [], signs: [], plates: new Float32Array(0), flocks: new Float32Array(0),
    };
    street.put(i, j, block);
  }
}

const rig = new Rig(canvas, () => Z);
rig.asleep = true;
const camera = rig.camera;
const eye = new Vector3(number('x', 0), number('y', -9), Z + number('z', 1.7));
const [lx = 0, ly = 0, lz = 1] = (asked.get('look') ?? '0,0,1').split(',').map(Number);
const look = new Vector3(lx, ly, Z + lz);
function resize(): void {
  view.resize(Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio));
  camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', resize);
resize();
let turned = 0;
canvas.onpointermove = (e) => {
  if (!e.buttons) return;
  const d = eye.clone().sub(look);
  d.applyAxisAngle(new Vector3(0, 0, 1), -e.movementX * 0.006);
  eye.copy(look).add(d);
  eye.z = Math.max(eye.z + e.movementY * 0.03, Z + 0.1);
  turned++;
};
canvas.onwheel = (e) => eye.sub(look).multiplyScalar(Math.exp(e.deltaY * 0.001)).add(look);

function draw(now: number): void {
  requestAnimationFrame(draw);
  city.light(climate.light, climate.growth);
  view.exposure = climate.light.exposure;
  view.night = climate.light.lamps;
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.fov = number('fov', 45);
  camera.near = 0.1;
  camera.far = 9000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  street.stand(camera);
  city.update(camera, asked.has('still') ? 0 : now / 1000, canvas.height, new Vector3(), 600);
  view.render(city.scene, camera);
  Object.assign(window, { drawn: Number(((window as unknown as { drawn?: number }).drawn ?? 0) + 1), stand: { city, street, view, climate, camera, turned } });
}
requestAnimationFrame(draw);
