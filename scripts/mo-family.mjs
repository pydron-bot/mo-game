import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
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
  async function save(name) {
    const url = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.94));
    const buf = Buffer.from(url.split(',')[1], 'base64');
    assert.ok(buf.length > 6000);
    if (out) writeFileSync(out + '/' + name + '.jpg', buf);
  }
  await page.goto(
    server.resolvedUrls.local[0] + 'src/people/family.html?check' + (phone ? '&phone' : '') + (gl ? '&webgl' : ''),
  );
  await page.waitForFunction(() => !!window.study);
  const { backend, actions, stats, child, play } = await page.evaluate(() => window.study);
  console.log(backend, stats);
  assert.equal(backend, gl ? 'WebGL 2' : 'WebGPU');
  assert.ok(stats.triangles + stats.outlineTriangles <= (phone ? 12000 : 30000) && stats.draws <= 6);
  await save('turn');
  const differences = await page.evaluate(() => {
    const canvas = document.querySelector('canvas'),
      ctx = canvas.getContext('2d'),
      size = canvas.width / 4;
    const cells = Array.from(
      { length: 8 },
      (_, i) => ctx.getImageData((i % 4) * size, Math.floor(i / 4) * size, size, size).data,
    );
    return cells.slice(1).map((cell, i) => {
      let changed = 0;
      for (let p = 0; p < cell.length; p += 4) if (Math.abs(cell[p] - cells[i][p]) > 24) changed++;
      return changed / (size * size);
    });
  });
  console.log('Adjacent silhouette changes', differences);
  assert.ok(
    differences.every((n) => n > 0.025),
    'repeated turn frames',
  );
  const source = process.env.FAMILY_SHEET;
  await page.locator('input').setInputFiles(
    source || {
      name: 'family.jpg',
      mimeType: 'image/jpeg',
      buffer: execFileSync('git', ['show', 'ecd106d1:docs/art/family.jpg']),
    },
  );
  await page.waitForFunction(() => window.study.loaded() && document.querySelector('p').dataset.ready === 'pairs');
  await save('pairs');
  await page.locator('#lines').tap();
  await page.waitForFunction(() => document.querySelector('p').dataset.ready === 'pairs');
  await save('overlay');
  const samples = await page.evaluate(() => window.study.samples);
  assert.deepEqual(
    samples.map((row) => row.length),
    [6, 6, 5, 6, 5],
  );
  assert.ok(samples.flat().every((p) => Number.isFinite(p.error)));
  // Catch misregistered crops or a wrong camera. These are normalized
  // screen distances, not measurements of the person in world space.
  for (const i of [0, 1, 2])
    assert.ok(
      samples[i].every((p) => p.error < 32),
      'portrait alignment ' + i,
    );
  console.log(
    'Landmarks at 512 px',
    samples.map((row) => row.map((p) => p.label + ' ' + Math.round(p.error)).join(', ')),
  );
  if (out) writeFileSync(out + '/fit.json', JSON.stringify(samples, null, 2));
  // Include the renderer's full-screen output pass in the frame accounting.
  const baseline = await page.evaluate(() => window.study.draw('empty'));
  console.log('Empty scene', baseline);
  for (const mode of ['solo', 'crowd']) {
    const frame = await page.evaluate(async (mode) => {
      let result;
      for (let i = 0; i < 7; i++) {
        await new Promise(requestAnimationFrame);
        result = await window.study.draw(mode, i / 60, 'mug');
      }
      return result;
    }, mode);
    console.log(mode, frame);
    assert.equal(
      frame.drawCalls - baseline.drawCalls,
      stats.draws + (mode === 'solo' ? 0 : child.draws + 2 * play.draws),
    );
    const total = (s) => s.triangles + s.outlineTriangles;
    assert.equal(
      frame.triangles - baseline.triangles,
      total(stats) + (mode === 'solo' ? 0 : total(child) + 2 * total(play)),
    );
    if (mode === 'crowd') await save('crowd');
  }
  for (const [name, duration] of Object.entries(actions)) {
    // Look, walk and breathe return to centre halfway through the loop.
    const peak = duration * (['look', 'walk', 'breathe'].includes(name) ? 0.25 : 0.5);
    await page.evaluate(
      async ([action, end]) => {
        for (const time of [0, end / 2, end - 1 / 60, end]) {
          await new Promise(requestAnimationFrame);
          await window.study.draw('scene', time, action);
        }
      },
      [name, peak],
    );
    await save(name);
  }
  assert.equal(await page.evaluate(() => window.study.compiled()), 0);
  assert.deepEqual(errors, []);
  console.log('Eight actions, two scales in scene, no new pipelines');
} finally {
  await browser?.close();
  await server.close();
}
