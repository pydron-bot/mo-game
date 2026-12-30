import {
  effects,
  type GameProject,
  type ProjectDocumentKind,
  type MaterialPresetDocument,
} from 'fresnel-engine/experimental';
export const effectKind: ProjectDocumentKind = {
  kind: 'mo-effect',
  label: 'Piece effect',
  folder: 'Effects',
  extension: 'effect.json',
  check(value) {
    effects.parseEffectFile(JSON.stringify(value));
  },
};
// Keep editor attachments separate from the game's portable room-piece schema.
type Attachments = { 'mo-effect': effects.EffectFile; material: MaterialPresetDocument };
function attachment(project: GameProject, kind: keyof Attachments, piece: string) {
  const name = 'Mơ · ' + piece;
  const id = Object.keys(project.manifest.documents).find((id) => {
    const entry = project.manifest.documents[id];
    return entry.kind === kind && entry.name === name;
  });
  return { name, id };
}
export async function attached<K extends keyof Attachments>(project: GameProject, kind: K, piece: string) {
  const { id } = attachment(project, kind, piece);
  return id ? project.read<Attachments[K]>(id) : undefined;
}
export async function attach<K extends keyof Attachments>(
  project: GameProject,
  kind: K,
  piece: string,
  next: Attachments[K] | null,
  preset?: MaterialPresetDocument,
) {
  const { name, id } = attachment(project, kind, piece);
  if (!id && !next) return;
  await project.commit('Design ' + piece, async (d) => {
    if (preset) await d.add('material', preset.id, preset);
    if (next) {
      if (id) await d.write(id, next);
      else await d.add(kind, name, next);
    } else if (id) d.remove(id);
  });
}
