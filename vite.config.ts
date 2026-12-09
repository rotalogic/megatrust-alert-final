import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {parseSafePoints} from './shared/safePoints';

/** Validates the evacuation points while bundling, so a bad row stops the build. */
const safePointsData = (): Plugin => ({
  name: 'titik-evakuasi',
  transform(code, id) {
    if (!id.endsWith('/data/titik-evakuasi.csv')) return null;
    return {code: `export default ${JSON.stringify(parseSafePoints(code))};`, map: null};
  },
});

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), safePointsData()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Dead man's switch API server (see server/index.ts, run via `npm run server`).
      proxy: {
        '/api': 'http://localhost:8787',
      },
    },
  };
});
