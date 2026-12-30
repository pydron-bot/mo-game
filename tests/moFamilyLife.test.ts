import * as T from 'three/webgpu';
import { it, expect } from 'vitest';
import { createFamily } from '../src/people/family/model';
import { typing } from '../src/house/everyday';
import { FamilyView } from '../src/house/familyView';
import { HOUSE_PEOPLE, peopleOn } from '../src/house/family';
import { movesFor } from '../src/studio/family';

it.each(['mom', 'dad'] as const)('%s has both hands over the keys and pauses to look up', (who) => {
  const baseRow = peopleOn(2).find((r) => r.who === who)!;
  expect(movesFor(baseRow)).toContain(baseRow.move);
  const row = baseRow.room === 'table' && baseRow.seat ? baseRow : { ...baseRow, room: 'table', at: [who === 'mom' ? 7.69 : 6.17, 0.79] as [number, number], yaw: who === 'mom' ? -Math.PI / 2 : Math.PI / 2, move: 'type' as const, seat: 0.47 };
  expect(movesFor({ ...row, room: 'table', move: 'type' })).toEqual(['sit', 'type']);
  const actor = createFamily(who);
  try {
    actor.group.rotation.y = row.yaw;
    actor.group.position.set(row.at[0], 0, row.at[1]);
    const hand = new T.Vector3();
    let high = 0,
      low = 1;
    for (let i = 0; i < 90; i++) {
      actor.pose('sit', i / 30, row.seat);
      typing(actor, i / 30, 0);
      for (const wrist of [actor.bones.handR, actor.bones.handL]) {
        wrist.getWorldPosition(hand);
        high = Math.max(high, hand.y);
        low = Math.min(low, hand.y);
        expect(Math.abs(hand.z - 0.79)).toBeLessThan(0.15);
        expect(Math.abs(hand.x - row.at[0])).toBeGreaterThan(0.26);
        expect(Math.abs(hand.x - row.at[0])).toBeLessThan(0.33);
      }
    }
    expect(high - low).toBeGreaterThan(0.006);
    expect(low).toBeGreaterThan(0.79);
    expect(high).toBeLessThan(0.84);
    actor.pose('sit', 1, row.seat);
    typing(actor, 1, 0);
    const working = actor.bones.head.rotation.x;
    actor.pose('sit', 1, row.seat);
    typing(actor, 1, 1);
    expect(working - actor.bones.head.rotation.x).toBeGreaterThan(0.2);
  } finally {
    actor.dispose();
  }
});
it('keeps other seats and older exported schedules usable', () => {
  for (const row of HOUSE_PEOPLE) {
    expect(movesFor(row)).toContain(row.move);
    if (row.room !== 'table') expect(movesFor(row)).not.toContain('type');
  }
  const floors = { first: new T.Group(), upper: new T.Group() };
  const mat = new T.MeshBasicMaterial();
  const view = new FamilyView(floors, mat);
  try {
    const schedule = HOUSE_PEOPLE.map((row) =>
      row.move === 'type' ? { ...row, move: 'sit' as const } : row,
    );
    for (const day of [1, 2, 3, 2]) {
      view.setDay(day, schedule);
      view.sync('first', 0.1, 6.9, 2.94, null);
      view.sync('upper', 0.1, 2.4, 1.71, null);
    }
    view.setDay(2);
    for (const row of peopleOn(2)) {
      for (let i = 0; i < 30; i++)
        view.sync('first', 1 / 30, row.at[0], row.at[1] + 1, {
          who: row.who,
          line: row.lines[0],
          mouth: 0.4,
        });
    }
    floors.first.traverse((obj) => {
      if (!obj.matrixWorld.elements.every(Number.isFinite)) throw Error(obj.name);
    });
  } finally {
    view.dispose();
    mat.dispose();
  }
});
