// The Studio designers ship in the Fresnel checkout, outside the runtime package.
import { createServer } from 'vite';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from '../package.json' with { type: 'json' };

export function designerServer(checkout, port = 5173) {
  if (!checkout) throw Error('Run node scripts/mo-desk.mjs <Fresnel engine checkout>');
  const engine = realpathSync(checkout);
  const studio = realpathSync(resolve(engine, 'examples/studio'));
  const editor = realpathSync(resolve(engine, 'tools/editor'));
  return createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-desk',
    // Let Mơ provide its own cast without copying or patching the Studio editor.
    plugins: [
      {
        name: 'mo-motion-cast',
        enforce: 'pre',
        resolveId(id, importer) {
          if (id === './preview' && importer === resolve(studio, 'motion/editor.ts'))
            return resolve('src/studio/cast-preview.js');
        },
      },
    ],
    define: { 'import.meta.env.MO_DESIGNERS': 'true', __MO_VERSION__: JSON.stringify(pkg.version) },
    resolve: {
      alias: {
        '@acting-animation': resolve(engine, 'src/animation/index.ts'),
        '@desk': studio,
        '@editor': editor,
        './studio-kinds': resolve('src/studio/addons.js'),
      },
      dedupe: ['three', 'fresnel-engine'],
    },
    server: {
      host: '127.0.0.1',
      port,
      hmr: false,
      fs: {
        allow: [
          process.cwd(),
          studio,
          editor,
          resolve(engine, 'src'),
          realpathSync('node_modules'),
          realpathSync('engine'),
        ],
      },
    },
    logLevel: 'error',
  });
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await designerServer(process.argv[2]);
  await server.listen();
  console.log(server.resolvedUrls.local[0] + 'src/studio/index.html');
}
