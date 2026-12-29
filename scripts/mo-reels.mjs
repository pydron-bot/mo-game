// Exercise the offline review with the files a reader checks out.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

const require = createRequire(resolve(process.argv[2], 'package.json'));
const { chromium } = require('playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(new URL('../docs/art/motion.html', import.meta.url).href);
  const names = await page.locator('option').evaluateAll((nodes) => nodes.map((n) => n.value));
  assert.equal(names.length, new Set(names).size);
  const expected = names.flatMap((name) => ['game', 'side'].map((view) => name + '-' + view + '.webm'));
  const movies = readdirSync(new URL('../docs/art/moves/', import.meta.url)).filter((x) => x.endsWith('.webm'));
  assert.deepEqual(movies.sort(), expected.sort());
  let frames = 0;
  for (const name of names) {
    await page.selectOption('select', name);
    await page.waitForFunction(
      (name) =>
        Array.from(document.querySelectorAll('video')).every(
          (v) => v.currentSrc.includes('/' + name + '-') && v.readyState >= 2 && !v.seeking,
        ) && !document.querySelector('#next').disabled,
      name,
      { timeout: 7000 },
    );
    const counts = await page.locator('video').evaluateAll((nodes) =>
      nodes.map((v) => {
        if (v.videoWidth !== 576 || v.videoHeight !== 360) throw new Error(v.src);
        return Math.round(v.duration * 60);
      }),
    );
    assert.ok(counts[0] >= 2 && counts[0] === counts[1], name);
    frames += counts[0];
    await page.locator('#next').tap();
    assert.equal(await page.locator('output').textContent(), '2 / ' + counts[0]);
  }
  await page.tap('#slow');
  await page.tap('#play');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('video')].every(
      (v) => v.currentTime > 0.05 && !v.paused && v.playbackRate === 0.25,
    ),
  );
  await page.tap('#play');
  assert.deepEqual(errors, []);
  console.log(names.length, 'matched pairs,', frames, 'frames per view, stepping and quarter speed passed');
} finally {
  await browser.close();
}
