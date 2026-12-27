/** The player on foot. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerController } from '../../src/entities/player';
import type { BoxCollider } from '../../src/types';
import { stubCanvas } from './support';

type Step = Parameters<PlayerController['update']>[0];

const DT = 1 / 60;
const FAR_CAR: BoxCollider = { minX: 500, maxX: 502, minZ: 500, maxZ: 504 };
const STILL: Step = {
  dt: DT, forwardInput: 0, rightInput: 0, sprint: false, jumpPressed: false, cameraYaw: 0, colliders: [],
  bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, carCollider: FAR_CAR, groundHeightAt: () => 0,
};
let Player: typeof PlayerController;
let player: PlayerController;

beforeAll(async () => {
  stubCanvas();
  ({ PlayerController: Player } = await import('../../src/entities/player'));
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  player = new Player();
  player.placeAt(0, 0, 0, Math.PI);
});

function run(seconds: number, step: Partial<Step> = {}): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) player.update({ ...STILL, ...step });
}
/** Metres per second, once up to speed. */
function pace(step: Partial<Step>): number {
  run(1, step);
  const { x, z } = player.position;
  run(1, step);
  return Math.hypot(player.position.x - x, player.position.z - z);
}

describe('walking', () => {
  it('has a walk and a faster run, and is no quicker diagonally', () => {
    expect(pace({ forwardInput: 1 })).toBeCloseTo(4.4, 1);
    expect(pace({ forwardInput: 1, rightInput: 1 })).toBeCloseTo(4.4, 1);
    expect(pace({ forwardInput: 1, sprint: true })).toBeCloseTo(8.2, 1);
  });

  // Seen from above, north is -Z and east is +X
  it.each([
    ['north', 0, 1, 0, 0, -1], ['east', 0, 0, 1, 1, 0], ['south', 0, -1, 0, 0, 1],
    ['west, with the camera turned to it', Math.PI / 2, 1, 0, -1, 0],
  ])('goes and looks where the camera and the keys point: %s', (_name, cameraYaw, forwardInput, rightInput, x, z) => {
    run(2, { cameraYaw, forwardInput, rightInput });
    const { position, yaw } = player;
    const length = Math.hypot(position.x, position.z);
    expect(position.x / length).toBeCloseTo(x, 2);
    expect(position.z / length).toBeCloseTo(z, 2);
    expect(Math.sin(yaw)).toBeCloseTo(x, 2);
    expect(Math.cos(yaw)).toBeCloseTo(z, 2);
  });

  it('turns round the short way', () => {
    player.placeAt(0, 0, 0, Math.PI - 0.2);
    // Towards an angle just beyond the half turn, where the numbers jump to -π
    const cameraYaw = 0.2;
    let turned = 0;
    for (let i = 0; i < 60; i++) {
      const before = player.yaw;
      run(DT, { forwardInput: 1, cameraYaw });
      turned += Math.abs(player.yaw - before);
    }
    expect(turned).toBeCloseTo(0.4, 2);
  });

  it('knows when it is moving', () => {
    run(0.2, { forwardInput: 1, sprint: true });
    expect(player).toMatchObject({ isMoving: true, isSprinting: true });
    run(0.2, { sprint: true });
    expect(player).toMatchObject({ isMoving: false, isSprinting: false });
  });
});

