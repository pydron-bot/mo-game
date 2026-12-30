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
  const page = await browser.newPage({ viewport: { width: 390, height: 756 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => {
    console.log(e);
    errors.push(String(e));
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  const url =
    server.resolvedUrls.local[0] + 'src/studio/index.html' + (process.argv.includes('--webgl') ? '?webgl' : '');
  page.setDefaultTimeout(80000);
  page.on('requestfailed', (r) => console.log('Request failed', r.url()));
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination === this.context.destination && !window.meter) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.call(this, destination, ...args);
    };
  });
  await page.goto(url);
  async function shot(name) {
    if (out) await page.screenshot({ path: resolve(out, name + '.jpg'), quality: 92 });
  }
  async function audible() {
    await page.waitForFunction(() => {
      if (!window.meter) return false;
      const samples = new Float32Array(2048);
      window.meter.getFloatTimeDomainData(samples);
      return samples.some((v) => Math.abs(v) > 0.0001);
    });
  }
  await page.tap('.cues summary');
  await page.getByLabel('Tempo').fill('120');
  await page.getByLabel('Root', { exact: true }).selectOption('5');
  await page.getByLabel('Light step 2 · Off').tap();
  await page.getByLabel('Light step 2 · Soft').tap();
  await page.tap('#save');
  await page.waitForFunction(() => document.querySelector('[role=status]').textContent.includes('Saved'));
  await page.reload();
  await page.tap('.cues summary');
  await page.getByLabel('Light step 2 · Strong').waitFor();
  assert.equal(await page.getByLabel('Tempo').inputValue(), '120');
  assert.equal(await page.getByLabel('Root', { exact: true }).inputValue(), '5');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole('button', { name: 'Listen', exact: true }).tap();
  await audible();
  await page.getByRole('button', { name: 'Để ý', exact: true }).tap();
  await page.waitForSelector('.cue-grid span.now');
  await page.locator('.cues').scrollIntoViewIfNeeded();
  await shot('touch');
  await page.getByRole('button', { name: 'Stop', exact: true }).tap();
  console.log('Touch, tempo, root, save, sound and notice passed');
  for (const name of ['pond', 'street']) {
    if (name === 'street') {
      await page.tap('header a');
      await page.waitForURL('**/index.html*');
      await page.setViewportSize({ width: 1024, height: 600 });
      await page.locator('#doc option').first().waitFor({ state: 'attached' });
      const label = (await page.locator('#doc option').allTextContents()).find((x) => x.includes('Street'));
      assert.ok(label);
      await page.locator('#library').getByRole('button', { name: label }).tap();
      await page.waitForFunction(() => document.querySelector('h1').textContent.includes('Street'));
      await page.tap('.cues summary');
      assert.equal(await page.getByLabel('Tempo').inputValue(), '108');
      await page.locator('.cues').scrollIntoViewIfNeeded();
      await shot('wide');
    }
    await page.tap('#play');
    await page.waitForURL('**/play.html*');
    await page.waitForFunction(() => document.querySelector('output')?.value.includes('playing'));
    const backend = await page.locator('header output').getAttribute('data-backend');
    assert.equal(backend, process.argv.includes('--webgl') ? 'WebGL 2' : 'WebGPU');
    await page.getByRole('button', { name: 'Music', exact: true }).tap();
    await audible();
    await page.tap('#hit');
    await shot(name);
    await page.getByRole('button', { name: 'Mute', exact: true }).tap();
    console.log(backend, name, 'sound and mute passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
