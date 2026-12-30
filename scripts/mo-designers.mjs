import { designerServer } from './mo-desk.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(
    resolve(
      process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : process.argv[2],
      'scripts/headless-gpu.mjs',
    ),
  ).href
);
const out = process.env.ROADMAP_SHOTS;
const server = await designerServer(process.argv[2], 0);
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
  await page.addInitScript(() => {
    let last;
    new MutationObserver(() => {
      const s = document.querySelector('#message')?.textContent;
      if (s && last !== s) console.log('Designer', s);
      last = s;
    }).observe(document, { childList: true, subtree: true });
  });
  page.on('console', (m) => {
    if (m.text().startsWith('Designer ')) console.log(m.text());
  });
  await page.goto(url);
  await page.tap('#designers');
  await page.waitForSelector('.music-panel');
  console.log('Music panel open');
  await page.getByLabel('Tempo (BPM)').fill('107');
  await page.tap('.mp-write');
  await page.waitForSelector('.score-editor');
  await page.getByRole('button', { name: 'Save score' }).tap();
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('Score saved'));
  await page.reload();
  await page.waitForSelector('.score-editor');
  assert.equal(await page.getByLabel('Tempo (BPM)').inputValue(), '107');
  if (out) await page.screenshot({ path: resolve(out, 'music.jpg') });
  console.log('Score saved, reloaded');
  await page.tap('#moves');
  await page.getByLabel('Move', { exact: true }).selectOption('dash');
  assert.equal(await page.getByLabel('Move', { exact: true }).locator('option').count(), 20);
  await page.getByText('Open timeline').tap();
  const needle = page.getByLabel('Transition time');
  await needle.waitFor();
  await needle.fill('6');
  await page.waitForSelector('.motionDesk canvas');
  if (out) await page.screenshot({ path: resolve(out, 'motion.jpg') });
  await page.getByRole('button', { name: 'Save graph' }).tap();
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('Project graph'));
  await page.reload();
  await page.waitForSelector('.score-editor');
  await page.tap('#moves');
  await page.getByLabel('Move', { exact: true }).selectOption('dash');
  await page.waitForFunction(() => document.querySelector('#message').textContent === 'Project graph');
  console.log('Motion timeline reopened');
  for (const [character, move] of [
    ['ella', 'notice'],
    ['grandma', 'fold'],
    ['mom', 'mug'],
    ['paps', 'sign'],
    ['nana', 'stir'],
    ['dad', 'neck'],
  ]) {
    await page.getByLabel('Character', { exact: true }).selectOption(character);
    await page.getByLabel('Move', { exact: true }).selectOption(move);
    await page.getByText('Open timeline').tap();
    const preview = page.locator('canvas[data-cast="' + character + '"][data-backend]');
    await preview.waitFor({ timeout: 18000 });
    assert.equal(
      await preview.getAttribute('data-backend'),
      process.argv.includes('--webgl') ? 'WebGL 2' : 'WebGPU',
    );
    await needle.fill('31');
    await needle.fill('12');
    await page.waitForFunction(() => document.querySelector('.motionBar output')?.textContent === '0.20 s');
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    );
    if (out) await page.screenshot({ path: resolve(out, 'cast-' + character + '.jpg') });
    await page.getByRole('button', { name: 'Save graph' }).tap();
    await page.waitForFunction(() => document.querySelector('#message').textContent.includes('Project graph'));
    console.log(character, move, 'scrubbed and saved');
  }
  await page.tap('#pieces');
  await page.getByLabel('Piece', { exact: true }).selectOption('timber_jetty');
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('Original finish'));
  await page.tap('#material');
  await page.locator('[data-recipe="brick"]').first().tap();
  await page.tap('[data-apply]');
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('Project finish'));
  if (out) await page.screenshot({ path: resolve(out, 'finish.jpg') });
  await page.tap('#effect');
  await page.waitForSelector('.fireDesigner canvas');
  await page.tap('.fireDesigner [data-sky=rain]');
  await page.tap('.fireDesigner [data-attach]');
  await page.waitForFunction(
    () =>
      document.querySelector('#message').textContent.startsWith('Project finish') &&
      !document.querySelector('#message').textContent.includes('No effect'),
  );
  const saved = await page.locator('#message').textContent();
  await page.reload();
  await page.waitForSelector('.score-editor');
  await page.tap('#pieces');
  await page.getByLabel('Piece', { exact: true }).selectOption('timber_jetty');
  await page.waitForFunction((text) => document.querySelector('#message').textContent === text, saved);
  await page.tap('#try');
  await page.waitForURL('**/play.html*', { waitUntil: 'commit' });
  console.log('Entering Play');
  await page.waitForFunction(
    () =>
      document.querySelector('output')?.value.includes('playing') &&
      document.querySelector('output')?.value.includes('FX'),
    null,
    {
      timeout: 80000,
    },
  );
  const backend = await page.locator('header output').getAttribute('data-backend');
  console.log('Running', backend);
  assert.equal(backend, process.argv.includes('--webgl') ? 'WebGL 2' : 'WebGPU');
  assert.equal(await page.locator('canvas').count(), 1);
  await page.getByRole('button', { name: 'Music' }).tap();
  await page.waitForFunction(() => {
    if (!window.meter) return false;
    const signal = new Float32Array(2048);
    window.meter.getFloatTimeDomainData(signal);
    return signal.some((v) => Math.abs(v) > 0.0001);
  });
  if (out) await page.screenshot({ path: resolve(out, 'piece.jpg') });
  console.log('Measured audio');
  await page.getByRole('button', { name: 'Mute' }).tap();
  assert.equal(await page.locator('footer button[aria-pressed]').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(errors, []);
  console.log('Play music on and off');
} finally {
  await browser?.close();
  await server.close();
}
