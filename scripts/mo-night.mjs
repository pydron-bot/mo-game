import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const out = process.env.ROADMAP_SHOTS;
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  if (out) mkdirSync(out, { recursive: true });
  await server.listen();
  browser = await launchGpuBrowser();
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(90000);
  const gl = process.argv.includes('--webgl');
  await page.goto(server.resolvedUrls.local[0] + 'src/studio/index.html' + (gl ? '?webgl' : ''));
  const ready = () =>
    page.waitForFunction(
      () => document.querySelector('h1')?.textContent && !document.querySelector('main').inert,
    );
  const shot = async (name) => {
    if (out) await page.screenshot({ path: out + '/' + name + '.png' });
  };
  const field = (name) => page.getByLabel(name, { exact: true });
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap();
  await ready();
  await page.tap('#route');
  await field('Stop 1').selectOption('classroom');
  assert.equal(await field('Stop 3').inputValue(), 'water_puppet_stage');
  await field('Stop 4').selectOption('laughing_pavilion');
  await shot('night');
  await tap('Save route');
  await ready();
  await page.reload();
  await ready();
  await page.tap('#route');
  assert.equal(await field('Stop 4').inputValue(), 'laughing_pavilion');
  await tap('Cancel');
  await ready();
  await page.selectOption('#doc', { label: 'The Golden Stage' });
  await page.getByRole('heading', { name: 'The Golden Stage' }).waitFor();
  await field('X').fill('2');
  await field('Weather').selectOption('rain');
  await field('Wind').fill('-1.4');
  await field('Weather Strength').fill('0.9');
  await page.tap('#save');
  await ready();
  await page.reload();
  await ready();
  assert.equal(await field('X').inputValue(), '2');
  assert.equal(await field('Weather').inputValue(), 'rain');
  await shot('stage');
  await page.tap('#play');
  await page.waitForSelector('output[data-backend]', { timeout: 95000 });
  assert.equal(
    await page.locator('output[data-backend]').getAttribute('data-backend'),
    gl ? 'WebGL 2' : 'WebGPU',
  );
  await page.waitForFunction(() => document.querySelector('output[data-backend]')?.value.includes(' · '));
  await shot('play');
  assert.deepEqual(errors, []);
  console.log('Night, stage, weather and play passed', gl ? 'WebGL 2' : 'WebGPU');
} finally {
  await browser?.close();
  await server.close();
}
