import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  publicDir: '../public',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2023', chunkSizeWarningLimit: 800 },
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5183, strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: 5184, strictPort: true },
});
