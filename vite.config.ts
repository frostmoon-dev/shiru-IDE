import { defineConfig, type Plugin } from 'vite';

/** Packs the script, styles and fonts into index.html, so the app is one file that opens with a double-click. */
const singleFile: Plugin = {
  name: 'single-file',
  enforce: 'post',
  // Last of all: Vite itself still edits the script in this step.
  generateBundle: { order: 'post', handler(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    let html = String(page.source);
    for (const [file, item] of Object.entries(bundle)) {
      if (item.type === 'chunk') {
        html = html.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '');
        html = html.replace('</body>', () => `<script type="module">${item.code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').replace(/\uFFFD/g, '\\uFFFD')}</script>\n</body>`);
      } else if (file.endsWith('.css')) {
        // Every browser this runs in reads woff2, so the older copies are dropped.
        const css = String(item.source).replace(/,\s*url\(["']?data:font\/woff;[^)]*\)\s*format\(["']?woff["']?\)/g, '');
        html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`);
      } else continue;
      delete bundle[file];
    }
    page.source = html;
  } },
};

/** Lets the stylesheet load inside a sandboxed frame. */
const plainStylesheetLink: Plugin = {
  name: 'plain-stylesheet-link',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/(<link rel="stylesheet") crossorigin/g, '$1') },
};

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    // Relative paths, so the built folder works at any address.
    base: './',
    plugins: single ? [singleFile] : [plainStylesheetLink],
    build: {
      target: 'es2022',
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: single ? 8000 : 1200,
      assetsInlineLimit: single ? 1e8 : undefined,
      modulePreload: { polyfill: false },
      rolldownOptions: single ? { output: { codeSplitting: false } } : {},
    },
  };
});
