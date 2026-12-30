import { LIGHTS } from '../src/people/lights/motion';
import { familyKind, type FamilyDoc } from '../src/studio/family';
import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { moKinds, putGame, archive, saveDoc } from '../src/studio/project';
import { writeFileSync } from 'node:fs';
import type { LevelDoc, RoomPieceDoc } from '../src/schema';
const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
const p = await store.create('Morning star');
await putGame(p);
for (const [id, entry] of Object.entries(p.manifest.documents)) {
  if (entry.kind === familyKind) {
    const doc = await p.read<FamilyDoc>(id);
    const lights = structuredClone(LIGHTS);
    lights.sister.ring = 0.74;
    lights.sparks = 8;
    await saveDoc(p, id, { ...doc, lights });
  }
  if (entry.kind === 'mo-piece') {
    const piece = await p.read<RoomPieceDoc>(id);
    if (piece.id === 'timber_jetty') {
      piece.props[0].w = 4.25;
      await saveDoc(p, id, piece);
    }
  }
  if (entry.kind !== 'mo-level') continue;
  const doc = await p.read<LevelDoc>(id);
  if (doc.id === 'lantern_street')
    await saveDoc(p, id, {
      ...doc,
      label: 'Morning star',
      introLine: 'Listen to the lights.',
      mood: { ...doc.mood, rim: '#bcf4ff' },
    });
}
writeFileSync(process.argv[2], new Uint8Array(await (await archive(p)).blob.arrayBuffer()));
