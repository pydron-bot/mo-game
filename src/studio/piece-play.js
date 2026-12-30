import { Object3D } from 'three/webgpu';
import { playEffects } from '@desk/effects/fire';
import { applyCoats, releaseCoats } from '@editor/coats';
import { attached } from './piece-art';

export async function piecePlay(project, piece, view, warn) {
  const effect = await attached(project, 'mo-effect', piece.id);
  const finish = await attached(project, 'material', piece.id);
  if (!effect && !finish) return;
  const target = new Object3D();
  const point = piece.props[0] ?? piece.obstacles[0] ?? { x: 0, z: 0 };
  target.position.set(point.x, 0, point.z);
  const fx = effect ? playEffects(view.scene, [{ id: piece.id, effect }], () => target, warn) : undefined;
  const group = view.scene.getObjectByName('mo-piece-props');
  const applied = [];
  let first = true;
  return {
    step(dt, player) {
      // setProps assigns the pool at the first sync. Coat only active props.
      if (finish && group && first) {
        first = false;
        for (const child of group.children) {
          if (!child.visible) continue;
          applyCoats(child, finish.surface.coats);
          applied.push(child);
        }
        if (!applied.length) {
          warn('This piece has no visible props to coat.');
        }
      }
      return fx?.update(view.pipeline.renderer, view.camera, dt, player) ?? 0;
    },
    dispose() {
      fx?.dispose();
      for (const child of applied) releaseCoats(child);
    },
  };
}
