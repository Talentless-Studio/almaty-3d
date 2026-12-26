import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { fold, houseNumber, match, parseQuery, streetName } from '../shared/address.ts';
import { CALLED } from '../web/src/called.ts';
import { type Names, Search } from '../web/src/search.ts';

const same = (a: string, b: string) => assert.deepEqual(streetName(a), streetName(b), `${a} = ${b}`);
const words = (s: string) => streetName(s).words;

test('case, ё, Kazakh letters and punctuation do not matter', () => {
  assert.equal(fold('Қонаев'), fold('конаев'));
  assert.equal(fold('Королёва'), fold('КОРОЛЕВА'));
  assert.equal(fold('«Орбита»  - 3'), 'orbita 3');
});

test('street words are understood in three languages', () => {
  same('проспект Абая', 'пр. Абая');
  same('проспект Абая', 'Абай даңғылы');
  same('проспект Абая', 'Abay avenue');
  same('улица Сатпаева', 'Сәтбаев көшесі'.replace('Сәтбаев', 'Сатпаев'));
  same('ул. Жандосова', 'Жандосова улица');
  assert.equal(streetName('мкр Самал-2').type, 'district');
  assert.equal(streetName('Абая').type, null);
});

test('ordinals and numbers inside names', () => {
  assert.deepEqual(words('4-й микрорайон'), ['4']);
  assert.deepEqual(words('Аксай-4'), words('аксай 4'));
});

test('house numbers', () => {
  for (const [a, b] of [['44А', '44 а'], ['44А', '44-а'], ['10/2', '10-2'], ['44 корпус 1', '44к1'], ['9 блок 3', '9 бл.3']]) assert.equal(houseNumber(a), houseNumber(b), `${a} = ${b}`);
  assert.notEqual(houseNumber('44А'), houseNumber('44Б'));
});

test('a query falls apart into street and number', () => {
  assert.deepEqual(parseQuery('абая 44а'), { street: 'абая', number: '44а' });
  assert.deepEqual(parseQuery('пр. Абая, д. 10/2'), { street: 'пр. Абая', number: '10/2' });
  assert.deepEqual(parseQuery('Аксай-4 50'), { street: 'Аксай-4', number: '50' });
  assert.deepEqual(parseQuery('Толе би'), { street: 'Толе би', number: null });
});

test('one typo is forgiven in a long word, not in a short one', () => {
  assert.ok(match(words('назарбаевв'), words('Назарбаева')) > 0);
  assert.ok(match(words('сейфулина'), words('Сейфуллина')) > 0);
  assert.equal(match(words('абей'), words('Абая')), 0);
});

// the rest asks the real index, as the page does
const search = new Search(gunzipSync(readFileSync(join(import.meta.dirname, '../public/data/addresses.bin'))));
const first = (query: string) => {
  const [hit] = search.find(query);
  return hit && `${hit.names.ru}${hit.number ? ` ${hit.number}` : ''}`;
};

for (const [query, answer] of [
  ['абая 10', 'проспект Абая 10'],
  ['Абай даңғылы 10', 'проспект Абая 10'],
  ['abay 10', 'проспект Абая 10'],
  ['фурманова 100', 'проспект Назарбаева 100'],
  ['Назарбаев 223', 'проспект Назарбаева 223'],
  ['тимирязева 42', 'улица Тимирязева 42'],
  ['Абылай хана 79', 'проспект Абылай Хана 79'],
  ['аблай хана 79', 'проспект Абылай Хана 79'],
  ['ул. абая, 52', 'проспект Абая 52'],
  ['самал-2 33', 'Самал 2 33'],
  ['мамыр 1', 'Мамыр 1-й микрорайон'],
  ['алматы 2', 'Алматы-2'],
  ['джангильдина 10', 'улица Жангельдина 10'],
]) test(`"${query}" finds ${answer}`, () => assert.equal(first(query), answer));

test('an old street name is explained', () => assert.match(search.find('фурманова 100')[0].former ?? '', /Фурманова/));

