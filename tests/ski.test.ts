import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawnAt, groundAt, groundMesh, meshOver } from '../web/src/city/ground.ts';
import type { Hands } from '../web/src/street/hands.ts';
import { lengthOf, namesOf, placeOn, RUN, type Run, runAt, Ski, type Slope } from '../web/src/street/ski.ts';
import { turned } from '../web/src/street/walk.ts';
import { ground, json, planOf } from './streets.ts';
import { STREET_TILE, WAY } from '../shared/street.ts';

const STEP = 1 / 60;
const { runs } = json('rides.json') as { runs: Run[] };
const height = (x: number, y: number) => groundAt(ground, x, y);
/** The longest run of this name. */
const named = (ru: string) => runs.filter((r) => r.names[0] === ru).sort((a, b) => lengthOf(b) - lengthOf(a))[0];

function skier(slope: Partial<Slope>, ...keys: string[]) {
  const held = new Set(keys);
  const hands = { keys: held, stick: { x: 0, y: 0 }, zoom: 1, busy: true, has: (...codes: string[]) => codes.some((c) => held.has(c)), look: () => ({ x: 0, y: 0 }) } as unknown as Hands;
  // a plain slope that falls to the north, one metre in four
  const ski = new Ski(hands, { height: (_x, y) => -y / 4, room: () => 4, snow: () => 'firm', ...slope }, true);
  ski.start({ x: 0, y: 0, heading: 0 });
  const go = (seconds: number) => {
    for (let t = 0; t < seconds; t += STEP) ski.step(STEP);
    return ski;
  };
  return { ski, keys: held, go };
}

test('the runs of Shymbulak lead down, and one begins where the other ends', () => {
  assert.ok(runs.length > 15, `${runs.length}`);
  for (const run of runs) {
    const [x, y] = run.points;
    const [ex, ey] = run.points.slice(-2);
    assert.ok(height(x, y) > height(ex, ey), `${run.names[0]}: ${height(x, y)} to ${height(ex, ey)}`);
    assert.ok(run.hard >= 0 && run.hard < 5 && lengthOf(run) >= 60);
    const names = namesOf(run);
    assert.ok(!names || (names.ru && names.kk && names.en));
  }
  const chain = ['Талгар', 'Азиада', 'Профессор'].map(named);
  for (let i = 1; i < chain.length; i++) {
    const [ex, ey] = chain[i - 1].points.slice(-2);
    assert.ok(Math.hypot(chain[i].points[0] - ex, chain[i].points[1] - ey) < 60, `${chain[i].names[0]} begins far away`);
  }
  // the lists of the page and the tiles of the streets speak of the same slopes
  const [x, y] = chain[0].points;
  assert.ok(planOf(Math.floor(x / STREET_TILE), Math.floor(y / STREET_TILE)).roads.some((r) => r.way === WAY.piste));
});

test('nobody slides away before the first push, then the mountain pulls', () => {
  const { ski, keys, go } = skier({});
  assert.equal(go(3).speed, 0);
  keys.add('KeyW');
  go(1);
  keys.clear();
  const first = ski.speed;
  assert.ok(first > 2, `${first}`);
  assert.ok(go(8).speed > 9, `${ski.speed}`);
  keys.add('KeyW');
  assert.ok(go(60).speed > 15 && ski.speed < 34, `${ski.speed * 3.6} km/h in a crouch`);
  assert.ok(ski.at.y > 400 && Math.abs(ski.at.x) < 0.01);
});

test('a plough stops, and so does a turn across the slope', () => {
  const { ski, keys, go } = skier({}, 'KeyW');
  go(12);
  keys.clear();
  keys.add('KeyS');
  const from = ski.at.y;
  go(12);
  assert.equal(ski.speed, 0);
  assert.ok(ski.at.y - from < 90, `${ski.at.y - from} m`);
  keys.clear();
  assert.equal(go(3).speed, 0, 'slides away again by itself');

  const bend = skier({}, 'KeyW');
  bend.go(8);
  const fast = bend.ski.speed;
  bend.keys.clear();
  bend.keys.add('KeyD');
  for (let t = 0; t < 6 && bend.ski.heading < 100; t += STEP) bend.ski.step(STEP);
  bend.keys.clear();
  assert.ok(bend.go(6).speed < fast * 0.6, `${bend.ski.speed} after ${fast}`);
});

