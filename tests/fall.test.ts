import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, RawShaderMaterial, Scene, Vector4 } from 'three';
import type { City } from '../web/src/city/city.ts';
import { BOXES, Fall, flashAt, PACES, ROUND } from '../web/src/city/fall.ts';
import { lightAt, sunOf, type Weather } from '../web/src/city/light.ts';

/** As much of a city as rain needs. */
function storm(calm = false) {
  const uniforms = { uPixel: { value: 0.001 }, uAbove: { value: 2 }, uStorm: { value: new Vector4() }, uBolt: { value: new Vector4() } };
  const city = { scene: new Scene(), uniforms, calm, height: () => 800, material: (_v: string, _f: string, own: object) => new RawShaderMaterial({ uniforms: { ...own } }) };
  // a graphics card that is done at once
  const fall = new Fall(city as unknown as City, { compileAsync: async () => {}, properties: { get: () => ({}) } } as never, 100);
  const camera = new PerspectiveCamera();
  const sky = (w: Weather) => lightAt(sunOf('summer', 14), w);
  return { city, fall, camera, sky };
}
const passes = () => new Promise((r) => setTimeout(r, 0));

test('nobody sees where the way of the drops starts again', () => {
  for (const box of BOXES) for (const pace of PACES) assert.equal((ROUND * pace) % box, 0, `${box} m, ${pace}`);
});

test('a lightning never flashes more than twice, and then it is dark again', () => {
  let [rises, before] = [0, 0];
  for (let t = 0; t < 1.2; t += 1 / 120) {
    const now = flashAt(t);
    assert.ok(now >= 0 && now <= 1.05, `${now}`);
    if (now > before + 0.05) rises++;
    before = now;
  }
  assert.equal(rises, 2);
  assert.equal(flashAt(1), 0);
  assert.equal(flashAt(-1), 0);
});

test('it falls only when the weather says so', async () => {
  const { city, fall, camera, sky } = storm();
  const seen = () => city.scene.children.filter((m) => m.visible).length;
  fall.step(0, camera, sky('clear'), 1);
  await passes();
  fall.step(0.02, camera, sky('clear'), 1);
  assert.equal(seen(), 0);
  fall.step(0.04, camera, sky('rain'), 1);
  await passes();
  fall.step(0.06, camera, sky('rain'), 1);
  assert.equal(seen(), 1);
  assert.ok(city.uniforms.uStorm.value.x > 0.5 && city.uniforms.uStorm.value.y === 0);
  fall.step(0.08, camera, sky('snow'), 1);
  assert.ok(city.uniforms.uStorm.value.y > 0.5 && city.uniforms.uStorm.value.x === 0);
});

test('a storm strikes again and again, not too often, and always somewhere on the map', () => {
  const { city, fall, camera, sky } = storm();
  const at: number[] = [];
  let now = 0;
  fall.onStrike = (far) => {
    assert.ok(far > 2000 && far < 7500, `${far}`);
    assert.ok(Math.abs(Math.hypot(city.uniforms.uBolt.value.x, city.uniforms.uBolt.value.y) - far) < 1);
    at.push(now);
  };
  for (; now < 120; now += 1 / 30) fall.step(now, camera, sky('storm'), 1);
  assert.ok(at.length > 5 && at.length < 18, `${at.length} in two minutes`);
  assert.ok(at.slice(1).every((t, i) => t - at[i] > 6));
  // rain without a storm has none
  const many = at.length;
  for (; now < 180; now += 1 / 30) fall.step(now, camera, sky('rain'), 1);
  assert.equal(at.length, many);
});

test('whoever has asked for less movement sees neither drops nor flashes', async () => {
  const { city, fall, camera, sky } = storm(true);
  let heard = 0;
  fall.onStrike = () => heard++;
  for (let t = 0; t < 20; t += 1 / 30) {
    fall.step(t, camera, sky('storm'), 1);
    if (t < 0.1) await passes();
    assert.equal(city.uniforms.uStorm.value.w, 0);
    assert.ok(city.scene.children.every((m) => !m.visible));
  }
  assert.ok(heard > 0, 'the thunder is still there');
});
