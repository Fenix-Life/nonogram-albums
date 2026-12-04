import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// mode "single": everything inlined into one index.html (opens by double-click from file://)
// default mode: normal build into dist/ for Yandex Games and GitHub Pages.
export default defineConfig(({ mode }) => ({
  // Relative paths: works at the root of the Yandex archive, on GitHub Pages
  // (/nonogram-albums/) and from file://.
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    target: 'es2020',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
}));
