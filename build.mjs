import { build } from 'vite';
import preact from '@preact/preset-vite';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });

// Pass 1: ES build — background + popup + report pages
await build({
  configFile: false,
  plugins: [preact()],
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: {
        background: 'src/background.ts',
        popup: 'src/popup/popup.html',
        report: 'src/report/report.html',
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});

// Pass 2 + 3: IIFE builds — content script and MAIN-world probe
for (const name of ['content', 'probe']) {
  await build({
    configFile: false,
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      rollupOptions: {
        input: `src/${name}.ts`,
        output: { format: 'iife', entryFileNames: `${name}.js` },
      },
    },
  });
}

// Source manifest lives in src/ so the repo root is never mistakable for a
// loadable extension folder — only dist/ is.
cpSync('src/manifest.json', 'dist/manifest.json');
cpSync('icons', 'dist/icons', { recursive: true });
cpSync('src/assets/platforms', 'dist/assets/platforms', { recursive: true });
cpSync('src/assets/tech', 'dist/assets/tech', { recursive: true });
