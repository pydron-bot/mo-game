import { preview } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';

import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
let browser;
try {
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
    if (out) await page.screenshot({ path: resolve(out, name + '.jpg'), quality: 92 });
  };
  await page.evaluate(() => window.mo.openHouse());
  await page.getByRole('button', { name: 'Evening', exact: true }).tap();
  await page.waitForFunction(() => window.mo.lights().shown === 1, null, { timeout: 60000 });
  await shot('home');
  assert.equal(await page.evaluate(() => window.mo.houseTriggerTouch('curtain_table').handMove), 'pull');
  // Let the seated hands, room-entry attention and day changes reach the screen.
  for (const [name, day, x, z] of [
    ['desk', 2, 6.92, 2.95],
    ['kitchen', 2, 10.51, 2.89],
    ['color', 2, 1.73, 1.63],
    ['tree', 3, 1.98, 3.3],
  ]) {
    await page.evaluate(async ([day, x, z]) => {
      window.mo.houseSetDay(day);
      window.mo.houseMoveTo('first', x, z);
      for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
    }, [day, x, z]);
    await shot(name);
    assert.equal((await stats()).compiledAfterStart, 0);
    console.log(backend, name);
  }
  await page.evaluate(() => window.mo.startPlaying());
  for (const [jump, room] of [
    ['jumpStreet', 'lantern_street'],
    ['jumpClassroom', 'classroom'],
    ['jumpMarket', 'morning_market'],
    ['jumpGiantKitchen', 'giant_kitchen'],
    ['jumpBoss', 'mirror_stage'],
  ]) {
    const before = await page.evaluate((name) => {
      window.mo[name]();
      return window.mo.stats().tick;
    }, jump);
    await page.waitForFunction((tick) => window.mo.stats().tick >= tick + 3, before);
    const state = await page.evaluate(() => {
      const s = window.mo.sim().state;
      return { room: s.currentRoom, lanes: s.lanes.length, traps: s.traps.length };
    });
    assert.equal(state.room, room);
    if (jump === 'jumpMarket' || jump === 'jumpGiantKitchen') {
      assert.equal(state.lanes + state.traps, 0);
    }
    await shot(room);
    console.log(backend, room);
  }
  assert.equal((await stats()).compiledAfterStart, 0);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
