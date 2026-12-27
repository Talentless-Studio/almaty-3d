import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meant } from '../web/src/keys.ts';

const element = (name: string, inside = '') => ({ matches: (q: string) => q === name, closest: (q: string) => (q === inside ? {} : null) }) as unknown as HTMLElement;
const body = element('body');
const canvas = element('canvas');
Object.assign(globalThis, { document: { body } });
const key = (code: string, target: HTMLElement, more = {}) => meant({ code, target, metaKey: false, altKey: false, ctrlKey: false, ...more } as unknown as KeyboardEvent, canvas);

test('whoever has clicked a button can walk on at once', () => {
  assert.ok(key('KeyW', canvas) && key('Space', body));
  const button = element('button');
  assert.ok(key('KeyW', button) && key('ArrowUp', button));
  assert.ok(!key('Space', button) && !key('Enter', button), 'these press the button');
});

test('letters stay with those who type or read, shortcuts with the browser', () => {
  assert.ok(!key('KeyW', element('input')));
  assert.ok(!key('KeyW', element('button', 'dialog')));
  assert.ok(!key('KeyR', body, { metaKey: true }) && !key('KeyD', canvas, { ctrlKey: true }));
});
