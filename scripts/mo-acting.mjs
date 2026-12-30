import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';

import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await launchGpuBrowser();
  const gl = process.argv.includes('--webgl'),
    phone = process.argv.includes('--phone');
  const page = await browser.newPage({
    hasTouch: true,
    viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 810 },
  });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(String(e));
    console.error(e);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || /device lost|THREE.TSL/i.test(m.text())) {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  const out = process.env.ROADMAP_SHOTS;
  if (out) mkdirSync(out, { recursive: true });

  const url = server.resolvedUrls.local[0];
  await page.goto(url + '?seed=42&tier=phone' + (gl ? '&webgl' : ''));
  await page.waitForFunction(() => !!window.mo, null, { timeout: 95000 });
  const stats = () => page.evaluate(() => window.mo.stats());
  const backend = (await stats()).backend;
  assert.equal(backend, gl ? 'WebGL2' : 'WebGPU');
  const shot = async (name) => {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    );
    const bounds = await page.locator('.story-frame canvas').boundingBox();
    const copy = await page.locator('.story-copy').boundingBox();
    assert.ok(
      bounds.x + bounds.width <= copy.x + 2 || bounds.y + bounds.height <= copy.y + 2,
      'Keep the caption outside the canvas',
    );
    const image = await page.screenshot({
      type: 'jpeg',
      quality: 92,
      ...(out ? { path: out + '/' + name + '.jpg' } : {}),
    });
    assert.ok(image.length > 6500);
    const info = await stats();
    console.log(name, info.mode, info.compiledAfterStart);
    assert.equal(info.compiledAfterStart, 0);
  };
  await page.evaluate(() => window.mo.openStory(0));
  await shot('table');
  await page.tap('#btnStoryNext');
  await shot('phone');
  await page.tap('#btnStoryNext');
  await shot('spoon');
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  await page.tap('#btnStoryTap');
  await shot('echo');
  await page.tap('#btnStoryTap');
  await page.tap('#btnStoryTap');
  await page.waitForSelector('#btnStoryNext');
  await shot('answer');
  await page.tap('#btnStoryNext');
  await shot('bed');
  await page.evaluate(() => window.mo.openTitle());
  await page.waitForSelector('#stage canvas');
  await page.evaluate(() => window.mo.enterMemory());
  await shot('memory');
  await page.evaluate(() => window.mo.exitMemory());
  assert.equal((await stats()).mode, 'title');
  await page.waitForSelector('#stage canvas');
  assert.deepEqual(errors, []);
  console.log(backend, 'Opening, rhythm, memory and return passed');
} finally {
  await browser?.close();
  await server.close();
}
