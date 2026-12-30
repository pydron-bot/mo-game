import { it, expect } from 'vitest';
import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import {
  contactTime,
  createInteractions,
  handContact,
  interactions,
  gripSpan,
  type Interaction,
} from '../src/people/child/interactions';
import { createRide } from '../src/people/child/ride';

it.each([false, true])('lands on all three heights and cancels every action, scooter attached=%s', (withRide) => {
  const actor = createChild('hoodie', false);
  const ride = withRide ? createRide(actor) : undefined;
  const player = createInteractions(actor, ride);
  const g = actor.group;
  g.position.set(2, 0.3, -1.6);
  g.rotation.y = -0.81;
  g.updateMatrixWorld(true);
  let worst = 0;
  try {
    for (const name of Object.keys(interactions) as Interaction[]) {
      for (const y of [0.24, 0.73, 1.15]) {
        const span = gripSpan(name);
        const contact = new T.Vector3(span ? 0 : -0.093, y, 0.245);
        const world = g.localToWorld(contact.clone());
        player.begin(name, world);
        const start = handContact(actor, name);
        player.step(0.083);
        expect(handContact(actor, name).distanceTo(start), name).toBeGreaterThan(0.001);
        player.sample(contactTime);
        for (const side of span ? (['R', 'L'] as const) : (['R'] as const)) {
          const aim = g.localToWorld(contact.clone().add(new T.Vector3(side === 'L' ? span : -span, 0, 0)));
          const d = handContact(actor, name, side).distanceTo(aim);
          worst = Math.max(worst, d);
          if (d >= 0.03) console.log('miss', name, y, side, d);
        }
        if (name !== 'scooter')
          for (const s of [-1, 1]) {
            const foot = actor.bones[s > 0 ? 'footL' : 'footR'];
            const heel = g.worldToLocal(foot.getWorldPosition(new T.Vector3()));
            expect(heel.distanceTo(new T.Vector3(0.072 * s, 0.054, 0)), name + ' ' + y).toBeLessThan(0.004);
          }
        for (const t of [0.56, 0.83, 1.14, 1.85]) {
          player.sample(t);
          expect(actor.skeleton.bones.every((b) => b.matrixWorld.elements.every(Number.isFinite))).toBe(true);
        }
        player.cancel();
        expect(player.active).toBeNull();
        expect(actor.bones.root.position.length()).toBe(0);
        expect(ride?.scooter.visible ?? false).toBe(false);
      }
    }
    console.log('Worst hand error in metres', worst);
    expect(worst).toBeLessThan(0.03);
  } finally {
    ride?.dispose();
    actor.dispose();
  }
});

it('breaks off without inheriting the seated root, grip, prop or elapsed time', () => {
  const actor = createChild('hoodie'),
    ride = createRide(actor),
    player = createInteractions(actor, ride);
  const aim = new T.Vector3(-0.093, 0.73, 0.245);
  try {
    for (const move of Object.keys(interactions) as Interaction[]) {
      player.begin(move, aim);
      player.step(0.77);
      player.begin('press', aim);
      expect(player.elapsed).toBe(0);
      expect(ride.scooter.visible).toBe(false);
      expect(actor.bones.root.position.y).toBe(0);
      player.step(0.08);
      player.cancel();
      player.step(0.15);
      expect(player.elapsed).toBe(0);
      expect(actor.bones.middleR.rotation.z).toBe(0);
    }
  } finally {
    ride.dispose();
    actor.dispose();
  }
});

it('follows a moving handle, moves the prop and releases a throw', () => {
  const actor = createChild('hoodie'),
    player = createInteractions(actor);
  const aim = new T.Vector3(-0.093, 0.73, 0.245);
  try {
    for (const move of ['pull', 'push', 'pickup', 'lift', 'hug', 'toss', 'trace'] as const) {
      player.begin(move, aim);
      player.sample(contactTime, new T.Vector3(0, 0.61, 0.235));
      const p = handContact(actor, move);
      expect(p.z).toBeCloseTo(0.235, 3);
      player.sample(1.12);
      const end = handContact(actor, move);
      if (move === 'pull') expect(end.z).toBeLessThan(0.14);
      else if (move === 'push') expect(end.z).toBeGreaterThan(0.285);
      else if (move === 'trace') expect(end.z).toBeCloseTo(0.235, 3);
      else expect(end.y).toBeGreaterThan(0.68);
      if (move === 'toss') expect(Math.abs(actor.bones.middleR.rotation.z)).toBeLessThan(0.01);
    }
    expect(() => player.sample(-1)).toThrow();
    expect(() => player.step(NaN)).toThrow();
    expect(() => player.begin('reach', new T.Vector3(Infinity, 0, 0))).toThrow();
  } finally {
    actor.dispose();
  }
});

it.each(['bed', 'chair'] as const)('rests the thighs on the %s and bends both knees', (move) => {
  const child = createChild('hoodie', false);
  try {
    const action = createInteractions(child);
    const top = move === 'chair' ? 0.41 : 0.52;
    const mark = new T.Vector3(0, top, move === 'chair' ? -0.16 : 0.245);
    action.begin(move, mark);
    action.sample(1.89);
    for (const side of ['L', 'R'] as const) {
      const hip = child.bones[`thigh${side}`].getWorldPosition(new T.Vector3());
      const knee = child.bones[`shin${side}`].getWorldPosition(new T.Vector3());
      const foot = child.bones[`foot${side}`].getWorldPosition(new T.Vector3());
      expect(hip.z - mark.z).toBeLessThan(0);
      expect(hip.y - top).toBeCloseTo(0.066, 2);
      expect(Math.abs(hip.y - knee.y)).toBeLessThan(0.025);
      expect(knee.z - mark.z).toBeGreaterThan(0.185);
      expect(knee.y - foot.y).toBeGreaterThan(0.24);
    }
  } finally {
    child.dispose();
  }
});

it.each(['hoodie', 'dream'] as const)('settles the %s hair within half a second of bowing', (outfit) => {
  const child = createChild(outfit, false);
  try {
    const action = createInteractions(child);
    action.begin('crouch', new T.Vector3(0, 0.21, 0.245));
    action.sample(0);
    child.motion.reset();
    for (let i = 0; i < 30; i++) {
      action.sample(1.35 + i / 60);
      child.motion.step(1 / 60);
    }
    if (outfit === 'hoodie') child.motion.reset(); // scrub directly onto the bowed pose
    const start = child.bones.mane.getWorldPosition(new T.Vector3());
    const end = child.bones.tip.getWorldPosition(new T.Vector3());
    expect(start.y - end.y).toBeGreaterThan(0.24);
    expect(Math.abs(start.z - end.z)).toBeLessThan(0.115);
  } finally {
    child.dispose();
  }
});
