import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves this repository from /INKLEAF/; the dev server stays at /.
  base: command === 'build' ? '/INKLEAF/' : '/',
  plugins: [react()],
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
}));
