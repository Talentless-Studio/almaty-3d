import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLink, writeLink } from '../web/src/link.ts';

const pose = { x: 95.2, y: 2218.4, distance: 330, heading: 180, tilt: 21 };

test('a shared link brings back the same view', () => {
  const link = readLink(writeLink(pose, { house: 755386747, day: true, smog: false }));
  assert.equal(link.house, 755386747);
  assert.equal(link.day, true);
  assert.equal(link.smog, false);
  for (const key of ['distance', 'heading', 'tilt'] as const) assert.equal(link.pose![key], pose[key]);
  // five decimals of a degree are a metre
  assert.ok(Math.hypot(link.pose!.x! - pose.x, link.pose!.y! - pose.y) < 1.2);
});

test('buildings that are relations keep their sign', () => {
  const hash = writeLink(pose, { house: -7717096, day: false, smog: true });
  assert.match(hash, /,r7717096,smog$/);
  assert.equal(readLink(hash).house, -7717096);
});

test('a place alone is enough, rubbish is ignored', () => {
  const { pose: only } = readLink('#43.238,76.9455');
  assert.ok(Math.abs(only!.x!) < 0.01 && Math.abs(only!.y!) < 0.01);
  assert.equal(only!.distance, undefined);
  assert.equal(readLink('').pose, null);
  assert.equal(readLink('#about').pose, null);
  assert.equal(readLink('#55.75,37.61,500').pose, null, 'Moscow is not on this map');
});
