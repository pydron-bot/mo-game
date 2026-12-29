import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { MotorbikeRiverEnv } from '../src/lacquer/river';
import { createScooterState } from '../src/rules/scooterRiver';

describe("Ella's three-wheeled scooter", () => {
  it('keeps both front wheels on the road while the deck leans', () => {
    const river = new MotorbikeRiverEnv(true); // the plain look needs no canvas
    const state = { ...createScooterState(true), headingX: 0.6, headingZ: 0.8, lean: 1 };
    river.sync(1 / 60, 3, -1, state, []);
    river.group.updateMatrixWorld(true);
    const wheels = river.frontWheels.getObjectByName('ella-scooter-front-wheels')!;
    const left = wheels.localToWorld(new THREE.Vector3(-0.225, 0, 0));
    const right = wheels.localToWorld(new THREE.Vector3(0.225, 0, 0));
    expect(left.y).toBeCloseTo(0, 5);
    expect(right.y).toBeCloseTo(0, 5);
    expect(left.distanceTo(right)).toBeCloseTo(0.45, 5);
    // The deck itself does lean.
    const deck = river.scooterGroup.getObjectByName('ella-kick-scooter')!;
    const across = deck.localToWorld(new THREE.Vector3(1, 0, 0)).sub(deck.localToWorld(new THREE.Vector3()));
    expect(Math.abs(across.y)).toBeGreaterThan(0.2);
  });
});
