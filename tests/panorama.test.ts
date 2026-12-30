import assert from 'node:assert/strict';
import { test } from 'node:test';
import { panoramas } from '../web/src/panorama.ts';
import { project } from '../shared/projection.ts';

test('the house is a destination, with opposite coordinate orders and no invented heading', () => {
  const [x, y] = project(76.9567, 43.24593);
  const { google, yandex } = panoramas({ x, y });
  assert.equal(google.origin + google.pathname, 'https://www.google.com/maps/@');
  assert.equal(yandex.origin + yandex.pathname, 'https://yandex.kz/maps/');
  assert.deepEqual(Object.fromEntries(google.searchParams), { api: '1', map_action: 'pano', viewpoint: '43.245930,76.956700' });
  assert.deepEqual(Object.fromEntries(yandex.searchParams), { 'panorama[point]': '76.956700,43.245930' });
});

test('street bearings include north, wrap around and keep the gaze above the horizon', () => {
  for (const [heading, expected] of [[0, 0], [359.9, 0], [-204, 156], [810, 90]]) {
    const { google, yandex } = panoramas({ x: 0, y: 0, heading, pitch: 14 });
    assert.equal(google.searchParams.get('heading'), String(expected));
    assert.equal(google.searchParams.get('pitch'), '14');
    assert.equal(yandex.searchParams.get('panorama[direction]'), expected + ',14');
  }
});