test('a tree is stronger, and where there is no snow nobody slides', () => {
  let hit = 0;
  const { ski, go } = skier({ room: (x, y) => Math.min(Math.max(Math.hypot(x - 0.1, y - 60) - 0.2, 0), 4) }, 'KeyW');
  ski.onHit = (v) => (hit = Math.max(hit, v));
  for (let t = 0; t < 20 && !hit; t += STEP) ski.step(STEP);
  assert.ok(hit > 5 && ski.at.y < 60 && ski.at.y > 58, `${hit} m/s at ${ski.at.y}`);
  assert.equal(ski.speed, 0);
  go(0.5);
  assert.ok(ski.at.y < 60);

  const bare = skier({ snow: () => 'none' }, 'KeyW');
  bare.go(2);
  bare.keys.clear();
  assert.equal(bare.go(4).speed, 0);
});

test('from Talgar pass to the hotel: the whole way down on the real ground', () => {
  const chain = ['Талгар', 'Азиада', 'Профессор'].map(named);
  const line: [number, number][] = [];
  for (const run of chain) for (let m = run === chain[0] ? 48 : 0, long = lengthOf(run); m < long; m += 4) line.push([placeOn(run, m).x, placeOn(run, m).y]);
  const { ski, keys } = skier({ height, snow: (x, y) => ((runAt(chain, x, y)?.far ?? 99) < RUN ? 'firm' : 'deep') });
  const top = placeOn(chain[0], 48);
  ski.start(top);
  let [at, seconds, most, off] = [0, 0, 0, 0];
  const from = height(top.x, top.y);
  while (at < line.length - 3 && seconds < 900) {
    // somebody who looks ahead, steers there and brakes when it gets too fast
    const near = line.slice(at, at + 40).map(([x, y]) => Math.hypot(x - ski.at.x, y - ski.at.y));
    at += near.indexOf(Math.min(...near));
    off = Math.max(off, Math.min(...near));
    const [x, y] = line[Math.min(at + 6 + Math.round(ski.speed * 0.25), line.length - 1)];
    const aim = turned(ski.heading, (Math.atan2(x - ski.at.x, y - ski.at.y) * 180) / Math.PI);
    keys.clear();
    if (aim > 5) keys.add('KeyD');
    if (aim < -5) keys.add('KeyA');
    if (ski.speed < 14) keys.add('KeyW');
    else if (ski.speed > 17) keys.add('KeyS');
    for (let i = 0; i < 4; i++) ski.step(STEP);
    seconds += 4 * STEP;
    most = Math.max(most, ski.speed);
  }
  assert.ok(at >= line.length - 3, `stuck at ${Math.round(ski.at.x)}, ${Math.round(ski.at.y)} after ${Math.round(seconds)} s`);
  const fall = from - height(ski.at.x, ski.at.y);
  assert.ok(fall > 850, `${fall} m down`);
  assert.ok(seconds < 600 && most > 13 && off < RUN, `${Math.round(seconds)} s, ${Math.round(most * 3.6)} km/h, ${off.toFixed(1)} m from the middle`);
});

test('the ground of the map knows how far it is from the real one', () => {
  const mesh = groundMesh(ground, () => 6);
  const over = meshOver(ground, mesh);
  // at its own corners it is as high as the ground, but for the rounding to half a metre
  for (let v = 0; v < mesh.vertices.length; v += 4) assert.ok(Math.abs(over[mesh.vertices[v + 1] * ground.size + mesh.vertices[v]]) <= 26);
  let most = 0;
  for (const o of over) most = Math.max(most, Math.abs(o));
  assert.ok(most > 200 && most < 1500, `${most} cm`);
  const known = { ...ground, over };
  const [i, j] = [700, 420];
  const [x, y] = [ground.west + i * ground.step, ground.south + j * ground.step];
  assert.ok(Math.abs(drawnAt(known, x, y) - groundAt(ground, x, y) - over[j * ground.size + i] / 100) < 0.02);
  assert.equal(drawnAt(ground, x, y), groundAt(ground, x, y));
});
