/**
 * A stand for whatever moves, only in `npm run dev`: /stand-life.html
 *
 *   ?cars=0:1:-3:0:90:0.2,…      vehicles that drive: model:state:x:y:turned°:tone
 *   &folk=0.13:1:-1:0:180:1.3,…  people: look:size:x:y:turned°:metres a second; `folk=24` = so many, all different, in rows
 *   &beasts=leopard:0:0:90:0:0,… name:x:y:turned°:metres a second:pose[:dice[:size]]
 *   &from=0.5&speed=1.3&turn=180 for the rows: the first look, how fast, where they look
 *   &eagle=0:0:0:1:0.3&high=30   heading:pitch:bank:how hard it beats its wings:place in the stroke, metres over the ground
 *   &birds=0:0:3:12,2:4:2:-3    x:y:metres to the edge:how many (less than nothing: mynas); &after=5 stops them after so many seconds, &fear=3
 *   &hour=16&season=winter&weather=clear, &x= &y= &z= &look=0,0,1 &fov= as on the stand for things
 *   &props=tram:0:0:90,…         a surprise of wonder-things.ts: name:x:y:turned°:how close somebody is, 0..1; the tram drives 8 m a second and stays where it is
 *   &treat=baursaks              what falls from the sky, or `salute` over the middle: treats.ts
 *   &t=3.2                       the clock stands still at this second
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
import { Things } from './things.ts';
import { BEAST, BEASTS, Beasts } from './beasts.ts';
import { Birds, Eagle } from './birds.ts';
import { Folk, PERSON } from './folk.ts';
import { Treats } from './treats.ts';
import { UNDER, Underneath } from './vehicle-ground.ts';
import { PROPS, type Rows, WONDER_KINDS } from './wonder-things.ts';

const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);
const list = (name: string) => (asked.get(name) ?? '').split(',').filter(Boolean);
const canvas = document.querySelector<HTMLCanvasElement>('#stand')!;
const view = new View(canvas);
const climate = new Climate({ hour: number('hour', 16), season: (asked.get('season') ?? 'summer') as Season, weather: (asked.get('weather') ?? 'clear') as Weather });
const city = new City(view.renderer, './data/', { detail: 1, plan: 256, trees: [0, 1], drops: 0, light: climate.light, growth: climate.growth });

// a square of asphalt between lawns instead of a city
const Z = 800;
const ground: GroundData = { west: -4096, south: -4096, step: 64, size: 129, z: new Float32Array(129 * 129).fill(Z) };
city.ground = ground;
city.index = { timestamp: '', tile: 2000, city: { buildings: 0, guessed: 0 }, map: { buildings: 0, guessed: 0 }, tiles: [], streets: [] };
city.marks = [];
const street = new Street(city, view.renderer, './data/', { texels: 512, cells: 10, stuff: 1024, shadow: 2048, life: { cars: 0, cars_: 0, people: 0, people_: 0 }, sights: [] });
await street.settle();

const things: Record<string, number[]> = {};
const under: number[] = [];
for (const text of list('cars')) {
  const [model, state = 1, x = 0, y = 0, turn = 0, tone = 0.2] = text.split(':').map(Number);
  (things.car ??= []).push(x, y, Z, (turn * Math.PI) / 180, 1, tone, 100 + model, state);
  under.push(x, y, Z, (turn * Math.PI) / 180, 0, 0, model, state);
}
// whoever drives throws no shadow into the pictures of the sun
for (const m of (street as unknown as { things: { kinds: ConstructorParameters<typeof Things>[3] } }).things.kinds.car.models) m.shade = false;
const underneath = new Underneath(city, street.uniforms);

const people: number[][] = list('folk').map((text) => text.split(':').map(Number));
if (people.length === 1 && people[0].length === 1) {
  const n = people.pop()![0];
  const wide = number('wide', 8);
  for (let i = 0; i < n; i++) people.push([(number('from', 0.013) + i * 0.0617) % 1, i % 9 === 5 ? 0.68 : 1, ((i % wide) - (wide - 1) / 2) * number('gap', 0.95), Math.floor(i / wide) * 1.6, number('turn', 180), number('speed', 1.3)]);
}
const folk = new Folk(city, null as never, street.uniforms);
const walkers = new Float32Array(people.length * PERSON);

const animals = Float32Array.from(list('beasts').flatMap(text => {
  const [name, ...args] = text.split(':');
  const [x = 0, y = 0, turn = 0, speed = 0, pose = 0, dice = 0.5, size = 1] = args.map(Number);
  return [x, y, Z, turn * Math.PI / 180, size, BEASTS.findIndex(b => b === name), 0, speed, pose, dice];
}));
const beasts = animals.length ? new Beasts(city, street.uniforms) : null;

const soars = asked.get('eagle')?.split(':').map(Number);
const eagle = soars ? new Eagle(city, street.uniforms) : null;
if (eagle) eagle.visible = true;

const props = list('props').map((text) => text.split(':'));
const treats = asked.has('treat') ? new Treats(city, street.uniforms) : null;
if (asked.get('treat') === 'salute') treats!.salute(0, 0, 60);
else treats?.baursaks(60);
let treated = 0;
const wonders = props.length ? new Things(city, null as never, street.uniforms, WONDER_KINDS, true) : null;

let seed = number('seed', 7);
const dice = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const birds = asked.has('birds') ? new Birds(city, null as never, street.uniforms, dice) : null;
birds?.flock(Float32Array.from(list('birds').flatMap((text) => text.split(':').map(Number))));
let lived = 0;
let before = 0;

const N = 512;
for (let j = -1; j <= 1; j++) {
  for (let i = -1; i <= 1; i++) {
    const near = new Uint8Array(N * N * 4);
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) near.set([255 * Number(Math.abs(j * 125 + (y / N) * 125) < number('road', 14)), 0, 255, 220], o);
    const own = i === 0 && j === 0;
    const block: BlockData = {
      x: i * 125, y: j * 125, z: Z, near, kind: new Uint8Array(N * N), tint: new Uint8Array(N * N), solid: new Uint8Array((N * N) / 4).fill(255), roofs: new Uint8Array(32 * 32), ground: new Float32Array(121 * 4),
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
canvas.onpointermove = (e) => {
  if (!e.buttons) return;
  const d = eye.clone().sub(look);
  d.applyAxisAngle(new Vector3(0, 0, 1), -e.movementX * 0.006);
  eye.copy(look).add(d);
  eye.z = Math.max(eye.z + e.movementY * 0.03, Z + 0.1);
};
canvas.onwheel = (e) => eye.sub(look).multiplyScalar(Math.exp(e.deltaY * 0.001)).add(look);

let drawn = 0;
function draw(now: number): void {
  requestAnimationFrame(draw);
  const time = asked.has('t') ? number('t', 0) : now / 1000;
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
  underneath.draw(Float32Array.from(under), under.length / UNDER);
  people.forEach(([look_, size = 1, x = 0, y = 0, turn = 180, speed = 0], i) => walkers.set([x, y, Z, (turn * Math.PI) / 180, size, look_, 3 + i * 0.37 + time * (speed || 0.2), speed], i * PERSON));
  folk.draw(walkers, people.length);
  for (let i = 0; i < animals.length; i += BEAST) animals[i + 6] = time * animals[i + 7];
  beasts?.draw(animals, animals.length / BEAST);
  if (birds) {
    if (asked.has('after')) {
      for (; lived < number('after', 0); lived += 1 / 60) {
        birds.fear = lived < number('calm', 0) ? 0 : number('fear', 3);
        birds.update(camera, 1 / 60, walkers, people.length);
      }
    } else birds.fear = number('fear', 3);
    birds.update(camera, asked.has('after') ? 0 : now / 1000 - before, walkers, people.length);
    before = now / 1000;
  }
  if (wonders) {
    const rows: Rows = {};
    for (const [name, x = 0, y = 0, turn = 0, near = 0] of props) for (const [kind, row] of Object.entries(PROPS[name as keyof typeof PROPS]({ x: +x, y: +y, z: Z, turn: (+turn * Math.PI) / 180 }, time, time * 8, +near))) (rows[kind] ??= []).push(...row);
    wonders.show(Object.fromEntries(Object.entries(rows).map(([kind, row]) => [kind, Float32Array.from(row)])));
    wonders.update(camera);
  }
  if (treats) {
    for (; asked.has('t') && treated < time; treated += 1 / 60) treats.update(camera, 1 / 60);
    if (!asked.has('t')) treats.update(camera, Math.min(time - treated, 0.1));
    treated = time;
  }
  if (soars) eagle!.place(0, 0, Z + number('high', 30), soars[0] ?? 0, soars[1] ?? 0, soars[2] ?? 0, soars[3] ?? 0, soars[4]);
  city.update(camera, time, canvas.height, new Vector3(), 600);
  view.render(city.scene, camera);
  Object.assign(window, { drawn: ++drawn, stand: { city, street, view, climate, camera } });
}
requestAnimationFrame(draw);
