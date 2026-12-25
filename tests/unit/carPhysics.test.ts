/** Crashes of the player's car, with walls and with other vehicles. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CarEntity } from '../../src/entities/car';
import { BOUNCE_SPEED, collide } from '../../src/systems/carPhysics';
import { dentDepth, dentPositions, dentVehicle, MAX_DENT, repairVehicle } from '../../src/entities/damage';
import type { BoxCollider } from '../../src/types';
import { stubCanvas } from './support';

const bounds = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };
const DT = 1 / 60;
let Car: typeof CarEntity;

beforeAll(async () => {
  stubCanvas();
  ({ CarEntity: Car } = await import('../../src/entities/car'));
});
afterAll(() => vi.unstubAllGlobals());

/** A car at the origin, driving towards +Z. */
function carAt(speed: number, yaw = 0): CarEntity {
  const car = new Car(new THREE.Scene());
  car.position.set(0, 0, 0);
  car.yaw = yaw;
  car.speed = speed;
  return car;
}

function drive(car: CarEntity, seconds: number, colliders: () => BoxCollider[], throttle = 0): { lowest: number; furthest: number; bumps: number[] } {
  const seen = { lowest: Infinity, furthest: -Infinity, bumps: [] as number[] };
  for (let t = 0; t < seconds; t += DT) {
    car.update({ dt: DT, throttle, steer: 0, handbrake: false, driven: true, colliders: colliders(), bounds, onImpact: ({ strength }) => seen.bumps.push(strength) });
    seen.lowest = Math.min(seen.lowest, car.speed);
    seen.furthest = Math.max(seen.furthest, car.position.z);
  }
  return seen;
}

const wall: BoxCollider = { minX: -30, maxX: 30, minZ: 8, maxZ: 10 };

describe('driving into something fixed', () => {
  it('throws a fast car back', () => {
    const car = carAt(25);
    const { lowest, furthest, bumps } = drive(car, 1.5, () => [wall], 1);
    expect(lowest).toBeLessThan(-4);
    expect(furthest).toBeLessThan(8 - car.halfLength + 0.1);
    expect(bumps[0]).toBe(1);
  });

  it('pushes back the harder the faster it was', () => {
    const lengthOfRebound = (speed: number): number => {
      const car = carAt(speed);
      const { furthest } = drive(car, 1.5, () => [wall]);
      return furthest - car.position.z;
    };
    expect(lengthOfRebound(30)).toBeGreaterThan(lengthOfRebound(15));
    expect(lengthOfRebound(15)).toBeGreaterThan(0.2);
  });

  it('only stops a slow car', () => {
    const { lowest } = drive(carAt(BOUNCE_SPEED), 3, () => [wall]);
    expect(lowest).toBeGreaterThan(-0.01);
  });

  it('comes to rest instead of trembling when the driver keeps pushing', () => {
    const car = carAt(20);
    drive(car, 5, () => [wall], 1);
    const { bumps } = drive(car, 1, () => [wall], 1);
    expect(bumps).toEqual([]);
    expect(Math.abs(car.speed)).toBeLessThan(0.5);
  });

  it('lets a car scrape along a wall with most of its speed, turned away from it', () => {
    const car = carAt(20, 0.2);
    const side: BoxCollider = { minX: 2, maxX: 4, minZ: -50, maxZ: 200 };
    drive(car, 0.6, () => [side]);
    expect(car.speed).toBeGreaterThan(12);
    expect(car.speed).toBeLessThan(19);
    expect(car.yaw).toBeLessThan(0.2);
  });

  it('stops in a corner between two walls', () => {
    const car = carAt(20, Math.PI / 4);
    drive(car, 4, () => [{ minX: -20, maxX: 9, minZ: 8, maxZ: 10 }, { minX: 8, maxX: 10, minZ: -20, maxZ: 9 }], 1);
    expect(Math.abs(car.speed)).toBeLessThan(1);
  });
});

