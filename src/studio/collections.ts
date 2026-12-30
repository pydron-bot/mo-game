import { MO_DOC_LIMITS, type MoProjectBundle, type LearnWordDoc, type DialogueLineDoc } from '../schema';

type Options = { id: string; label: string }[];
const options = (items: string[]) => items.map((id) => ({ id, label: id.replaceAll('_', ' ') }));
export function choices(path: string, key: string, data: MoProjectBundle): Options | undefined {
  if (path === '/pieceIds') return data.pieces;
  if (path === '/rooms') return data.levels;
  if (/^\/waves\/\d+$/.test(path)) return data.enemies;
  if (path === '/slots')
    return options([
      'north_center',
      'nw_corner',
      'ne_corner',
      'sw_corner',
      'se_corner',
      'west_mid',
      'east_mid',
      'south_center',
      'nw_inner',
      'ne_inner',
    ]);
  if (key === 'weather') return options(['clear', 'rain', 'steam', 'chalk']);
  if (key === 'aiStyle') return options(['swarm_scatter', 'sweep_mark', 'grid_stamp', 'mirror_dance']);
  if (key === 'tone') return options(['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang']);
  if (key === 'kind' && path.startsWith('/obstacles/'))
    return options(['block', 'desk', 'steam', 'fire', 'awning']);
  if (key === 'kind' && path === '/pickup') return options(['health', 'memory']);
  return undefined;
}

export function collection(path: string, data: MoProjectBundle) {
  if (path === '/waves' && data.enemies.length) return { label: 'wave', create: () => [data.enemies[0].id] };
  if (/^\/waves\/\d+$/.test(path))
    return { label: 'enemy', create: () => data.enemies[0].id, max: MO_DOC_LIMITS.maxWaveEnemies, min: 1 };
  if (path === '/pieceIds' && data.pieces.length) return { label: 'piece', create: () => data.pieces[0].id };
  if (path === '/obstacles')
    return { label: 'obstacle', create: () => ({ kind: 'block', x: 0, z: 0, hw: 0.5, hh: 0.5 }) };
  if (path === '/learnWords')
    return {
      label: 'word',
      create: (): LearnWordDoc => ({
        id: crypto.randomUUID(),
        vi: '',
        en: '',
        tone: 'ngang',
        contour: [
          [0, 0.5],
          [1, 0.5],
        ],
        draft: true,
        foundAt: '',
        neededAt: '',
        returnDays: [1],
        pictureHint: '',
      }),
    };
  if (path === '/lines')
    return {
      label: 'line',
      create: (): DialogueLineDoc => ({
        id: crypto.randomUUID(),
        speaker: '',
        vi: '',
        parts: [{ vi: '', en: '' }],
        noteForReader: '',
        draft: true,
      }),
    };
  if (path.endsWith('/parts')) return { label: 'part', create: () => ({ vi: '', en: '' }), min: 1 };
  if (path.endsWith('/contour')) return { label: 'point', create: () => [1, 0.5], min: 2 };
  if (path.endsWith('/returnDays')) return { label: 'day', create: () => 1 };
}
