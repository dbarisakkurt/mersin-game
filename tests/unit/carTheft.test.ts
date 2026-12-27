/** Taking cars from the traffic and from the kerb, and what happens to those left behind. */
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CarEntity } from '../../src/entities/car';
import type { StreetCars } from '../../src/entities/streetCars';
import type { TrafficSystem } from '../../src/entities/traffic';
import type { VehicleData } from '../../src/entities/vehicleSpecs';
import { ColliderGrid } from '../../src/systems/collision';
import type { BoxCollider } from '../../src/types';
import { onRoad } from '../../src/world/roadNetwork';
import { seedRandom, stubCanvas } from './support';

const DT = 1 / 60;
const bounds = { minX: -5000, maxX: 5000, minZ: -5000, maxZ: 5000 };
const flat = (): number => 0;
let modules: {
  Car: typeof CarEntity; Street: typeof StreetCars; Traffic: typeof TrafficSystem;
  buildParkedCars: typeof import('../../src/world/parkedCars').buildParkedCars;
  buildDrivenVehicle: typeof import('../../src/entities/drivenVehicle').buildDrivenVehicle;
  props: typeof import('../../src/world/props');
};

beforeAll(async () => {
  stubCanvas();
  const [car, street, traffic, parked, driven, props] = await Promise.all([
    import('../../src/entities/car'), import('../../src/entities/streetCars'), import('../../src/entities/traffic'),
    import('../../src/world/parkedCars'), import('../../src/entities/drivenVehicle'), import('../../src/world/props'),
  ]);
  modules = {
    Car: car.CarEntity, Street: street.StreetCars, Traffic: traffic.TrafficSystem, buildParkedCars: parked.buildParkedCars, buildDrivenVehicle: driven.buildDrivenVehicle, props,
  };
});
afterAll(() => vi.unstubAllGlobals());

let scene: THREE.Scene;
let car: CarEntity;
let traffic: TrafficSystem;
let street: StreetCars;
let colliders: BoxCollider[];
let grid: ColliderGrid;

beforeEach(() => {
  seedRandom(15485863);
  scene = new THREE.Scene();
  colliders = [];
  modules.buildParkedCars(scene, colliders);
  grid = new ColliderGrid(colliders);
  car = new modules.Car(scene);
  traffic = new modules.Traffic(scene, { x: 0, z: 150 });
  street = new modules.Street(scene, car, traffic, (x, z) => grid.near(x, z), bounds);
});

const middle = (box: BoxCollider): { x: number; y: number; z: number } => ({ x: (box.minX + box.maxX) / 2, y: 0, z: (box.minZ + box.maxZ) / 2 });
/** Whether an instance of a parked car is still drawn at this point. */
const isDrawn = ({ x, z }: { x: number; z: number }): boolean => scene.children.some((mesh) => {
  if (!(mesh instanceof THREE.InstancedMesh)) return false;
  const matrix = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => i).some((i) => {
    mesh.getMatrixAt(i, matrix);
    const { elements } = matrix;
    return Math.hypot(elements[12] - x, elements[14] - z) < 0.5 && matrix.determinant() > 0.5;
  });
});
const drive = (seconds: number, throttle: number): void => {
  for (let t = 0; t < seconds; t += DT) {
    car.update({ dt: DT, throttle, steer: 0, handbrake: false, driven: true, colliders: street.getColliders(grid.near(car.position.x, car.position.z)), bounds });
    street.update(DT, flat);
  }
};

