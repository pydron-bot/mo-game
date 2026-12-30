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
  await page.goto(url);
  const shot = async (name) => {
    if (out) await page.screenshot({ path: out + '/' + name + '.jpg', quality: 92 });
  };
  const select = async (kind) => {
    await page.selectOption('#kind', kind);
    await page.waitForFunction(() => !document.querySelector('main').inert);
  };
  await page.waitForFunction(() => document.querySelector('h1')?.textContent || document.querySelector('.error'));
  console.log(await page.locator('[role=status]').textContent());
  await shot('desk');
  assert.equal(await page.locator('h1').textContent(), 'Moon Pond');
  assert.equal(await page.locator('#kind option').count(), 8);
  const waves = page
    .locator('summary')
    .filter({ hasText: /^Waves/ })
    .first();
  await waves.click();
  await page.getByRole('button', { name: 'Add wave', exact: true }).tap();
  await page.getByRole('button', { name: 'Add enemy', exact: true }).last().tap();
  const added = page.locator('details[open] details[open] select').last();
  await added.selectOption('perfect_score');
  await page.tap('#save');
  await page.waitForFunction(() => document.querySelector('[role=status]').textContent.includes('Saved'));
  await page.reload();
  await waves.click();
  await page.locator('details[open] details summary').last().click();
  assert.equal(await added.inputValue(), 'perfect_score');
  await shot('waves');
  await select('mo-enemy');
  await shot('enemy');
  const hp = page.getByLabel('Hp', { exact: true });
  const original = await hp.inputValue();
  await hp.fill('0');
  await page.tap('#save');
  await page.waitForSelector('.error');
  await hp.fill('97');
  await page.tap('#save');
  await page.waitForFunction(() => document.querySelector('[role=status]').textContent.includes('Saved'));
  await page.tap('#undo');
  await page.waitForFunction(
    (v) =>
      Array.from(document.querySelectorAll('label')).some(
        (l) => l.textContent === 'Hp' && l.querySelector('input')?.value === v,
      ),
    original,
  );
  await page.tap('#redo');
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('label')).some(
      (l) => l.textContent === 'Hp' && l.querySelector('input')?.value === '97',
    ),
  );
  console.log('history ok');
  const done = page.waitForEvent('download');
  await page.tap('#export');
  const archive = await done;
  const project = page.locator('#project');
  const first = await project.inputValue();
  await page.setInputFiles('#file', await archive.path());
  await page.waitForFunction(
    (first) => document.querySelector('#project').value !== first || document.querySelector('.error'),
    first,
  );
  const copy = await project.inputValue();
  assert.notEqual(copy, first);
  assert.equal(await page.locator('#project option').count(), 2);
  await select('mo-enemy');
  assert.equal(await hp.inputValue(), '97');
  await hp.fill('98');
  await project.selectOption(first);
  await page.waitForFunction(() => !document.querySelector('main').inert);
  assert.equal(await hp.inputValue(), '97');
  await project.selectOption(copy);
  await page.waitForFunction(() => !document.querySelector('main').inert);
  assert.equal(await hp.inputValue(), '98');
  // Open this checkout's game without overwriting the selected project.
  await hp.fill('99');
  await page.tap('#new-game');
  await page.waitForFunction(
    () => document.querySelector('#project').options.length === 3 && !document.querySelector('main').inert,
  );
  assert.equal(await page.locator('h1').textContent(), 'Moon Pond');
  assert.equal(await page.locator('#doc option').count(), 9);
  await select('mo-enemy');
  assert.equal(await hp.inputValue(), original);
  await project.selectOption(copy);
  await page.waitForFunction(() => !document.querySelector('main').inert);
  assert.equal(await hp.inputValue(), '99');
  console.log('Current game and saved edits are independent');
  await select('mo-words');
  await page.locator('summary').filter({ hasText: /Lines/ }).first().click();
  await page.locator('details[open] details summary').first().click();
  await page.getByLabel('Word needed').first().scrollIntoViewIfNeeded({ timeout: 4500 });
  await shot('words');
  await page.setViewportSize({ width: 1150, height: 750 });
  await select('mo-weapon');
  await shot('weapon');
  await page.tap('#play');
  await page.waitForURL('**/play.html*');
  await page.waitForFunction(() => document.querySelector('output').value.includes('playing'), null, {
    timeout: 65000,
  });
  const backend = await page.locator('header output').getAttribute('data-backend');
  assert.equal(backend, process.argv.includes('--webgl') ? 'WebGL 2' : 'WebGPU');
  assert.equal(await page.locator('#stage canvas').count(), 1);
  console.log('Play here', backend);
  await page.tap('#hit');
  await page.tap('#dash');
  await shot('play');
  await page.tap('header a');
  await page.waitForURL('**/index.html*');
  await page.waitForFunction(() => document.querySelector('#kind').value === 'mo-weapon');
  assert.equal(await project.inputValue(), copy);
  await page.setViewportSize({ width: 390, height: 756 });
  await select('mo-scene');
  await page.locator('#doc').selectOption({ index: 2 });
  await page.waitForFunction(() => !document.querySelector('main').inert);
  await page.getByLabel('Look at').selectOption('partner');
  await page.getByRole('button', { name: 'Insert after', exact: true }).tap();
  await page.getByLabel('Gesture', { exact: true }).selectOption('smile');
  await shot('performance-keys');
  await page.getByLabel('Caption', { exact: true }).fill('Listen first');
  await page.tap('#play');
  await page.waitForSelector('#spoon');
  assert.equal(await page.locator('canvas.take').getAttribute('data-backend'), backend);
  await page.locator('#seek-take').fill('5.1');
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
  );
  const gap = await page.locator('canvas.take').getAttribute('data-palm-gap');
  assert.ok(gap && Number(gap) < 0.018);
  await shot('palms');
  await page.locator('#seek-take').fill('0.2');
  assert.equal(await page.locator('#stage h1').textContent(), 'Listen first');
  for (let i = 0; i < 3; i++) await page.tap('#spoon');
  assert.match(await page.locator('#translation').textContent(), /_____/);
  await page.tap('#help');
  assert.doesNotMatch(await page.locator('#translation').textContent(), /_____/);
  await shot('memory');
  await page.tap('#next');
  await page.waitForFunction(() => document.querySelector('#stage h1')?.textContent === 'Bedtime.');
  await page.tap('header a');
  await page.waitForURL('**/index.html*');
  await page.waitForSelector('#kind option', { state: 'attached' });
  await select('mo-family');
  await page.setViewportSize({ width: 390, height: 756 });
  await page.waitForSelector('.family canvas');
  const visit = page.getByLabel('Visit', { exact: true });
  assert.equal(await visit.locator('option').count(), 10);
  const lights = page.locator('.two-lights');
  await lights.locator(':scope > summary').tap();
  await lights.getByText('Pearl', { exact: true }).tap();
  const sparks = page.getByLabel('Sparks', { exact: true });
  await sparks.fill('0');
  await lights.getByText('Reset lights').tap();
  assert.equal(await sparks.inputValue(), '22');
  await sparks.fill('8');
  await page.getByLabel('Circle radius (m)').fill('0.74');
  await lights.scrollIntoViewIfNeeded();
  await shot('two-lights');
  await lights.locator(':scope > summary').tap();
  const plan = page.locator('.family canvas');
  await plan.scrollIntoViewIfNeeded();
  await shot('family');
  const pos = await plan.boundingBox();
  await plan.tap({ position: { x: pos.width / 2, y: 2 } });
  await page.waitForSelector('.family .error');
  const x = page.getByLabel('X · m'),
    z = page.getByLabel('Z · m');
  const initialX = Number(await x.inputValue()),
    initialZ = Number(await z.inputValue());
  await plan.tap({ position: { x: ((initialX + 0.1) * pos.width) / 12.4, y: (initialZ * pos.height) / 12.4 } });
  assert.notEqual(Number(await x.inputValue()), initialX);
  await page.getByLabel('Line 1 text').fill('A new greeting');
  await page.getByLabel('Everyday move').selectOption('laugh');
  await page.tap('#play');
  await page.waitForURL('**/play.html*');
  await page.waitForSelector('footer.rehearsal #hit:enabled', { timeout: 65000 });
  assert.equal(await page.locator('header output').getAttribute('data-backend'), backend);
  assert.match(await page.locator('#note').textContent(), /A new greeting/);
  await shot('visit');
  await page.getByRole('button', { name: 'Evening' }).tap();
  await page.waitForFunction(() => document.querySelector('header output').value === 'Two lights');
  await page.waitForSelector('header output[data-lights="0.74,8"]');
  await shot('evening');
  await page.getByRole('button', { name: 'Resume visit' }).tap();
  assert.match(await page.locator('#note').textContent(), /A new greeting/);
  for (let i = 0; i < 3; i++) await page.tap('#hit');
  await page.waitForSelector('#note small');
  await shot('visit-word');
  await page.tap('#hit');
  assert.equal(await page.locator('output').textContent(), 'Return');
  await page.tap('#dash');
  assert.match(await page.locator('#note').textContent(), /A new greeting/);
  await page.tap('header a');
  await page.waitForURL('**/index.html*');
  assert.equal(await page.getByLabel('Everyday move').inputValue(), 'laugh');
  assert.equal(await sparks.inputValue(), '8');
  assert.equal(await page.getByLabel('Circle radius (m)').inputValue(), '0.74');
  await visit.selectOption('5');
  await page.setViewportSize({ width: 1150, height: 750 });
  await shot('family-wide');
  await page.tap('#play');
  await page.waitForSelector('footer.rehearsal #hit:enabled', { timeout: 65000 });
  await shot('visit-upstairs');
  assert.deepEqual(errors, []);
  console.log('Eight kinds, family rehearsal, save, undo, redo, export, import, words and Play');
} finally {
  await browser?.close();
  await server.close();
}
