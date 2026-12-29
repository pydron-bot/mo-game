import { motionKind } from '@desk/motion/document';
export const additionalKinds = [motionKind];

export async function startArt(project, piece, view, warn) {
  return (await import('./piece-play')).piecePlay(project, piece, view, warn);
}
