// Simple 3D model of the measured house (docs/house.json) as pictures: every room from the
// game's camera, to be drawn and built over. node scripts/house-blockout.mjs <three/build> <out dir> [views.json]
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const [build, out, extra] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)('playwright');
const house = JSON.parse(readFileSync(new URL('../docs/house.json', import.meta.url)));
mkdirSync(out, { recursive: true });

async function draw({ house: H, view, w, h }) {
  const T = await import('/three.module.js');
  const F = H[view.floor], up = view.floor === 'upper', S = H.story, scene = new T.Scene(); scene.background = new T.Color('#faf3e8');
  const mats = {}, mat = c => mats[c] ??= new T.MeshLambertMaterial({ color: c });
  const box = (x, y, z, a, b, c, col, rot = 0) => { const m = new T.Mesh(new T.BoxGeometry(a, b, c), mat(col)); m.position.set(x, y, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const room = F.rooms.find(r => r.id === view.room), pts = room?.outline ?? [[0, -1], [12.3, view.floor === 'first' ? 12.3 : 9.9]];
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1])), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const FL = { carpet: '#d9c9b2', tile: '#a3978a', closet: '#cbbba4', concrete: '#b9b6b0' };
  const layers = [[F, 0]]; if (view.open) layers.push([H[up ? 'first' : 'upper'], up ? -S : S]);
  for (const [L, lift] of layers) {
    for (const r of L.rooms) if (FL[r.floor]) { const s = new T.Shape(r.outline.map(p => new T.Vector2(p[0], -p[1]))); const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshLambertMaterial({ color: FL[r.floor], side: 2 })); m.rotation.x = -Math.PI / 2; m.position.y = lift; m.receiveShadow = true; scene.add(m); }
    for (const a of L.walls) {
      const [p, q] = [a.from, a.to], len = Math.hypot(q[0] - p[0], q[1] - p[1]), rot = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      const flat = Math.abs(q[1] - p[1]) < .02, my = (p[1] + q[1]) / 2, near = !view.eye && (room ? flat && (view.reverse ? my < cy && my < y0 + 1.5 : my > cy && my > y1 - 1.5) : false);
      const high = room || view.eye ? H.ceiling : 1.15, col = room ? room.walls : view.eye ? '#e6e2da' : '#efe9df', th = .11;
      const put = (s, e, b, t, c) => { if (e - s < .01) return; if (near) { b = Math.min(b, .12); t = Math.min(t, .12); if (t <= b) return; } t = Math.min(t, high); if (t <= b) return; const d = (s + e) / 2 / len; box(p[0] + (q[0] - p[0]) * d, lift + (b + t) / 2, p[1] + (q[1] - p[1]) * d, e - s + (s <= 0 || e >= len ? .05 : 0), t - b, th, c, rot); };
      let at = 0;
      for (const o of [...a.openings].sort((m, n) => m.from - n.from)) {
        put(at, o.from, 0, 9, col); at = o.to; const D = H.doorHeight, win = o.kind === 'window';
        if (o.kind === 'rail') { for (let i = o.from; i <= o.to; i += .12) put(i, i + .035, 0, .9, '#3a2320'); put(o.from, o.to, .9, .98, '#3a2320'); if (up || view.eye || room) {} continue; }
        if (win) { put(o.from, o.to, 0, .75, col); put(o.from, o.to, .78, 2.05, '#cfe4f2'); }
        else if (o.kind === 'glassdoor' || o.kind === 'sidelight') put(o.from, o.to, .02, D, '#cfe4f2');
        else if (o.kind === 'slidingdoor' || o.kind === 'lockeddoor' || (o.kind === 'door' && !(view.openDoors ?? true))) put(o.from, o.to, .02, D, '#ffffff');
        else if (o.kind === 'garagedoor') put(o.from, o.to, .02, 2.1, '#ffffff');
        put(o.from, o.to, win ? 2.08 : D, 9, col);
      }
      put(at, len, 0, 9, col);
    }
    if (L.railings) for (const r of L.railings) { if (L === H.first) continue; const [p, q] = [r.from, r.to], len = Math.hypot(q[0] - p[0], q[1] - p[1]), rot = -Math.atan2(q[1] - p[1], q[0] - p[0]); for (let i = 0; i <= len; i += .12) box(p[0] + (q[0] - p[0]) * i / len, lift + .45, p[1] + (q[1] - p[1]) * i / len, .035, .9, .035, '#3a2320'); box((p[0] + q[0]) / 2, lift + .93, (p[1] + q[1]) / 2, len, .07, .07, '#3a2320', rot); }
    for (const t of L.things) for (const way of [t.faces ?? []].flat()) { // yellow = the side it faces, with an arrow
      const [dx, dz] = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] }[way], wx = t.max[0] - t.min[0], wz = t.max[1] - t.min[1], X = (t.min[0] + t.max[0]) / 2 + dx * wx / 2, Z = (t.min[1] + t.max[1]) / 2 + dz * wz / 2;
      const plate = box(X + dx * .008, lift + (t.base + t.top) / 2, Z + dz * .008, dx ? .016 : wx * .86, (t.top - t.base) * .8, dz ? .016 : wz * .86, '#ffd23f'); plate.castShadow = false;
      const a = new T.Mesh(new T.ShapeGeometry(new T.Shape([[-.1, -.12], [.1, -.12], [.1, .06], [.2, .06], [0, .3], [-.2, .06], [-.1, .06]].map(p => new T.Vector2(...p)))), new T.MeshBasicMaterial({ color: '#ffd23f', side: 2 }));
      a.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz)); a.position.set(X, lift + t.top + .015, Z); scene.add(a); const e = a.clone(); e.scale.setScalar(1.35); e.material = new T.MeshBasicMaterial({ color: '#2b2320', side: 2 }); e.position.y -= .008; e.position.x -= dx * .03; e.position.z -= dz * .03; scene.add(e);
    }
    for (const t of L.things) box((t.min[0] + t.max[0]) / 2, lift + (t.base + t.top) / 2, (t.min[1] + t.max[1]) / 2, t.max[0] - t.min[0], t.top - t.base, t.max[1] - t.min[1], t.color);
    const st = H.first.stairs, landing = st.landing.height;
    for (const t of L.trees) for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.ConeGeometry(.42 * t.height / 2 * (1 - i * .2), t.height * .36, 14), mat(t.color)); m.position.set(t.at[0], lift + (t.room === 'stairs' ? landing : 0) + t.height * (.22 + i * .2), t.at[1]); m.castShadow = true; scene.add(m); }
  }
  { const st = H.first.stairs, l = up ? -S : 0, c = '#d9c9b2', lo = st.lower, la = st.landing, hi = st.upper, n = lo.steps, d = (lo.max[1] - lo.min[1]) / n, xm = (lo.min[0] + lo.max[0]) / 2, ww = lo.max[0] - lo.min[0];
    if (!up || view.open || view.room === undefined || view.room === 'upperhall') {
      for (let i = 0; i < n; i++) { const t = la.height * (i + 1) / (n + 1), z = lo.max[1] - d * (i + .5); box(xm, l + t / 2, z, ww, t, d, c); box(lo.min[0] - .05, l + t / 2 + .5, z, .035, t > 0 ? .95 : 0, .035, '#3a2320').position.y = l + t + .45; }
      const a = Math.atan2(la.height * n / (n + 1), lo.max[1] - lo.min[1]); const r = box(lo.min[0] - .05, l + la.height / 2 + 1.0, (lo.min[1] + lo.max[1]) / 2, .07, .07, Math.hypot(la.height * .9, lo.max[1] - lo.min[1]), '#3a2320'); r.rotation.x = a;
      box((la.min[0] + la.max[0]) / 2, l + la.height - .1, (la.min[1] + la.max[1]) / 2, ww, .2, la.max[1] - la.min[1], c);
      const k = hi.steps, dx = (hi.max[0] - hi.min[0]) / k; for (let i = 0; i < k; i++) { const t = la.height + (S - la.height) * (i + 1) / k; box(hi.max[0] - dx * (i + .5), l + t - .15, (hi.min[1] + hi.max[1]) / 2, dx, .3, hi.max[1] - hi.min[1], c); }
    } }
  if (room?.accent) { const ac = room.accent; box(x1 + .0, H.ceiling / 2, cy, .02, H.ceiling, y1 - y0, ac.color); }
  if (view.eye) for (const id of ['dining', 'ella']) { const r = F.rooms.find(q => q.id === id); if (!r) continue; const X = Math.max(...r.outline.map(p => p[0])), a = Math.min(...r.outline.map(p => p[1])), b = Math.max(...r.outline.map(p => p[1])); box(X, 1.22, (a + b) / 2, .02, 2.44, b - a, r.accent.color); }
  const sun = new T.DirectionalLight('#fff1dc', 2.2); sun.position.set(cx - 5, 9, cy + 6); sun.target.position.set(cx, 0, cy); sun.castShadow = !view.eye; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: .5, far: 30 }); scene.add(sun, sun.target, new T.HemisphereLight('#ffffff', '#c9b9a6', 1.9));
  const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(w, h); R.shadowMap.enabled = true; document.body.style.margin = 0; document.body.append(R.domElement);
  let cam;
  if (view.eye) { cam = new T.PerspectiveCamera(view.fov ?? 75, w / h, .05, 60); cam.position.set(view.eye[0], view.eye[2] ?? 1.5, view.eye[1]); cam.lookAt(view.look[0], view.look[2] ?? 1.2, view.look[1]); }
  else {
    const m = .14; if (room) R.clippingPlanes = [new T.Plane(new T.Vector3(1, 0, 0), -(x0 - m)), new T.Plane(new T.Vector3(-1, 0, 0), x1 + m), new T.Plane(new T.Vector3(0, 0, 1), -(y0 - m)), new T.Plane(new T.Vector3(0, 0, -1), y1 + m)];
    cam = new T.PerspectiveCamera(28, w / h, .1, 200); const pitch = view.pitch ?? .92, dir = new T.Vector3(0, Math.sin(pitch), (view.reverse ? -1 : 1) * Math.cos(pitch)), mid = new T.Vector3(cx, room ? .7 : .2, cy); let dist = 4;
    const cs = []; for (const x of [x0, x1]) for (const z of [y0, y1]) for (const y of [0, room && z === (view.reverse ? y1 : y0) ? 2.4 : room ? 1 : .8]) cs.push(new T.Vector3(x, y, z));
    for (; dist < 90; dist += .2) { cam.position.copy(mid).addScaledVector(dir, dist); cam.lookAt(mid); cam.updateMatrixWorld(); if (cs.every(c => { const v = c.clone().project(cam); return Math.abs(v.x) < .93 && Math.abs(v.y) < .93; })) break; }
  }
  R.render(scene, cam);
}
const views = extra && existsSync(extra) ? JSON.parse(readFileSync(extra)) : [
  { name: 'floor-first', floor: 'first', pitch: 1.05 }, { name: 'floor-upper', floor: 'upper', pitch: 1.05 },
  ...['living', 'table', 'kitchen', 'dining', 'hall', 'backhall', 'laundry', 'bathroom'].map(room => ({ name: room, floor: 'first', room })),
  // From the window side: what stands against the front wall shows only its back to the game's camera.
  ...['living', 'table', 'kitchen'].map(room => ({ name: room + '-reverse', floor: 'first', room, reverse: true })), { name: 'parents-reverse', floor: 'upper', room: 'parents', reverse: true }, { name: 'guest-reverse', floor: 'upper', room: 'guest', reverse: true },
  ...['upperhall', 'ella', 'hallbath', 'guest', 'parents', 'parentsbath', 'momcloset'].map(room => ({ name: room, floor: 'upper', room })),
];
const b = await chromium.launch(), w = 960, h = 720;
await Promise.all([0, 1, 2].map(async k => { for (let i = k; i < views.length; i += 3) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => console.error(views[i].name, e.message));
  await p.route('http://house.local/**', r => { const f = new URL(r.request().url()).pathname; return f === '/' ? r.fulfill({ contentType: 'text/html', body: '<body>' }) : r.fulfill({ contentType: 'text/javascript', body: readFileSync(join(resolve(build), f)) }); });
  await p.goto('http://house.local/'); await p.evaluate(draw, { house, view: views[i], w, h });
  await p.screenshot({ path: join(out, `plan-${views[i].name}.jpg`), type: 'jpeg', quality: 82 }); await p.close();
} }));
await b.close(); console.log(views.length, 'pictures in', out);
