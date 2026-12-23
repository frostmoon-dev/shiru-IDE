import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the built folder works at any address.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, modulePreload: { polyfill: false } },
  plugins: [{
    // Lets the stylesheet load inside a sandboxed frame.
    name: 'plain-stylesheet-link',
    transformIndexHtml: { order: 'post', handler: (html) => html.replace(/(<link rel="stylesheet") crossorigin/g, '$1') },
  }],
});
