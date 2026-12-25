import { defineConfig } from 'vite';

// `base: './'` keeps every URL relative, so the build runs from /inaudible/, a domain root,
// or any other folder without being rebuilt.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900, sourcemap: false },
  server: { host: '127.0.0.1' },
});
