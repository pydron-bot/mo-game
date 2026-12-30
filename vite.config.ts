import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { offlineApp } from 'fresnel-engine/vite';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base: './',
  define: { __MO_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    offlineApp({
      id: 'mo-game',
      version: pkg.version,
      manifest: './public/manifest.webmanifest',
    }),
  ],
  // One three.js for the game and the engine, or materials of one are strangers to the other.
  resolve: { dedupe: ['three', '@dimforge/rapier3d-deterministic-compat'] },
  // Only the separate authoring server supplies the source designers. Scanning
  // their aliases here breaks prebundling and can split Three's TSL state.
  optimizeDeps: { exclude: ['three'], entries: ['index.html', 'src/**/*.html', '!src/studio/designers.html'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: [fileURLToPath(new URL('./tests/helpers/giftBaseSetup.ts', import.meta.url))],
  },
});
