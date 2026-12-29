import { describe, expect, it } from 'vitest';
import { DEMO_ROOM_ORDER, roomTag } from '../src/rules/rooms';

describe('the level shown in the corner', () => {
  it('counts five levels and leaves the chapel rest out', () => {
    expect(DEMO_ROOM_ORDER.map((_, step) => roomTag(DEMO_ROOM_ORDER, step))).toEqual([
      'Level 1/5', 'Level 2/5', 'Level 3/5', 'A quiet moment', 'Level 4/5', 'Level 5/5',
    ]);
  });
});
