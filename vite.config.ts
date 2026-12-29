import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

function emittedFiles(directory: string, root = directory): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return emittedFiles(path, root);
    const name = relative(root, path).split(sep).join('/');
    return name === 'sw.js' ? [] : [name];
  });
}

/** Replace the development worker's marker with the complete production
 * asset graph. This keeps lazy imports and font files offline after the first
 * installed visit, rather than caching only the entry HTML. */
function offlineAssetManifest(base: string): Plugin {
  return {
    name: 'inkleaf-offline-asset-manifest',
    apply: 'build',
    writeBundle(options) {
      const outDir = resolve(options.dir ?? 'dist');
      const worker = join(outDir, 'sw.js');
      if (!existsSync(worker)) return;
      const urls = emittedFiles(outDir).map((file) => `${base}${file}`);
      const source = readFileSync(worker, 'utf8');
      const marker = '/* INKLEAF_PRECACHE_MANIFEST */';
      if (!source.includes(marker)) throw new Error('INKLEAF service-worker manifest marker is missing.');
      writeFileSync(worker, source.replace(marker, `PRECACHE.push(...${JSON.stringify(urls)});`));
    },
  };
}

export default defineConfig(({ command }) => {
  // Relative production URLs work both at the sandbox preview root and when
  // GitHub Pages serves the repository under /INKLEAF/.
  const base = command === 'build' ? './' : '/';
  return {
    // GitHub Pages serves this repository from /INKLEAF/; the dev server stays at /.
    base,
    plugins: [react(), offlineAssetManifest(base)],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      // The sandbox previews the app through a proxied https origin.
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      allowedHosts: true,
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 1400,
      rollupOptions: {
        output: {
          manualChunks: {
            prosemirror: [
              'prosemirror-model',
              'prosemirror-state',
              'prosemirror-view',
              'prosemirror-commands',
              'prosemirror-history',
              'prosemirror-keymap',
              'prosemirror-inputrules',
              'prosemirror-schema-list',
              'prosemirror-tables',
            ],
            io: ['docx', 'mammoth'],
          },
        },
      },
    },
  };
});