test('a second name in use today is not called an old one', () => {
  const [hit] = search.find('арбат');
  assert.deepEqual([hit.names.ru, hit.former, hit.also], ['проспект Жибек Жолы', null, 'Арбат']);
});

test('streets with the same name say where they are', () => {
  const [avenue, ...rest] = search.find('Абая 10');
  assert.equal(avenue.place, undefined);
  const villages = rest.filter((h) => h.names.ru === 'улица Абая');
  assert.ok(villages.length > 2 && villages.every((v) => v.place?.ru));
});

test('a number that the avenue lacks still means the avenue, not a village street of the same name', () => {
  for (const query of ['достык 5', 'абая 5', 'аль-фараби 5']) {
    const [hit] = search.find(query);
    assert.match(hit.names.ru, /^проспект/);
    assert.equal(hit.instead, '5');
  }
});

test('a title may be there or not', () => assert.equal(search.find('райымбек батыр 212')[0].names.ru, 'проспект Райымбека'));

test('a missing number offers the nearest one and says so', () => {
  const [hit] = search.find('Шаляпина 21');
  assert.equal(hit.instead, '21');
  assert.notEqual(hit.number, '21');
});

test('a number far from all the others leads to the street', () => {
  const [hit] = search.find('саина 81');
  assert.deepEqual([hit.names.ru, hit.number], ['улица Саина', null]);
});

test('parks, campuses and the airport are found by the names people use', () => {
  for (const [query, name] of [
    ['парк горького', 'Центральный парк культуры и отдыха'],
    ['gorky park', 'Центральный парк культуры и отдыха'],
    ['парк панфилова', 'Парк имени 28 гвардейцев-панфиловцев'],
    ['парк первого президента', 'Парк имени Первого президента Республики Казахстан'],
    ['казну', 'Казахский национальный университет имени аль-Фараби'],
    ['аэропорт', 'Международный аэропорт Алматы'],
    ['зоопарк', 'Алматинский зоопарк'],
  ]) {
    const [hit] = search.find(query);
    assert.equal(hit?.names.ru, name, query);
    assert.ok(hit.ground && search.area(hit.ground.id)?.names.ru === name);
  }
});

test('nonsense finds nothing', () => assert.deepEqual(search.find('щщщщщ'), []));

test('a house on the map knows its address', () => {
  const [hit] = search.find('абая 10');
  assert.deepEqual(search.at(hit.spot!.tile, hit.spot!.slot), { names: hit.names, number: '10' });
});

test('landmarks are found by the names people use', () => {
  const marks = JSON.parse(readFileSync(join(import.meta.dirname, '../public/data/landmarks.json'), 'utf8')) as { id: string; names: Names; x: number; y: number }[];
  const all = new Search(gunzipSync(readFileSync(join(import.meta.dirname, '../public/data/addresses.bin'))));
  for (const m of marks) all.add(m.id, m.names, CALLED[m.id] ?? [], m.x, m.y);
  for (const [query, id] of [
    ['медеу', 'medeu'], ['медео', 'medeu'], ['medeo', 'medeu'], ['каток', 'medeu'],
    ['зенковский собор', 'ascension_cathedral'], ['вознесенский собор', 'ascension_cathedral'],
    ['кок-тобе', 'koktobe_tower'], ['коктобе', 'koktobe_tower'], ['кок-тюбе', 'koktobe_tower'], ['телебашня', 'koktobe_tower'],
    ['есентай', 'esentai_tower'], ['ритц-карлтон', 'esentai_tower'],
    ['отель казахстан', 'hotel_kazakhstan'], ['гостиница казахстан', 'hotel_kazakhstan'],
    ['дворец республики', 'palace_republic'], ['дворец ленина', 'palace_republic'],
    ['центральный музей', 'central_museum'], ['музей республики', 'central_museum'], ['орталық музей', 'central_museum'],
    ['стела', 'independence_monument'], ['золотой человек', 'independence_monument'],
  ]) assert.equal(all.find(query)[0]?.mark, id, query);
});
