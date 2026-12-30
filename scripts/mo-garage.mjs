import { createServer } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';

import assert from 'node:assert/strict';
const { launchGpuBrowser } = await import(
  pathToFileURL(resolve(process.argv[2], 'scripts/headless-gpu.mjs')).href
);
const server = await createServer({
  plugins: [
    {
      name: 'garage-three',
      resolveId(id) {
        if (id === '/garage-three.js') return id;
      },
      load(id) {
        if (id === '/garage-three.js') return "export * from 'three/webgpu';";
      },
    },
  ],
  server: { port: 0, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
});
let browser;
try {
  await server.listen();
  browser = await launchGpuBrowser();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /device lost/i.test(m.text())) errors.push(m.text());
  });
  await page.route('**/view-cars', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  );
  await page.goto(server.resolvedUrls.local[0] + 'view-cars');
  const gl = process.argv.includes('--webgl');
  const result = await page.evaluate(async (forceWebGL) => {
    const [{ HOUSE_DATA }, { newBatch }, { pushOwnPiece }, T] = await Promise.all([
      import('/src/house/data.ts'),
      import('/src/house/furniture.ts'),
      import('/src/house/pieces.ts'),
      import('/garage-three.js'),
    ]);
    const r = new T.WebGPURenderer({ antialias: true, forceWebGL });
    await r.init();
    const sheet = document.createElement('canvas'),
      ctx = sheet.getContext('2d');
    sheet.width = 1420;
    sheet.height = 1200;
    const scene = new T.Scene();
    scene.background = new T.Color('#f8eddf');
    const sun = new T.DirectionalLight(0xfff3dd, 2.05);
    sun.position.set(-4, 6, 4);
    scene.add(sun, new T.HemisphereLight(0xfffaff, 0xe5c6ab, 2.5));
    const counts = [];
    const cars = HOUSE_DATA.first.things.filter((t) => t.room === 'garage' && t.name.endsWith('car'));
    for (const [j, t] of cars.entries()) {
      const b = newBatch();
      pushOwnPiece(b, newBatch(), t);
      const geo = new T.BufferGeometry();
      for (const [a, values] of [
        ['position', b.pos],
        ['color', b.col],
        ['normal', b.norm],
      ])
        geo.setAttribute(a, new T.Float32BufferAttribute(values, 3));
      geo.setIndex(b.idx);
      geo.translate(-(t.min[0] + t.max[0]) / 2, 0, -(t.min[1] + t.max[1]) / 2);
      const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
      scene.add(mesh);
      for (const [i, [x, y, z]] of [
        [0, 0.09, -1],
        [1, 0.08, 0],
        [0, 0.09, 1],
        [0.86, 0.33, -0.75],
      ].entries()) {
        const w = i % 2 ? 904 : 516,
          h = 300,
          height = i === 3 ? 3.12 : 2.38,
          wide = (height * w) / h;
        const cam = new T.OrthographicCamera(-wide / 2, wide / 2, height / 2, -height / 2, 0.1, 35);
        cam.position.set(x * 9, 0.85 + y * 9, z * 9);
        cam.lookAt(0, 0.85, 0);
        r.setSize(w, h, false);
        r.render(scene, cam);
        const left = i % 2 ? 516 : 0,
          top = 600 * j + Math.floor(i / 2) * h;
        ctx.drawImage(r.domElement, left, top);
        const img = ctx.getImageData(left, top, w, h).data;
        let n = 0;
        for (let k = 0; k < img.length; k += 64) if (img[k] < 210 && img[k] > 5) n++;
        counts.push((n * 64) / img.length);
      }
      scene.remove(mesh);
      geo.dispose();
      mesh.material.dispose();
    }
    const { HouseView } = await import('/src/house/renderer.ts');
    const house = new HouseView();
    scene.add(house.group);
    house.group.visible = true;
    const eye = new T.PerspectiveCamera(48, 16 / 9, 0.05, 50);
    eye.position.set(3.25, 3.85, 3.25);
    eye.lookAt(3.2, 0.6, 8.84);
    house.sync(3.18, 0, 8.6, 'first', null, null, 0, 0, eye.position.z, eye.position.x, eye.position.y);
    house.setView(3.18, 0, 8.6, eye.position.x, eye.position.z, true);
    r.setSize(1152, 648, false);
    await r.compileAsync(scene, eye);
    r.render(scene, eye);
    const room = r.domElement.toDataURL('image/jpeg', 0.93).split(',')[1];
    house.dispose();
    const backend = r.backend instanceof T.WebGLBackend ? 'WebGL 2' : 'WebGPU';
    r.dispose();
    return { backend, counts, room, jpg: sheet.toDataURL('image/jpeg', 0.94).split(',')[1] };
  }, gl);
  console.log(result.backend, result.counts.map((n) => n.toFixed(2)).join(' '), errors);
  assert.equal(result.backend, gl ? 'WebGL 2' : 'WebGPU');
  assert(result.room.length > 18000, 'Garage scene did not render');
  assert.equal(result.counts.length, 8);
  assert(result.counts.every((v) => v > 0.09 && v < 0.9));
  assert.deepEqual(errors, []);
  const out = process.env.ROADMAP_SHOTS;
  if (out) {
    mkdirSync(out, { recursive: true });
    writeFileSync(resolve(out, 'room.jpg'), Buffer.from(result.room, 'base64'));
    writeFileSync(resolve(out, 'garage.jpg'), Buffer.from(result.jpg, 'base64'));
  }
} finally {
  await browser?.close();
  await server.close();
}
