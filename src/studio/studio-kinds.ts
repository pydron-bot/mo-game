import type { ProjectDocumentKind } from 'fresnel-engine/experimental';
// The plain game installation has no Studio source checkout. The authoring
// server supplies the actual graph validator in place of this module.
export const additionalKinds: ProjectDocumentKind[] = [];
