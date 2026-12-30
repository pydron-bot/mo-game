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
  await page.goto(server.resolvedUrls.local[0] + 'src/people/interactions.html?check' + (gl ? '&webgl' : ''));
  await page.waitForFunction(() => !!window.demo);
  const { backend, moves } = await page.evaluate(() => window.demo);
  assert.equal(backend, gl ? 'WebGL 2' : 'WebGPU');
  assert.equal(moves.length, 17);
  for (const move of moves) {
    const error = await page.evaluate((m) => window.demo.show(m, 0.42), move);
    assert.ok(error < 0.03, move + ' contact ' + error);
    await page.evaluate((m) => window.demo.show(m, m === 'toss' ? 0.93 : m === 'scooter' ? 0.57 : 1.89), move);
    const shot = await page.screenshot({
      type: 'jpeg',
      quality: 91,
      ...(out ? { path: out + '/' + move + '.jpg' } : {}),
    });
    assert.ok(shot.length > 6500);
  }
  await page.tap('#stop');
  assert.equal(await page.evaluate(() => window.demo.active()), null);
  await page.selectOption('select', 'lift');
  await page.tap('#play');
  await page.locator('#height').fill('0.54');
  await page.locator('#seek').fill('0.42');
  assert.equal(await page.textContent('#level'), '54 cm');
  assert.equal(await page.textContent('#time'), '0.42 s');
  assert.equal(await page.evaluate(() => window.demo.active()), 'lift');
  if (phone) {
    await page.setViewportSize({ width: 390, height: 844 });
    if (out) await page.screenshot({ path: out + '/portrait.jpg' });
  }
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(backend, moves.length, 'moves, scrub, retarget, interrupt passed');
} finally {
  await browser?.close();
  await server.close();
}
