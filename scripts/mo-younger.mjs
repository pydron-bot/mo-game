import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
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
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(String(e));
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || /device lost|THREE.TSL/i.test(m.text())) {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  const out = process.env.ROADMAP_SHOTS;
  if (out) mkdirSync(out, { recursive: true });
  async function save(name) {
    await page.waitForFunction(() => !!document.querySelector('canvas').dataset.ready);
    if (['steps', 'crawl', 'squat', 'look', 'clap', 'draw', 'reach'].includes(name)) {
      const changed = await page.evaluate(() => {
        const c = document.querySelector('canvas'),
          ctx = c.getContext('2d'),
          q = c.width / 4;
        const pixels = ctx.getImageData(0, 0, c.width, q).data;
        let n = 0;
        for (let y = 0; y < q; y++)
          for (let x = 0; x < q; x++) {
            const i = (y * c.width + x) * 4;
            if (
              Math.abs(pixels[i + 1] - pixels[i + 1 + 8 * q]) > 20 ||
              Math.abs(pixels[i + 1] - pixels[i + 1 + 4 * q]) > 20
            )
              n++;
          }
        return n / (q * q);
      });
      assert.ok(changed > 0.006, name + ' motion frames repeated');
    }
    const url = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.95));
    const buf = Buffer.from(url.split(',')[1], 'base64');
    if (out) writeFileSync(out + '/' + name + '.jpg', buf);
    assert.ok(buf.length > 15000, name);
  }
  await page.goto(
    server.resolvedUrls.local[0] +
      'src/people/younger.html?check' +
      (phone ? '&phone' : '') +
      (gl ? '&webgl' : ''),
  );
  await page.waitForFunction(() => !!window.younger);
  const { backend, stats } = await page.evaluate(() => window.younger);
  console.log(backend, stats);
  assert.equal(backend, gl ? 'WebGL 2' : 'WebGPU');
  for (const s of stats) assert.ok(s.triangles <= (phone ? 9000 : 20000));
  await save('baby');
  await page.selectOption('#age', 'toddler');
  await save('toddler');
  await page.locator('#family').tap();
  await save('family');
  for (const age of ['baby', 'toddler']) {
    await page.selectOption('#age', age);
    await page.locator('#compare').tap();
    await save(age + '-compare');
    for (const clip of await page.locator('#move option').evaluateAll((opts) => opts.map((o) => o.value))) {
      await page.selectOption('#move', clip);
      await save(clip);
    }
  }
  await page.locator('#play').tap();
  await page.waitForFunction(() => document.querySelector('canvas').dataset.ready === 'play');
  await page.locator('#play').tap();
  assert.equal(await page.evaluate(() => window.younger.compiled()), 0, 'pipelines created after warmup');
  console.log('Both turnarounds, family, two comparisons, 13 clips, play and pause, zero new pipelines');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
