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
  const lights = await page.evaluate(() => window.mo.lights());
  assert.equal(lights.radius, 0.74);
  assert.equal(lights.sparks, 8);
  const result = await page.evaluate(() => {
    const game = window.mo;
    const sim = game.sim();
    const pond = sim.state;
    const width = pond.props.find((p) => p.kind === 'jetty')?.w;
    game.jumpStreet();
    game.step({}, 2);
    return { width, room: sim.state.currentRoom, message: sim.state.roomMessage, rim: sim.state.mood?.rim };
  });
  assert.equal(result.room, 'lantern_street');
  assert.equal(result.rim, '#bcf4ff');
  if (result.width !== undefined) assert.equal(result.width, 4.25);
  await page.waitForFunction(() => document.body.textContent.includes('Morning star'));
  await page.waitForFunction(() => window.mo.stats().tick >= 8);
  if (out) await page.screenshot({ path: resolve(out, 'street.jpg'), quality: 92 });
  const current = await stats();
  console.log(backend, result, 'Pipelines after warmup', current.compiledAfterStart);
  assert.equal(current.compiledAfterStart, 0);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
