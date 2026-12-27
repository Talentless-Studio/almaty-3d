import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Words that GLSL ES 3.00 keeps for itself. A shader with one of them as a name does not compile, and the page asks no graphics card for its opinion: the thing is simply not there. */
const KEPT = 'attribute varying coherent volatile restrict readonly writeonly resource atomic_uint noperspective patch sample subroutine common partition active asm class union enum typedef template this goto inline noinline public static extern external interface long short double half fixed unsigned superp input output hvec2 hvec3 hvec4 dvec2 dvec3 dvec4 fvec2 fvec3 fvec4 filter image1D image2D image3D imageCube sizeof cast namespace using'.split(' ');
const src = new URL('../web/src/', import.meta.url);
const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));

test('no name in a shader is a word that the language keeps for itself', () => {
  let shaders = 0;
  for (const f of files) {
    for (const [, code] of readFileSync(new URL(f, src), 'utf8').matchAll(/\/\* glsl \*\/ `([^]*?)`/g)) {
      shaders++;
      const bare = code.replace(/\/\/.*|\/\*[^]*?\*\//g, '').replace(/\$\{[^}]*\}/g, '');
      for (const word of KEPT) assert.ok(!new RegExp(`\\b${word}\\b`).test(bare), `${f}: ${word}`);
    }
  }
  assert.ok(shaders > 60, `only ${shaders} found`);
});