describe('hitting another vehicle', () => {
  const crash = (mass: number, vz = 0): { mine: number; other: number } => {
    const motion = { vx: 0, vz: 20, spin: 0 };
    let other = vz;
    collide(motion, { normalX: 0, normalZ: -1, armX: 0, armZ: 1.25, body: { mass, vx: 0, vz, push: (_x, z) => { other += z; } } });
    return { mine: motion.vz, other };
  };

  it('keeps the momentum and shares it by weight', () => {
    for (const mass of [1, 6]) {
      const { mine, other } = crash(mass);
      expect(mine + mass * other).toBeCloseTo(20);
      expect(other).toBeGreaterThan(0);
    }
    expect(crash(1).mine).toBeGreaterThan(0);
    expect(crash(6).mine).toBeLessThan(0);
  });

  it('is softer from behind than head-on, and nothing happens when the other is faster', () => {
    expect(20 - crash(1, 12).mine).toBeLessThan(20 - crash(1, -12).mine);
    expect(crash(1, 25)).toEqual({ mine: 20, other: 25 });
  });

  it('knocks traffic away, which then drives on', async () => {
    const { TrafficSystem } = await import('../../src/entities/traffic');
    const focus = { x: 0, z: 150 };
    const far = { x: 0, z: 150 };
    const traffic = new TrafficSystem(new THREE.Scene(), focus);
    for (let i = 0; i < 120; i++) traffic.update(DT, i * DT, far, far);
    const index = traffic.positions.findIndex(({ speed, turning }) => speed > 5 && !turning);
    const before = traffic.positions[index];
    const side = { x: Math.cos(before.yaw), z: -Math.sin(before.yaw) };
    traffic.getColliders()[index].body?.push(side.x * 8, side.z * 8);
    let pushed = 0;
    for (let i = 0; i < 60; i++) {
      const last = traffic.positions[index];
      traffic.update(DT, 2 + i * DT, far, far);
      const now = traffic.positions[index];
      expect(Math.hypot(now.x - last.x, now.z - last.z)).toBeLessThan(0.6);
      pushed = Math.max(pushed, (now.x - before.x) * side.x + (now.z - before.z) * side.z);
    }
    expect(pushed).toBeGreaterThan(1.5);
    expect(pushed).toBeLessThan(6);
    let fastest = 0;
    for (let i = 0; i < 1800; i++) {
      traffic.update(DT, 3 + i * DT, far, far);
      fastest = Math.max(fastest, traffic.positions[index].speed);
    }
    expect(fastest).toBeGreaterThan(3);
  });
});

