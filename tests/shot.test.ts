import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curve, path, readShot, runs } from '../web/src/shot.ts';

const flat = () => 800;

test('keys are links with seconds', () => {
  const keys = readShot('43.238,76.9455,7000,176,13@0;43.238,76.9455,400,180,20,w755386747@5;43.238,76.9455,400,180,20,day,smog@8');
  assert.deepEqual(keys.map((k) => [k.time, k.pose.distance, k.house, k.day, k.smog]), [[0, 7000, null, false, false], [5, 400, 755386747, false, false], [8, 400, null, true, true]]);
});

test('a key in the street says how high the eye is and how far it looks up', () => {
  const keys = readShot('43.238,76.9455,7000,176,13@0;43.2433,76.9575,2,100,-4,walk,t16,summer@4;43.2436,76.9575,2,90,0,walk@9;43.24,76.95,90,180,-20,fly@12;43.24,76.95@16');
  assert.deepEqual(keys.map((k) => k.way), [null, 'walk', 'walk', 'fly', null]);
  assert.deepEqual(keys.slice(1, 4).map(({ pose: { distance, heading, tilt } }) => [distance, heading, tilt]), [[2, 100, -4], [2, 90, 0], [90, 180, -20]]);
  // back on the map two metres are no distance to look from
  assert.deepEqual([keys[4].pose.distance, keys[4].pose.tilt], [7000, 14]);
  assert.deepEqual(runs(keys).map((r) => r.length), [1, 3, 1]);
});

test('the curve passes through its points and never swings past them', () => {
  const [times, values] = [[0, 1, 2, 5, 6], [10, 0, 0, 3, 2.5]];
  const f = curve(times, values);
  times.forEach((t, i) => assert.ok(Math.abs(f(t) - values[i]) < 1e-9));
  for (let t = -1; t < 7; t += 0.01) {
    const i = Math.min(Math.max(times.findIndex((end) => end > t) - 1, 0), 3);
    const [lo, hi] = t >= 6 ? [2.5, 2.5] : [Math.min(values[i], values[i + 1]), Math.max(values[i], values[i + 1])];
    assert.ok(f(t) >= lo - 1e-9 && f(t) <= hi + 1e-9, `${t}: ${f(t)}`);
  }
});

test('the camera arrives where the keys say', () => {
  const keys = readShot('43.2246,76.9492,7000,350,13@0;43.25797,76.94668,330,10,15@4;43.25,76.95,2000,30,30@7');
  const at = path(keys, flat);
  for (const { time, pose } of keys) {
    const p = at(time);
    assert.ok(Math.hypot(p.x - pose.x, p.y - pose.y) < 0.01, `x, y at ${time}`);
    assert.ok(Math.abs(p.distance - pose.distance) < 0.01 && Math.abs(p.tilt - pose.tilt) < 0.01);
    assert.ok(Math.abs(p.heading - pose.heading) < 0.01);
  }
});

test('from 350° to 10° the camera turns 20°, not 340°', () => {
  const at = path(readShot('43.238,76.9455,1000,350,20@0;43.238,76.9455,1000,10,20@2'), flat);
  for (let t = 0; t <= 2; t += 0.1) {
    const { heading } = at(t);
    assert.ok(heading >= 350 || heading <= 10, `${heading}`);
  }
});

test('no jumps between neighbouring frames', () => {
  const at = path(readShot('43.2246,76.9492,7000,176,13@0;43.25797,76.94668,330,180,15@4;43.25797,76.94668,330,200,15@6;43.2,76.9,9000,180,10@10'), flat);
  let before = at(0);
  for (let t = 1 / 60; t <= 10; t += 1 / 60) {
    const now = at(t);
    // the ground point moves less than a tenth of the distance to the eye in a frame
    assert.ok(Math.hypot(now.x - before.x, now.y - before.y) < now.distance * 0.1, `at ${t.toFixed(2)} s`);
    before = now;
  }
});
