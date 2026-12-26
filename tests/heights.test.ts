import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Estimator, fromLevels, parseHeight, parseLevels, type Sample, typeOf } from '../builder/heights.ts';

test('heights as people write them', () => {
  assert.equal(parseHeight('12'), 12);
  assert.equal(parseHeight(' 12.5 m '), 12.5);
  assert.equal(parseHeight('12,5м'), 12.5);
  for (const bad of [undefined, '', 'high', '5 floors', '0', '1500', "40'"]) assert.equal(parseHeight(bad), null, String(bad));
});

test('floors as people write them', () => {
  assert.equal(parseLevels('5'), 5);
  assert.equal(parseLevels('2.5'), 2.5);
  assert.equal(parseLevels('5-9'), 9);
  assert.equal(parseLevels('1, 2, 3'), 3);
  for (const bad of [undefined, '', '0', 'nine', '900']) assert.equal(parseLevels(bad), null, String(bad));
});

test('a floor is 3 m, plinth and parapet are 1 m', () => {
  assert.equal(fromLevels(1), 4);
  assert.equal(fromLevels(9), 28);
});

test('building=yes takes its type from what is inside', () => {
  assert.equal(typeOf({ building: 'apartments' }), 'flats');
  assert.equal(typeOf({ building: 'yes', amenity: 'school' }), 'school');
  assert.equal(typeOf({ building: 'yes', shop: 'supermarket' }), 'shop');
  assert.equal(typeOf({ building: 'yes' }), 'other');
});

const flats = (x: number, levels: number): Sample => ({ type: 'flats', area: 900, x, y: 0, levels });

test('blocks of flats follow their nearest neighbours', () => {
  // five nine-storey blocks here, twenty five-storey ones a kilometre away
  const samples = [...[0, 60, 120, 180, 240].map((x) => flats(x, 9)), ...Array.from({ length: 20 }, (_, i) => flats(2000 + i * 10, 5))];
  const e = new Estimator(samples);
  assert.equal(e.levels('flats', 900, 100, 50), 9);
  assert.equal(e.height('flats', 900, 100, 50), 28);
  // nobody near: the median of all blocks of that size
  assert.equal(e.levels('flats', 900, 9000, 9000), 5);
});

test('garages, sheds and tiny outbuildings have fixed heights', () => {
  const e = new Estimator([]);
  assert.equal(e.height('garage', 20, 0, 0), 3);
  assert.equal(e.height('shed', 12, 0, 0), 2.7);
  assert.equal(e.height('other', 30, 0, 0), 3);
});

test('the check leaves the tested building out', () => {
  // the odd one out would be "exact" if it were allowed to vote for itself
  const odd = flats(100, 16);
  const samples = [flats(0, 5), flats(50, 5), flats(150, 5), odd];
  const e = new Estimator(samples);
  assert.equal(e.levels('flats', 900, odd.x, odd.y, odd), 5);
  assert.equal(e.check([odd]).exact, 0);
});
