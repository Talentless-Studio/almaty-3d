import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { ABROAD, translate } from './web/heads.ts';

/** The data files keep their names between builds. With this behind the address new code never gets what a browser has kept of the old ones. */
const data = () => {
  const cwd = join(import.meta.dirname, 'public/data');
  const hash = createHash('sha256');
  for (const name of globSync('**/*.*', { cwd }).sort()) hash.update(name).update(readFileSync(join(cwd, name)));
  return hash.digest('hex').slice(0, 8);
};

/** How many things are hidden: the first picture says it before the texts are here. */
const eggs = () => {
  const { notes, wonders } = JSON.parse(readFileSync(join(import.meta.dirname, 'public/data/notes.json'), 'utf8')) as { notes: unknown[]; wonders: unknown[] };
  return notes.length + wonders.length;
};

const version = data();

/**
 * A file named after the data of this build. The server lets a browser keep the data for a year only when it finds the one that is asked for:
 * a page left open from another release is answered too, but nobody keeps those files under a version that is not theirs.
 */
const mark: Plugin = {
  name: 'data-version',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: `data/${version}`, source: version });
  },
};

/** /en/ and /kk/: the built page once more with the head of that language. */
const heads: Plugin = {
  name: 'heads',
  apply: 'build',
  // after the plugin of Vite that writes the html
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') throw new Error('There is no index.html to translate');
    for (const tongue of ABROAD) this.emitFile({ type: 'asset', fileName: `${tongue}/index.html`, source: translate(String(page.source), tongue) });
  },
};

export default defineConfig({
  root: 'web',
  // A worktree may share read-only dependencies. Keep its optimizer cache local.
  cacheDir: '../.cache/vite',
  base: './',
  publicDir: '../public',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2023', chunkSizeWarningLimit: 800 },
  worker: { format: 'es' },
  plugins: [mark, heads],
  define: { 'import.meta.env.DATA': JSON.stringify(version), 'import.meta.env.EGGS': String(eggs()) },
  server: { host: '127.0.0.1', port: 5183, strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: 5184, strictPort: true },
});
