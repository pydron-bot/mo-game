import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await launchGpuBrowser();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(String(e));
    console.log(e);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || /device lost|THREE.TSL/i.test(m.text())) {
      errors.push(m.text());
      console.log(m.text());
    }
  });
  const args = process.argv
    .slice(3)
    .map((x) => x.slice(2))
    .join('&');
  await page.goto(server.resolvedUrls.local[0] + 'src/people/portrait.html?' + args);
  await page.waitForFunction(() => !!window.portrait);
  const backend = await page.evaluate(() => window.backend);
  assert.equal(backend, process.argv.includes('--webgl') ? 'WebGLBackend' : 'WebGPUBackend');
  console.log(backend);
  const out = process.env.ROADMAP_SHOTS;
  if (out) mkdirSync(out, { recursive: true });
  async function save(file) {
    if (!out) return;
    const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.94));
    writeFileSync(out + '/' + file + '.jpg', Buffer.from(data.split(',')[1], 'base64'));
  }
  if (process.argv.includes('--turn')) {
    const weights = await page.evaluate(() => window.turnWeights);
    assert.equal(weights.length, 8);
    if (!process.argv.includes('--plain')) {
      assert.ok(weights[0][2] > 0.99 && weights[7][1] > 0.99);
      assert.ok(weights[3][0] > 0.9 && weights[4][0] > 0.9);
    }
    await save('turn');
  } else if (process.argv.includes('--play')) {
    const result = await page.evaluate(() => window.playSize);
    console.log('Screen height and triangle counts', result);
    assert.ok(result.height >= 60 && result.height <= 140);
    assert.ok(result.totals.every((n) => n > 0 && n <= 15000));
    await save('play');
  } else {
    await save('portrait');
    await page.evaluate(() => window.trace());
    await save('overlay');
    for (const x of [-12, 0, 12]) {
      const stats = await page.evaluate((x) => window.portrait(0, x, x / 20), x);
      console.log(x, stats);
      assert.ok(stats.triangles + stats.outlineTriangles <= (args.includes('phone') ? 15000 : 30000));
      await save('light' + x);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