describe('what a crash leaves behind', () => {
  it('turns the car round when it is hit at a corner', () => {
    const car = carAt(22);
    // Only the left-hand side of the nose is caught
    drive(car, 1.2, () => [{ minX: 0.9, maxX: 4, minZ: 8, maxZ: 10 }]);
    expect(Math.abs(car.yaw)).toBeGreaterThan(0.3);
  });

  it('takes the wheel out of the hands of the driver for a moment', () => {
    const car = carAt(24);
    const { bumps } = drive(car, 0.5, () => [wall], 1);
    expect(bumps.length).toBeGreaterThan(0);
    // Full gas, and still it rolls back
    expect(car.speed).toBeLessThan(0);
    drive(car, 4, () => [], 1);
    expect(car.speed).toBeGreaterThan(8);
  });

  it('dents the bodywork where it was hit, and a new car is smooth again', () => {
    const car = carAt(24);
    const shell = (): Float32Array => {
      const points: number[] = [];
      car.model.bodyPivot.traverse((part) => {
        if (part instanceof THREE.Mesh) points.push(...part.geometry.attributes.position.array);
      });
      return Float32Array.from(points);
    };
    const front = (points: Float32Array): number => points.reduce((most, value, i) => (i % 3 === 2 ? Math.max(most, value) : most), -Infinity);
    const smooth = shell();
    drive(car, 1, () => [wall]);
    expect(front(shell())).toBeLessThan(front(smooth) - 0.08);
    expect(car.damage).toBeGreaterThan(0.5);
    car.reset();
    expect(shell()).toEqual(smooth);
    expect(car.damage).toBe(0);
  });

  it('sends sparks and splinters flying after a hard crash and none after a bump', () => {
    const [hard, soft] = [carAt(24), carAt(2)];
    drive(hard, 0.45, () => [wall]);
    drive(soft, 1.2, () => [{ ...wall, minZ: 3 }]);
    expect(hard.effects.counts.splinters).toBeGreaterThan(20);
    expect(soft.effects.counts).toEqual({ sparks: 0, splinters: 0, smoke: 0 });
  });

  it('lets the engine smoke once it has taken enough', () => {
    const car = carAt(0);
    car.damage = 2;
    drive(car, 1, () => []);
    expect(car.effects.counts.smoke).toBeGreaterThan(3);
  });

  it('leaves rubber on the road when sliding, not when driving normally', () => {
    const car = carAt(18);
    drive(car, 1, () => [], 0.5);
    expect(car.skidMarks.laid).toBe(0);
    for (let i = 0; i < 60; i++) car.update({ dt: DT, throttle: 0, steer: 1, handbrake: true, driven: true, colliders: [], bounds });
    expect(car.skidMarks.laid).toBeGreaterThan(20);
    expect(car.skid).toBeGreaterThan(0.4);
  });

  it('leans out of a bend, dives when braking and sinks back when pulling away', () => {
    const body = (car: CarEntity): THREE.Euler => car.model.bodyPivot.rotation;
    const step = (car: CarEntity, throttle: number, steer: number, frames: number): void => {
      for (let i = 0; i < frames; i++) car.update({ dt: DT, throttle, steer, handbrake: false, driven: true, colliders: [], bounds });
    };
    const [braking, starting, turning] = [carAt(25), carAt(0), carAt(16)];
    step(braking, -1, 0, 40);
    step(starting, 1, 0, 40);
    step(turning, 0.4, 1, 60);
    expect(body(braking).x).toBeGreaterThan(0.02);
    expect(body(starting).x).toBeLessThan(-0.015);
    // To the right, so the roof goes to the left-hand side, +X
    expect(body(turning).z).toBeLessThan(-0.02);
  });

  it('never drives through a thin wall, not even in a slow browser', () => {
    const car = carAt(45);
    for (let i = 0; i < 40; i++) car.update({ dt: 0.05, throttle: 1, steer: 0, handbrake: false, driven: true, colliders: [{ minX: -30, maxX: 30, minZ: 20, maxZ: 20.4 }], bounds });
    expect(car.position.z).toBeLessThan(20);
  });
});

describe('dents', () => {
  const dent = { x: 0, y: 0.6, z: 2, pushX: 0, pushZ: -1, depth: 0.3 };

  it('are deeper after a harder blow, and nothing happens after a soft one', () => {
    expect(dentDepth(2)).toBe(0);
    expect(dentDepth(8)).toBeLessThan(dentDepth(15));
  });

  it('push in what is near, leave alone what is far, and have a limit', () => {
    const original = Float32Array.from([0, 0.6, 2, 0, 0.6, -2]);
    const positions = original.slice();
    for (let i = 0; i < 20; i++) dentPositions(positions, original, dent);
    expect(positions[2]).toBeLessThan(1.8);
    expect(Math.hypot(positions[0], positions[1] - 0.6, positions[2] - 2)).toBeLessThanOrEqual(MAX_DENT + 1e-5);
    expect([...positions.slice(3)]).toEqual([...original.slice(3)]);
  });

  it('do not spread to other vehicles that share the geometry', () => {
    const shared = new THREE.BoxGeometry(2, 1.2, 4, 4, 4, 4);
    const [one, two] = [new THREE.Mesh(shared), new THREE.Mesh(shared)];
    dentVehicle(one, dent);
    expect(one.geometry).not.toBe(shared);
    expect(two.geometry).toBe(shared);
    repairVehicle(one);
    expect(one.geometry).toBe(shared);
  });
});
