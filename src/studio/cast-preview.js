import { Group } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Animator, ANIM_STRIDE } from '@acting-animation';
import { preview as standard } from '@desk/motion/preview';
import { motions } from '@desk/motion/document';
import { bindings, castMember } from './cast-motion';
import { viewport } from './viewport';

function gamePreview(root, who) {
  const actor = castMember(who);
  const { model } = actor;
  const joints = bindings(model);
  const scene = new Group();
  scene.add(model.group);
  root.innerHTML =
    '<div class="motionStage"><canvas aria-label="Cast preview"></canvas></div><div class="motionLive"><output></output></div><div class="motionBar"><button type="button">Pause</button><input aria-label="Transition time" type="range" min="0" step="1"><output></output></div>';
  const canvas = root.querySelector('canvas'),
    button = root.querySelector('button'),
    slider = root.querySelector('input');
  const [state, time] = root.querySelectorAll('output');
  canvas.dataset.cast = who;
  let raf = 0,
    ended = false,
    view,
    orbit,
    anim,
    initial,
    layer,
    edge,
    frame = 0,
    frames = 180,
    playing = true,
    previous = 0,
    dirty = true;
  function seek(value) {
    if (!anim) return;
    if (value <= frame) {
      anim.restore(initial);
      frame = 0;
    }
    while (frame < value) {
      if (frame === 30) parameters(true);
      anim.update(1 / 60);
      frame++;
    }
    const current = anim.inspect().find((l) => l.layer === layer);
    const main = current.motions[0]?.name?.split(' · ').at(-1);
    // The game owns its facial rig, fingers, cloth and props. The graph owns
    // all body rotations and the hips and root translations, including blends.
    if (Object.hasOwn(actor.moves, main)) actor.pose(main, actor.moves[main] * current.progress);
    else if (who !== 'ella') actor.pose('breathe', frame / 60);
    else model.stand();
    for (const { bone, name, index, offset } of joints) {
      bone.quaternion.fromArray(anim.pose, index * ANIM_STRIDE + 3);
      if (name === 'root' || name === 'hips') bone.position.fromArray(anim.pose, index * ANIM_STRIDE).add(offset);
    }
    model.group.updateMatrixWorld(true);
    model.motion.reset();
    time.textContent = (frame / 60).toFixed(2) + ' s';
    state.textContent =
      who +
      ' · ' +
      current.state +
      ' · ' +
      current.motions.map((m) => Math.round(m.weight * 100) + '%').join(' + ');
    slider.value = String(frame);
    dirty = true;
  }
  function parameters(on) {
    for (const [k, rule] of Object.entries(edge?.when ?? {})) {
      if (typeof rule === 'boolean') anim.set(k, on ? rule : !rule);
      else if (rule.above !== undefined) anim.set(k, rule.above + (on ? 0.1 : 0));
      else if (rule.below !== undefined) anim.set(k, rule.below - (on ? 0.1 : 0));
      else anim.set(k, (rule.is ?? 0) + (on ? 0 : 1));
    }
  }
  function run(on) {
    playing = on;
    previous = performance.now() - (frame * 1000) / 60;
    button.textContent = on ? 'Pause' : 'Play';
  }
  function draw(ms) {
    if (ended) return;
    if (playing && anim) {
      const next = Math.floor((ms - previous) * 0.06);
      if (next >= frames) {
        seek(0);
        previous = ms;
      } else if (next >= 0 && next !== frame) seek(next);
    }
    if (dirty) {
      view.render();
      dirty = false;
    }
    raf = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(canvas);
  viewport(canvas, scene)
    .then((v) => {
      if (ended) {
        v.dispose();
        return;
      }
      view = v;
      const height = who === 'ella' ? 1.22 : 1.68;
      view.camera.position.set(1.2, height * 0.73, 1.65 * height);
      orbit = new OrbitControls(view.camera, canvas);
      orbit.target.set(0, height * 0.52, 0);
      orbit.enablePan = false;
      orbit.update();
      orbit.addEventListener('change', () => {
        dirty = true;
      });
      run(playing);
      raf = requestAnimationFrame(draw);
    })
    .catch((error) => {
      state.textContent = String(error);
      console.error(error);
    });
  button.onclick = () => run(!playing);
  slider.oninput = () => {
    run(false);
    seek(slider.valueAsNumber);
  };
  return {
    load(file, l, selected, transition) {
      layer = l.name;
      edge = transition;
      const layers = file.layers.map((item) =>
        item === l ? { ...item, transitions: edge ? [{ ...edge, from: selected }] : [] } : item,
      );
      const library = motions(file);
      anim = new Animator(library, { ...file, layers });
      parameters(false);
      anim.go(selected, { layer, fade: 0 });
      anim.update(0);
      initial = anim.save();
      const motion = l.states[selected].motion;
      const duration = typeof motion === 'string' ? library.get(motion).duration : 3;
      frames = Math.ceil(Math.max(3, duration + 1, (edge?.fade ?? 0) + 1.5) * 60);
      slider.max = String(frames);
      seek(0);
      run(true);
    },
    dispose() {
      ended = true;
      cancelAnimationFrame(raf);
      orbit?.dispose();
      resize.disconnect();
      view?.dispose();
      model.dispose();
    },
  };
}

/** Keep the engine graph editor and use its stock viewport for standard motions. */
export function preview(root) {
  let impl;
  return {
    load(file, ...args) {
      const who = file.clips
        .map((c) => /^Mơ · (ella|mom|dad|grandma|nana|paps) · /.exec(c.name)?.[1])
        .find(Boolean);
      impl ??= who ? gamePreview(root, who) : standard(root);
      impl.load(file, ...args);
    },
    dispose() {
      impl?.dispose();
    },
  };
}
