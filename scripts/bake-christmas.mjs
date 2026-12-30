// Offline, once per art change. Only a single textured plane ships behind the two live actors.
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const server = await createServer({
  server: { port: 0, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
  plugins: [
    {
      name: 'christmas-set',
      configureServer(s) {
        s.middlewares.use('/bake', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(
            '<!doctype html><link rel="icon" href="data:,"><script type="module" src="/scripts/winter-set.mjs"></script>',
          );
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  browser = await launchGpuBrowser();
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e));
  await page.goto(server.resolvedUrls.local[0] + 'bake');
  await page.waitForFunction(() => !!window.plate, null, { timeout: 60000 });
  const data = await page.evaluate(() => window.plate);
  const image = Buffer.from(data.split(',')[1], 'base64');
  if (image.length < 14000) throw Error('Empty winter set');
  writeFileSync('src/acting/christmas-home.jpg', image);
  console.log(image.length, 'bytes');
} finally {
  await browser?.close();
  await server.close();
}
