import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, RawShaderMaterial, Scene, Vector3 } from 'three';
import type { City } from '../web/src/city/city.ts';
import { Pins, sizeAt } from '../web/src/city/pins.ts';
import type { Egg, Eggs } from '../web/src/eggs.ts';
import { json } from './streets.ts';

const [WIDE, TALL] = [1200, 750];
const egg = (id: string, x: number, y: number, kind: Egg['kind'] = 'fact') => ({ id, kind, x, y }) as Egg;

/** A plain with a ridge from west to east at y = -3000, seen from the north. */
async function table(all: Egg[], found: string[] = []) {
  const eggs = { all, found: new Set(found), shown: new Set<string>() };
  const city = { scene: new Scene(), height: (_x: number, y: number) => (Math.abs(y + 3000) < 200 ? 1500 : 0), material: (_v: string, _f: string, own: object) => new RawShaderMaterial({ uniforms: { ...own } }) };
  const pins = new Pins(city as unknown as City, eggs as unknown as Eggs);
  await pins.ready({ compileAsync: async () => {}, properties: { get: () => ({}) } } as never);
  const camera = new PerspectiveCamera(42, WIDE / TALL, 10, 90000);
  camera.up.set(0, 0, 1);
  camera.position.set(0, 3000, 1200);
  camera.lookAt(new Vector3(0, 0, 0));
  camera.updateMatrixWorld();
  const run = (seconds: number, on = true) => {
    for (let t = 0; t < seconds; t += 1 / 30) pins.step(1 / 30, camera, TALL, 1.5, on);
  };
  const pick = (x: number, y: number, reach = 14) => pins.pick(camera, x, y, WIDE, TALL, reach)?.egg.id ?? null;
  const lots = () => city.scene.children.map((m) => (m as unknown as { geometry: { instanceCount: number } }).geometry.instanceCount);
  return { eggs, pins, run, pick, lots, camera };
}

test('whoever searches sees what they have found, whoever wants to look sees everything', async () => {
  const { eggs, pins, run, lots } = await table([egg('a', 0, 0), egg('b', 500, 0), egg('c', -500, 0, 'wonder')], ['b']);
  run(1);
  assert.deepEqual([pins.count, lots()], [1, [0, 1]], 'one apple core');
  pins.all = true;
  run(1);
  assert.deepEqual([pins.count, lots()], [3, [2, 1]]);
  assert.equal(pins.moving, false);
  // what a guide has shown is eaten too, but it has not been found
  eggs.shown.add('a');
  run(0.1);
  assert.deepEqual(lots(), [1, 2]);
  pins.all = false;
  run(1);
  assert.deepEqual([pins.count, lots()], [1, [0, 1]]);
});

test('in the street none of them hangs there', async () => {
  const { pins, run } = await table([egg('a', 0, 0)]);
  pins.all = true;
  run(1);
  assert.equal(pins.count, 1);
  run(0.4, false);
  assert.equal(pins.count, 0);
});

test('they come in a wave from the middle', async () => {
  const { pins, run } = await table([egg('far', 9000, 0), egg('near', 100, 0)]);
  pins.wave(0, 0);
  pins.all = true;
  run(0.5);
  assert.equal(pins.count, 1);
  run(3);
  assert.equal(pins.count, 2);
});

test('a finger gets the one that is under it', async () => {
  const { pins, run, pick } = await table([egg('middle', 0, 0), egg('beside', -160, 0)]);
  assert.equal(pick(WIDE / 2, TALL / 2), null, 'nothing hangs there yet');
  pins.all = true;
  run(1);
  // its foot is in the middle of the picture, the apple a little above
  assert.equal(pick(WIDE / 2, TALL / 2 - 12), 'middle');
  assert.equal(pick(WIDE / 2 + 45, TALL / 2 - 12), 'beside', 'west is on the right for whoever looks south');
  assert.equal(pick(WIDE / 2, TALL / 2 + 120), null);
  assert.equal(pick(WIDE / 2, TALL / 2 + 30, 60), 'middle', 'a finger is wider than a pointer');
});

test('nobody presses an apple behind a mountain', async () => {
  const { pins, run, pick, camera } = await table([egg('behind', 0, -6000), egg('before', 300, -1000)]);
  pins.all = true;
  run(1);
  const at = (x: number, y: number) => {
    const v = new Vector3(x, y, 0).project(camera);
    return [(v.x * 0.5 + 0.5) * WIDE, (0.5 - v.y * 0.5) * TALL - 10] as const;
  };
  assert.equal(pick(...at(0, -6000)), null);
  assert.equal(pick(...at(300, -1000)), 'before');
});

test('near and far an apple is as large as a fingertip', () => {
  assert.equal(sizeAt(300), 34);
  assert.equal(sizeAt(60000), 17);
  assert.ok(sizeAt(3000) < 34 && sizeAt(3000) > 17);
});

test('everything that is hidden has a place on the map', () => {
  const { notes, wonders } = json('notes.json') as { notes: Egg[]; wonders: Egg[] };
  for (const e of [...notes, ...wonders]) assert.ok(Math.abs(e.x) < 30000 && Math.abs(e.y) < 30000, e.id);
});
