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
  await page.goto(
    server.resolvedUrls.local[0] + 'src/people/older.html?' + (gl ? 'webgl&' : '') + (phone ? 'phone' : ''),
  );
  await page.waitForSelector('canvas[data-ready="turn"]', { timeout: 60000 });
  async function save(name) {
    console.log(name, await page.locator('p').textContent());
    const visible = await page.locator('canvas').evaluate((c) => {
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let foreground = 0;
      for (let j = 0; j < data.length; j += 64) if (data[j] < 200 && data[j] > 15) foreground++;
      return (foreground * 64) / data.length;
    });
    assert(visible > 0.025 && visible < 0.98, name + ' is blank');
    if (out)
      writeFileSync(
        resolve(out, name + '.jpg'),
        Buffer.from(
          await page.locator('canvas').evaluate((c) => c.toDataURL('image/jpeg', 0.94).split(',')[1]),
          'base64',
        ),
      );
  }
  await save('first');
  await page.locator('#years').tap();
  await save('ages');
  await page.locator('#family').tap();
  await save('family');
  await page.locator('#compare').tap();
  for (const name of ['ella', 'mom', 'dad']) {
    await page.selectOption('#who', name);
    for (const age of ['15', '20', '32']) {
      await page.selectOption('#age', age);
      await save(name + age);
      if (name === 'ella') {
        await page.locator('#overlay').tap();
        await save('overlay' + age);
        await page.locator('#compare').tap();
      }
    }
  }
  await page.selectOption('#who', 'ella');
  await page.selectOption('#age', '15');
  await page.selectOption('#move', 'draw');
  await save('draw');
  for (const m of ['laughing', 'tired', 'calm']) {
    await page.selectOption('#mood', m);
    await save(m);
  }
  const method = await page.locator('p').textContent();
  assert(method.includes(gl ? 'WebGL 2' : 'WebGPU'), method);
  for (const name of ['ella', 'mom', 'dad']) {
    await page.selectOption('#who', name);
    await page.selectOption('#move', 'walk');
    await page.locator('#play').tap();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.ready === 'play');
    await page.locator('#play').tap();
  }
  assert.equal(await page.locator('canvas').getAttribute('data-late'), '0');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
