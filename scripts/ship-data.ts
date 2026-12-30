import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { moKinds, importGame } from '../src/studio/project';
import { compileCampaign } from '../src/studio/ship';
import { MO_DOC_KINDS } from '../src/schema';
import { familyKind } from '../src/studio/family';
import { storyKind } from '../src/studio/scenes';

export async function readCampaign(bytes: Uint8Array<ArrayBuffer>) {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const project = await importGame(store, new Blob([bytes]));
  const kinds = new Set<string>([...Object.values(MO_DOC_KINDS), familyKind, storyKind, 'music']);
  const unused = new Set(
    Object.values(project.manifest.documents)
      .map((e) => e.kind)
      .filter((k) => !kinds.has(k)),
  );
  if (unused.size) console.warn('Studio-only documents kept in the source ZIP:', [...unused].sort().join(', '));
  return compileCampaign(project);
}
