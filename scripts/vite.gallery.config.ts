import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const here = resolve(__dirname);

export default defineConfig({
  root: here,
  base: './',
  build: {
    outDir: resolve(here, '../../../tools/gallery-dist'),
    emptyOutDir: true,
    rollupOptions: { input: resolve(here, 'render-gallery.html') },
  },
});
