import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three';
import { buildHumanoidRig, humanoidDims } from 'fresnel-engine/characters';
import { followers } from '../people/follow';
import { motion, seconds, type Move } from '../people/moves';

// Sample on demand. Only a chosen move travels in the archive. Follow-on
// bones (hair, props) belong to the game, outside Studio's humanoid skeleton.
export function sampleMove(move: Move) {
  const duration = seconds[move];
  if (!Number.isFinite(duration)) throw Error('Choose a game move.');
  // Rotations and the root offset transfer to a rig of any height.
  const rig = buildHumanoidRig(humanoidDims());
  const sample = motion(rig, followers(rig, false), () => {});
  const frames = Math.ceil(duration * 60);
  const times = Array.from({ length: frames + 1 }, (_, i) => (duration * i) / frames);
  const bones = Object.entries(rig.bones).map(([name, bone]) => ({ name, bone, values: [] as number[] }));
  const positions: number[] = [];
  for (let i = 0; i <= frames; i++) {
    sample(move, i / frames);
    rig.bones.root.position.toArray(positions, 3 * i);
    for (const { bone, values } of bones) bone.quaternion.toArray(values, 4 * i);
  }
  const tracks = bones.map(({ name, values }) => new QuaternionKeyframeTrack(name + '.quaternion', times, values));
  const position = new VectorKeyframeTrack('root.position', times, positions);
  return AnimationClip.toJSON(new AnimationClip('Mơ · ' + move, duration, [position, ...tracks]).optimize());
}