describe('the body', () => {
  /** Feet that come down in a second. */
  const steps = (step: Partial<Step>): number => {
    run(1, step);
    const before = player.steps;
    run(2, step);
    return (player.steps - before) / 2;
  };

  it('takes more steps when running, and none on the spot in front of a wall', () => {
    const walking = steps({ forwardInput: 1 });
    expect(walking).toBeGreaterThan(2);
    expect(walking).toBeLessThan(4);
    expect(steps({ forwardInput: 1, sprint: true })).toBeGreaterThan(walking);
    player.placeAt(0, 0, 0, Math.PI);
    expect(steps({ forwardInput: 1, colliders: [{ minX: -20, maxX: 20, minZ: -3, maxZ: -2 }] })).toBe(0);
  });

  it('leans to the left in a bend to the left, and gives way after a jump', () => {
    const body = player.group.children[1];
    for (let i = 0; i < 40; i++) run(DT, { forwardInput: 1, sprint: true, cameraYaw: i * 0.04 });
    expect(body.rotation.z).toBeLessThan(-0.05);
    run(1);
    run(DT, { jumpPressed: true });
    let lowest = 0;
    for (let i = 0; i < 70; i++) {
      run(DT);
      lowest = Math.min(lowest, body.position.y);
    }
    expect(lowest).toBeLessThan(-0.06);
    run(1);
    expect(Math.abs(body.position.y)).toBeLessThan(0.02);
  });
});

describe('jumping', () => {
  it('rises about a metre, cannot jump again in the air, and lands', () => {
    run(DT, { jumpPressed: true });
    let highest = 0;
    for (let i = 0; i < 40; i++) {
      run(DT, { jumpPressed: i === 15, forwardInput: 1 });
      highest = Math.max(highest, player.position.y);
      if (i === 15) expect(player.isMoving).toBe(false);
    }
    expect(highest).toBeGreaterThan(0.9);
    expect(highest).toBeLessThan(1.2);
    run(0.3);
    expect(player.position.y).toBe(0);
    run(DT, { jumpPressed: true });
    expect(player.position.y).toBeGreaterThan(0);
  });

  it('lands on what is below, such as a kerb or a roof', () => {
    run(DT, { jumpPressed: true });
    run(1, { groundHeightAt: () => 0.5 });
    expect(player.position.y).toBeCloseTo(0.5);
  });
});

describe('obstacles', () => {
  const wall: BoxCollider = { minX: -20, maxX: 20, minZ: -6, maxZ: -5 };

  it('stops at a wall and slides along it', () => {
    run(4, { forwardInput: 1, sprint: true, colliders: [wall] });
    expect(player.position.z).toBeCloseTo(-5 + player.radius, 2);
    run(1, { forwardInput: 1, rightInput: 1, colliders: [wall] });
    expect(player.position.z).toBeCloseTo(-5 + player.radius, 2);
    expect(player.position.x).toBeGreaterThan(2);
  });

  it('stays inside the world', () => {
    run(4, { forwardInput: 1, sprint: true, bounds: { ...STILL.bounds, minZ: -10 } });
    expect(player.position.z).toBeCloseTo(-10 + player.radius, 5);
  });

  it('is stopped by the car, but not by one on another level', () => {
    const carCollider = { ...wall, minY: -1, maxY: 2 };
    run(3, { forwardInput: 1, carCollider });
    expect(player.position.z).toBeGreaterThan(-5);
    player.placeAt(0, 6, 0, Math.PI);
    run(3, { forwardInput: 1, carCollider, groundHeightAt: () => 6 });
    expect(player.position.z).toBeLessThan(-10);
  });

  it('follows the ground uphill', () => {
    const groundHeightAt = (_x: number, z: number): number => -z * 0.2;
    run(3, { forwardInput: 1, groundHeightAt });
    expect(player.position.y).toBeGreaterThan(2);
    expect(player.position.y).toBeCloseTo(groundHeightAt(0, player.position.z), 0);
  });
});

it.each(['placeAt', 'reset'] as const)('stands still on the ground after %s in the middle of a jump', (how) => {
  run(0.5, { forwardInput: 1, sprint: true });
  run(0.1, { forwardInput: 1, sprint: true, jumpPressed: true });
  if (how === 'placeAt') player.placeAt(30, 0, 40, 1);
  else player.reset();
  const start = player.position.clone();
  expect(player.group.position).toEqual(start);
  expect(player.group.rotation.y).toBe(player.yaw);
  run(0.5);
  expect(player.position.distanceTo(start)).toBeLessThan(1e-6);
});
