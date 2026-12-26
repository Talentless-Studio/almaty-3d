/** Every number about the city that people read must be the one in stats.json, in all three languages. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');
const stats = JSON.parse(read('stats.json'));
const { city, map, guess, addresses } = stats;
const known = city.heightTag + city.levelsTag;

const quoted: number[] = [
  city.buildings, map.buildings, city.heightTag, map.heightTag, city.levelsTag, map.levelsTag, city.guessed, map.guessed,
  city.roadKm, map.roadKm, city.serviceKm, map.serviceKm, known, guess.samples, guess.exact, guess.withinOneFloor, guess.meanErrorFloors,
];
const write = (n: number, thousands: string, point: string) => {
  const [whole, rest] = String(n).split('.');
  return whole.replace(/\B(?=(\d{3})+$)/g, thousands) + (rest ? point + rest : '');
};

for (const [file, thousands, point] of [['README.md', ',', '.'], ['README.ru.md', ' ', ','], ['README.kk.md', ' ', ',']]) {
  test(`${file} quotes stats.json`, () => {
    const text = read(file).replaceAll('\u00a0', ' ');
    for (const n of quoted) assert.ok(text.includes(write(n, thousands, point)), `${write(n, thousands, point)} is missing`);
  });
}

test('README.md: how many addresses', () => assert.ok(read('README.md').includes(write(addresses.searchable, ',', '.'))));

test('the description of the page', () => assert.ok(read('web/index.html').replaceAll('\u00a0', ' ').includes(`${write(city.buildings, ' ', ',')} зданий`)));

test('the date of the data', () => {
  const date = new Date(stats.data.timestamp);
  const say = (locale: string) => date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(' г.', '');
  assert.ok(read('README.md').includes(say('en-GB')), say('en-GB'));
  assert.ok(read('README.ru.md').includes(say('ru-RU')), say('ru-RU'));
  assert.ok(read('README.kk.md').includes(`${date.getUTCFullYear()} жылғы ${date.getUTCDate()}`));
});