describe('stealing a parked car', () => {
  it('is possible with every single one', () => {
    expect(colliders.length).toBeGreaterThan(100);
    for (const box of colliders) {
      expect(box.parked).toBeDefined();
      expect(street.choose(middle(box))?.action).toBe('steal');
    }
  });

  it('moves the player into it, takes it off the kerb and leaves the old car behind', () => {
    const box = colliders[20];
    const at = middle(box);
    const before = car.position.clone();
    expect(isDrawn(at)).toBe(true);
    expect(street.choose(at)?.take()).toEqual({ driver: null, alarm: true });
    expect(car.position.x).toBeCloseTo(at.x);
    expect(car.position.z).toBeCloseTo(at.z);
    expect(car.model.data).toEqual(expect.objectContaining({ body: expect.any(String), paint: expect.stringMatching(/^#/) }));
    expect(isDrawn(at)).toBe(false);
    expect(street.standing).toEqual([{ x: before.x, y: 0, z: before.z, own: true, plate: '33 MRS 33' }]);
    // The empty space at the kerb is really empty
    car.position.set(0, 0, 900);
    expect(street.choose(at)).toBeNull();
  });

  it('lets the player go back to the first car, and brings everything back at the start of a new game', () => {
    const at = middle(colliders[20]);
    const home = { x: car.position.x, y: 0, z: car.position.z };
    street.choose(at)?.take();
    const back = street.choose(home);
    expect(back?.action).toBe('enter');
    expect(back?.take().alarm).toBe(false);
    expect(car.model.data.plate).toBe('33 MRS 33');
    street.reset();
    car.reset();
    expect(street.standing).toEqual([]);
    expect(isDrawn(at)).toBe(true);
    expect(street.choose(at)?.action).toBe('steal');
  });

  it('is offered only next to a car, on the same level', () => {
    const box = colliders[20];
    const { x, z } = middle(box);
    const angle = box.rotY ?? 0;
    const beside = (away: number): { x: number; y: number; z: number } => ({ x: x + Math.cos(angle) * away, y: 0, z: z - Math.sin(angle) * away });
    expect(street.choose(beside(1.9))?.action).toBe('steal');
    expect(street.choose({ x: 0, y: 0, z: 3000 })).toBeNull();
    expect(street.choose({ x: car.position.x, y: 6, z: car.position.z })).toBeNull();
  });
});

describe('stealing from the traffic', () => {
  const stopped = (vehicle?: string): number => {
    const far = { x: 0, z: 150 };
    for (let i = 0; i < 30; i++) traffic.update(DT, i * DT, far, far);
    return traffic.getColliders().findIndex(({ maxZ, minZ }) => (vehicle === 'bus') === maxZ - minZ > 11);
  };

  it.each(['car', 'bus'])('takes the %s, and its driver runs away', (kind) => {
    const index = stopped(kind);
    const { x, y, z, yaw } = traffic.positions[index];
    // Someone stands in front, so the driver has stopped
    const slow = traffic.positions.map((position, i) => (i === index ? { ...position, speed: 1 } : position));
    vi.spyOn(traffic, 'positions', 'get').mockReturnValue(slow);
    const choice = street.choose({ x, y, z });
    vi.restoreAllMocks();
    expect(choice?.action).toBe('steal');
    const { driver, alarm } = choice!.take();
    expect(alarm).toBe(false);
    expect(Math.hypot(driver!.x - x, driver!.z - z)).toBeLessThan(3);
    expect([car.position.x, car.position.z, car.yaw]).toEqual([x, z, yaw]);
    expect(car.halfLength > 5).toBe(kind === 'bus');
    // The other driver's place in the traffic is somewhere else now
    expect(Math.hypot(traffic.positions[index].x - x, traffic.positions[index].z - z)).toBeGreaterThan(20);
    const [before] = street.people(0);
    for (let i = 0; i < 120; i++) street.update(DT, flat);
    const [after] = street.people(2);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(5);
    for (let i = 0; i < 700; i++) street.update(DT, flat);
    expect(street.people(14)).toEqual([]);
  });

  it('is not possible while the car drives past quickly', () => {
    const index = traffic.positions.findIndex(({ speed }) => speed > 6);
    const { x, y, z } = traffic.positions[index];
    expect(street.choose({ x, y, z })).toBeNull();
  });
});

describe('every kind of vehicle', () => {
  const kinds: VehicleData[] = [
    ...(['hatchback', 'sedan', 'suv', 'van', 'taxi', 'classic', 'crossover'] as const).map((body) => ({ plate: '33 A 1', body, paint: '#ffffff' })),
    ...(['bus', 'minivan', 'ambulance', 'garbageTruck', 'policeCar', 'fireTruck'] as const).map((vehicle) => ({ plate: '33 A 1', vehicle })),
  ];

  it.each(kinds)('can be driven, and fits between its bumpers: $body $vehicle', (data) => {
    const vehicle = modules.buildDrivenVehicle(data);
    const size = new THREE.Box3().setFromObject(vehicle.bodyPivot).getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(size.x);
    expect(Math.abs(size.z / 2 - vehicle.halfLength)).toBeLessThan(0.75);
    car.swap(vehicle, 0, 0, 900, 0);
    drive(3, 1);
    expect(car.speed).toBeGreaterThan(8);
    expect(car.position.z).toBeGreaterThan(910);
    expect(car.exits()).toHaveLength(6);
  });

  it('knows what stands parked by hand: police, fire brigade, buses and taxis', () => {
    const { props } = modules;
    const boxes: BoxCollider[] = [];
    const lot = new THREE.Scene();
    props.buildPoliceCar(lot, 0, 0, 0, boxes);
    props.buildFireCar(lot, 20, 0, 0, boxes);
    props.buildBus(lot, 40, 0, 0, boxes, '10', 'GAR', '33 B 1');
    props.buildTaxi(lot, 60, 0, 0, boxes, '33 T 1');
    expect(boxes.map(({ parked }) => parked?.data.vehicle ?? parked?.data.body)).toEqual(['policeCar', 'fireTruck', 'bus', 'taxi']);
    // Their bonnets point along +X
    for (const { parked } of boxes) expect(parked?.turn).toBeCloseTo(Math.PI / 2);
  });
});

describe('driving into parked cars', () => {
  const approach = (speed: number): { box: BoxCollider; at: { x: number; y: number; z: number } } => {
    const box = colliders[20];
    const at = middle(box);
    const yaw = (box.rotY ?? 0) + 0.2;
    car.position.set(at.x - Math.sin(yaw) * 7, 0, at.z - Math.cos(yaw) * 7);
    car.yaw = yaw;
    car.speed = speed;
    return { box, at };
  };

  it('shoves them away and dents both', () => {
    const { at } = approach(17);
    drive(1.5, 0);
    expect(street.standing).toHaveLength(1);
    const [{ x, z, own }] = street.standing;
    expect(own).toBe(false);
    expect(Math.hypot(x - at.x, z - at.z)).toBeGreaterThan(0.6);
    expect(Math.hypot(x - at.x, z - at.z)).toBeLessThan(15);
    expect(isDrawn(at)).toBe(false);
    expect(car.damage).toBeGreaterThan(0.1);
    expect(street.choose({ x, y: 0, z })?.action).toBe('steal');
  });

  it('leaves them standing after a gentle touch', () => {
    const { at } = approach(1.2);
    drive(4, 0.02);
    expect(street.standing).toEqual([]);
    expect(isDrawn(at)).toBe(true);
  });
});

describe('cars left on the road', () => {
  it('make the traffic stop or go round them, but not for ever', () => {
    const far = { x: 0, z: 150 };
    for (let i = 0; i < 60; i++) traffic.update(DT, i * DT, far, far);
    const index = traffic.positions.findIndex(({ x, z, yaw, speed, turning, hazard }) => speed > 6 && !turning && !hazard && onRoad(x + Math.sin(yaw) * 32, z + Math.cos(yaw) * 32));
    const start = traffic.positions[index];
    const obstacle = { x: start.x + Math.sin(start.yaw) * 32, y: 0, z: start.z + Math.cos(start.yaw) * 32 };
    expect(onRoad(obstacle.x, obstacle.z)).toBe(true);
    let closest = Infinity;
    let furthest = 0;
    for (let i = 0; i < 60 * 45; i++) {
      traffic.update(DT, 1 + i * DT, far, far, { obstacles: [obstacle] });
      const { x, z } = traffic.positions[index];
      if (Math.hypot(x - start.x, z - start.z) > 300) break;
      closest = Math.min(closest, Math.hypot(x - obstacle.x, z - obstacle.z));
      furthest = Math.max(furthest, Math.hypot(x - start.x, z - start.z));
    }
    expect(closest).toBeGreaterThan(1.9);
    expect(furthest).toBeGreaterThan(45);
  });
});
