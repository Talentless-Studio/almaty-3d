/** /en/ and /kk/ as a real build writes them: index.html with another head, everything else one floor up. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { build, type Rolldown } from 'vite';
import { ABROAD, HEADS, SITE, translate } from '../web/heads.ts';
import { TEXT } from '../web/src/ui/text.ts';

const root = join(import.meta.dirname, '..');
const { output } = (await build({ configFile: join(root, 'vite.config.ts'), configLoader: 'native', logLevel: 'error', build: { write: false } })) as Rolldown.RolldownOutput;
const files = new Map(output.map((f) => [f.fileName, f]));
const page = (name: string): string => {
  const file = files.get(name);
  assert.ok(file?.type === 'asset', `the build has no ${name}`);
  return String(file.source);
};
const index = page('index.html');
const one = (html: string, what: RegExp): string => {
  const found = [...html.matchAll(what)];
  assert.equal(found.length, 1, `${what} is there ${found.length} times`);
  return found[0][1];
};

test('every page says who it is, and all of them name each other', () => {
  for (const [name, tongue, address, picture] of [['index.html', 'ru', SITE, 'og.jpg'], ...ABROAD.map((t) => [`${t}/index.html`, t, `${SITE}${t}/`, `og-${t}.jpg`])]) {
    const html = page(name);
    assert.equal(one(html, /<html lang="(\w+)"/g), tongue);
    assert.equal(one(html, /<link rel="canonical" href="([^"]+)"/g), address);
    assert.equal(one(html, /<meta property="og:url" content="([^"]+)"/g), address);
    assert.equal(one(html, /<meta property="og:image" content="([^"]+)"/g), SITE + picture);
    assert.ok(existsSync(join(root, 'public', picture)), picture);
    const others = [...html.matchAll(/<link rel="alternate" hreflang="([\w-]+)" href="([^"]+)"/g)].map(([, l, to]) => [l, to]);
    assert.deepEqual(others, [['ru', SITE], ['en', `${SITE}en/`], ['kk', `${SITE}kk/`], ['x-default', SITE]], name);
  }
});

test('/en/ and /kk/ are index.html and find its files', () => {
  const tags = (html: string) => html.slice(html.indexOf('<body>')).replaceAll('../', './').replace(/>[^<]+</g, '><').replace(/placeholder="[^"]*"/, '');
  for (const t of ABROAD) {
    const html = page(`${t}/index.html`);
    assert.equal(tags(html), tags(index), t);
    assert.doesNotMatch(html, /["']\.\//, t);
    assert.equal(one(html, /<html [^>]*data-root="([^"]+)"/g), '../');
    const near = [...html.matchAll(/(?:src|href)="\.\.\/([^"]+)"/g)].map(([, to]) => to);
    assert.ok(near.length > 3, near.join());
    for (const to of near) assert.ok(files.has(to) || existsSync(join(root, 'public', to)), to);
    assert.match(html, /fetch\('\.\.\/data\//);
  }
});

test('nothing is left in Russian', () => {
  const words = [...index.matchAll(/data-t="(\w+)"[^>]*>([^<]+)</g)];
  assert.ok(words.length > 8);
  // the build trusts the keys, so what stands beside them has to be the same text
  for (const [, key, text] of words) assert.equal(text, TEXT.ru[key as 'ask']);
  assert.doesNotMatch(page('en/index.html'), /[а-яё]/i);
  for (const [, key] of words) assert.ok(page('kk/index.html').includes(`>${TEXT.kk[key as 'ask']}<`), key);
});

test('the Kazakh head is made of sentences that were there before', () => {
  const { title, description, card } = HEADS.kk;
  assert.equal(title, `${TEXT.kk.shareTitle}: ${TEXT.kk.ask.toLowerCase()}`);
  const readme = readFileSync(join(root, 'README.kk.md'), 'utf8');
  for (const sentence of `${description} ${card}`.split(/(?<=\.) /)) assert.ok(readme.includes(sentence), sentence);
});

test('a page that has changed its shape stops the build', () => {
  assert.doesNotThrow(() => translate(index, 'en'));
  for (const piece of [' lang="ru"', '<title>', 'name="description"', 'rel="canonical"', 'property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image"', 'data-t=', 'placeholder=', './assets/', './data/', './icon.svg'])
    assert.throws(() => translate(index.replaceAll(piece, ' '), 'en'), /nothing to replace/, piece);
  assert.throws(() => translate(index.replace('</head>', '<link rel="manifest" href="./app.json"></head>'), 'kk'), /its own folder/);
});

test('the optional star link starts hidden in every language and only opens the repository', () => {
  for (const lang of ['ru', ...ABROAD] as const) {
    const html = lang === 'ru' ? index : page(lang + '/index.html');
    const row = one(html, /<p [^>]*id="support" hidden>([\s\S]*?)<\/p>/g);
    assert.equal(one(row, /<a id="star" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g), 'https://github.com/Talentless-Studio/almaty-3d');
    assert.ok(row.includes(TEXT[lang].star));
    assert.match(row, /id="hide-star" type="button" data-label="close"/);
  }
});
