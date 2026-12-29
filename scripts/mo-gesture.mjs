import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await launchGpuBrowser();
  const page = await browser.newPage(
    process.argv.includes('--phone') ? { viewport: { width: 390, height: 740 }, hasTouch: true } : {},
  );
  const out = process.env.ROADMAP_SHOTS,
    errors = [];
  if (out) mkdirSync(out, { recursive: true });
  page.on('console', (m) => {
    if (m.type() === 'error' || /device lost|THREE.TSL/i.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(String(e));
  });
  await page.goto(
    server.resolvedUrls.local[0] +
      'src/people/gesture.html?inspect' +
      (process.argv.includes('--webgl') ? '&webgl' : ''),
  );
  await page.waitForFunction(() => window.pose !== undefined);
  assert.equal(await page.evaluate(() => window.backend), process.argv.includes('--webgl') ? 'WebGL2' : 'WebGPU');
  let previous;
  for (const [key, beat, close] of [
    ['bowl', 0, false],
    ['look', 1.22, false],
    ['blink', 2.45, false],
    ['lift', 0.78, true],
    ['tap', 1, true],
  ]) {
    await page.evaluate(({ beat, close }) => window.pose(beat, close), { beat, close });
    const image = await page.locator('canvas').screenshot({ type: 'jpeg', quality: 93 });
    assert.ok(image.length > 2400 && !image.equals(previous ?? Buffer.alloc(0)));
    previous = image;
    if (out) writeFileSync(out + '/' + key + '.jpg', image);
    console.log(key, image.length);
  }
  await page.getByRole('button', { name: 'Hands' }).click();
  assert.equal(await page.locator('#hand').getAttribute('aria-pressed'), 'false');
  await page.getByRole('slider').fill('2.3');
  assert.equal(await page.locator('output').textContent(), '2.30');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
