import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEXT, TONGUES } from '../web/src/ui/text.ts';

/** every sentence with the way to it */
function* sentences(o: unknown, way = ''): Generator<[string, string]> {
  if (typeof o === 'string') yield [way, o];
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) yield* sentences(v, way ? `${way}.${k}` : k);
}
const shape = (o: unknown): unknown => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o);

test('the page says the same things in three languages', () => {
  assert.deepEqual(TONGUES, ['kk', 'ru', 'en']);
  for (const t of TONGUES) assert.deepEqual(shape(TEXT[t]), shape(TEXT.ru), t);
});

test('nothing is empty, and nothing has been left in another language', () => {
  for (const t of TONGUES) for (const [way, text] of sentences(TEXT[t])) assert.ok(text.trim(), `${t}: ${way}`);
  for (const [way, text] of sentences(TEXT.en)) assert.doesNotMatch(text, /[а-яёәғқңөұүһі]{4,}/i, `en: ${way}`);
  const own = [...sentences(TEXT.kk)].filter(([, text]) => /[әғқңөұүһі]/i.test(text));
  assert.ok(own.length > 0.6 * [...sentences(TEXT.kk)].length, `${own.length} Kazakh sentences`);
});

test('whoever invites a friend says how far they have come', () => {
  for (const t of TONGUES) {
    const { inviteText } = TEXT[t];
    const said = [0, 1, 12, 113, 114].map((n) => inviteText(n, 114));
    for (const s of said) assert.match(s, /114.+\?$/, t);
    assert.match(said[2], /\b12\b/);
    assert.equal(new Set(said).size, 5, t);
    // nobody can find more than all of them
    assert.equal(said[4].match(/114/g)!.length, 1, t);
  }
});

test('the page talks to one friend, not to a visitor of an office', () => {
  for (const [way, text] of sentences(TEXT.ru)) assert.doesNotMatch(text, /(^|[^а-яё])(вы|вас|вам|ваш|ваша|ваши|вашей)(?![а-яё])/i, way);
});
