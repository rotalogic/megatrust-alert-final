import crypto from 'node:crypto';
import fs from 'node:fs';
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

const listFiles = (dir: string, base = dir): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });

/**
 * Writes dist/sw.js after the build: service-worker/sw.js with the list of built files in front.
 * The version comes from the file contents, so any change replaces the old cache.
 */
const serviceWorker = (): Plugin => {
  let outDir = 'dist';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const files = listFiles(outDir).filter((file) => file !== 'sw.js').sort();
      const hash = crypto.createHash('sha1');
      for (const file of files) hash.update(file).update(fs.readFileSync(path.join(outDir, file)));
      const header =
        `const VERSION = ${JSON.stringify(hash.digest('hex').slice(0, 12))};\n` +
        `const PRECACHE = ${JSON.stringify(['/', ...files.map((file) => `/${file}`)])};\n\n`;
      fs.writeFileSync(path.join(outDir, 'sw.js'), header + fs.readFileSync(path.resolve(__dirname, 'service-worker/sw.js'), 'utf8'));
    },
  };
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), safePointsData(), serviceWorker()],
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
