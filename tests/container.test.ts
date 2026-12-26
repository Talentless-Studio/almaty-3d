import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Column, decode, encode } from '../shared/container.ts';

test('every kind of column comes back as it went in', () => {
  const columns: Record<string, Column> = {
    small: { type: 'u8', values: [0, 1, 254, 255] },
    signed: { type: 'i8', values: [-128, -1, 0, 1, 127] },
    metres: { type: 'i16', values: [-32768, -1, 0, 7, 32767], scale: 0.1 },
    wide: { type: 'u16', values: [0, 65535, 12345] },
    ids: { type: 'i32', values: [1467677747, -7717096, 48, -2147483648, 2147483647] },
    running: { type: 'i32', values: [755386747, 755386748, 755386750, 700000000], delta: true },
    raised: { type: 'u8', values: [1000, 1010, 1255], bias: 1000 },
    empty: { type: 'u16', values: [] },
  };
  const file = decode(encode('test', { note: 'Көктөбе' }, columns));
  assert.equal(file.header.kind, 'test');
  assert.equal(file.header.note, 'Көктөбе');
  for (const [name, { values }] of Object.entries(columns)) assert.deepEqual(Array.from(file.raw(name)), Array.from(values), name);
});

test('a number that does not fit is an error, not a wrong house', () => {
  assert.throws(() => encode('test', {}, { x: { type: 'u8', values: [256] } }), RangeError);
  assert.throws(() => encode('test', {}, { x: { type: 'i16', values: [0, 40000], delta: true } }), RangeError);
});

test('other files are refused', () => {
  assert.throws(() => decode(new TextEncoder().encode('<!doctype html><title>404</title>')), /not an ALM1 file/);
  assert.throws(() => decode(encode('test', {}, {})).raw('height'), /no array height/);
});
