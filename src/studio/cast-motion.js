import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, Vector3 } from 'three';
import { skeleton } from '@desk/motion/document';
import { ANIM_STRIDE } from '@acting-animation';
import { createChild } from '../people/child/model';
import { performer } from '../people/child/perform';
import { durations } from '../people/child/score';
import { createFamily } from '../people/family/model';

export function castMember(who) {
  if (who === 'ella') {
    const model = createChild('hoodie', false);
    const actor = performer(model);
    return { model, moves: durations, pose: (move, t) => actor.pose(move, t, 0) };
  }
  const model = createFamily(who, false);
  return { model, moves: model.moves, pose: (move, t) => model.pose(move, t) };
}

// Keep local bone lengths. Just the displacement of the hips travels with
// the clip so a chair pose never changes the height of the skeleton.
export function bindings(model) {
  return skeleton.names.map((name, index) => {
    const bone = model.bones[name];
    if (!bone) throw Error('Missing game joint ' + name);
    const offset = bone.position.clone().sub(new Vector3().fromArray(skeleton.rest, index * ANIM_STRIDE));
    return { name, index, bone, offset };
  });
}
export function sampleRig(who, move) {
  const { model, moves, pose } = castMember(who);
  try {
    const duration = moves[move];
    if (!Number.isFinite(duration)) throw Error('Unknown cast move');
    const n = Math.ceil(duration * 60);
    const times = Array.from({ length: n + 1 }, (_, i) => (i * duration) / n);
    const tracks = bindings(model).map((joint) => ({ ...joint, q: [], p: [] }));
    const shifted = new Vector3();
    for (const time of times) {
      pose(move, time);
      for (const { bone, offset, p, q } of tracks) {
        bone.quaternion.toArray(q, q.length);
        shifted.copy(bone.position).sub(offset).toArray(p, p.length);
      }
    }
    const clip = new AnimationClip(
      'Mơ · ' + who + ' · ' + move,
      duration,
      tracks.flatMap(({ name, q, p }) => [
        new QuaternionKeyframeTrack(name + '.quaternion', times, q),
        ...(['root', 'hips'].includes(name) ? [new VectorKeyframeTrack(name + '.position', times, p)] : []),
      ]),
    ).optimize();
    return AnimationClip.toJSON(clip);
  } finally {
    model.dispose();
  }
}
