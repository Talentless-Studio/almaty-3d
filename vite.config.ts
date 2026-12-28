import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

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

export default defineConfig({
  root: 'web',
  base: './',
  publicDir: '../public',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2023', chunkSizeWarningLimit: 800 },
  worker: { format: 'es' },
  define: { 'import.meta.env.DATA': JSON.stringify(data()), 'import.meta.env.EGGS': String(eggs()) },
  server: { host: '127.0.0.1', port: 5183, strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: 5184, strictPort: true },
});
