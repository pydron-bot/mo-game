import type { MoRenderer } from '../render';
import type { RoomPieceDoc } from '../schema';
import type { GameProject, ProjectDocumentKind } from 'fresnel-engine/experimental';
// The plain game installation has no Studio source checkout. The authoring
// server supplies the actual graph validator in place of this module.
export const additionalKinds: ProjectDocumentKind[] = [];
type Art = { step(dt: number, player: { x: number; z: number }): number; dispose(): void };
export async function startArt(
  _project: GameProject,
  _piece: RoomPieceDoc,
  _view: MoRenderer,
  _warn: (text: string) => void,
): Promise<Art | undefined> {
  return undefined;
}
