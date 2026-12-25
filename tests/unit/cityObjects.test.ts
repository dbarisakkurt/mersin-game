/** Reusable builders and the moving vehicles. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { population } from '../../src/data/city';
import type { BoxCollider } from '../../src/types';
import { CORNICHE_STRIPS, junctionAngle, signalColorForAxis, stopDistance, TRAFFIC_SIGNALS } from '../../src/world/layout';
import { plotsOverlap, type Plot } from '../../src/world/plots';
import { COAST, roadById } from '../../src/world/roadNetwork';

type Props = typeof import('../../src/world/props');
let world: Props;
let TrafficSystem: typeof import('../../src/entities/traffic').TrafficSystem;
let CyclistSystem: typeof import('../../src/entities/cyclists').CyclistSystem;

beforeAll(async () => {
  // The builders draw signs on a canvas; any call or property is fine here.
  const context: unknown = new Proxy(() => undefined, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
    apply: () => context,
    set: () => true,
  });
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => context }),
  });
  world = await import('../../src/world/props');
  ({ TrafficSystem } = await import('../../src/entities/traffic'));
  ({ CyclistSystem } = await import('../../src/entities/cyclists'));
});
afterAll(() => vi.unstubAllGlobals());

const meshCount = (group: THREE.Object3D): number => {
  let count = 0;
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) count++;
  });
  return count;
};

describe('reusable city objects', () => {
  const X = 100;
  const Z = -50;
  type Build = (scene: THREE.Scene, colliders: BoxCollider[]) => THREE.Group;
  const objects: Array<[name: string, maxMeshes: number, build: Build]> = [
    ['hospital', 30, (s, c) => world.buildHospital(s, X, Z, c)],
    ['soccer-field', 12, (s, c) => world.buildSoccerField(s, X, Z, c)],
    ['pazar-yeri', 8, (s, c) => world.buildStreetMarket(s, X, Z, 48, 30, c)],
    ['police-station', 14, (s, c) => world.buildPoliceStation(s, X, Z, 30, 24, c)],
    ['fire-station', 16, (s, c) => world.buildFireStation(s, X, Z, 36, 26, c)],
    ['bus-terminal', 20, (s, c) => world.buildBusTerminal(s, X, Z, 56, 34, c)],
    ['tea-garden', 2, (s, c) => world.buildTeaGarden(s, X, Z, c)],
    ['outdoor-gym', 2, (s, c) => world.buildOutdoorGym(s, X, Z, c)],
    ['bike-parking', 30, (s, c) => world.buildBikeRack(s, X, Z, 0, c)],
    ['distance-sign', 4, (s, c) => world.buildDistanceSign(s, X, Z, 0, [{ name: 'ADANA', km: 70 }], c)],
    ['parked-car', 40, (s, c) => world.buildParkedCar(s, X, Z, 0, c)],
    ['parked-taxi', 40, (s, c) => world.buildTaxi(s, X, Z, 0, c)],
  ];

  it.each(objects)('builds %s with at most %i meshes and solid colliders', (name, maxMeshes, build) => {
    const scene = new THREE.Scene();
    const colliders: BoxCollider[] = [];
    const group = build(scene, colliders);
    expect(group.name).toBe(name);
    expect(scene.children).toContain(group);
    expect(meshCount(group)).toBeGreaterThan(0);
    expect(meshCount(group)).toBeLessThanOrEqual(maxMeshes);
    expect(colliders.length).toBeGreaterThan(0);
    for (const box of colliders) {
      expect(box.maxX, box.label).toBeGreaterThan(box.minX);
      expect(box.maxZ, box.label).toBeGreaterThan(box.minZ);
      expect(Math.abs((box.minX + box.maxX) / 2 - X), box.label).toBeLessThan(40);
      expect(Math.abs((box.minZ + box.maxZ) / 2 - Z), box.label).toBeLessThan(30);
    }
  });

  it('leaves the soccer field gate open', () => {
    const colliders: BoxCollider[] = [];
    world.buildSoccerField(new THREE.Scene(), 0, 0, colliders);
    const blocked = colliders.filter((box) => box.minX < 1 && box.maxX > -1 && box.minZ < -12);
    expect(blocked).toEqual([]);
  });
});

describe('trees', () => {
  it('builds every species as two instanced meshes and batches equal ones', async () => {
    const { TREE_SPECIES, buildTree, instanceTrees } = await import('../../src/world/trees');
    const scene = new THREE.Scene();
    for (const species of TREE_SPECIES) {
      const colliders: BoxCollider[] = [];
      const tree = buildTree(species, 3, 0, 4, { colliders });
      expect(tree.name).toBe(`tree-${species}`);
      expect(meshCount(tree), species).toBe(2);
      expect(colliders, species).toHaveLength(species === 'oleander' ? 0 : 1);
      const { min, max } = new THREE.Box3().setFromObject(tree);
      expect(min.y, species).toBeLessThan(0.2);
      expect(max.y, species).toBeGreaterThan(1.5);
      scene.add(tree, buildTree(species, 3, 0, 4));
    }
    instanceTrees(scene);
    const batches = scene.children.filter((child) => child instanceof THREE.InstancedMesh);
    expect(batches).toHaveLength(scene.children.length);
    expect(batches).toHaveLength(TREE_SPECIES.length * 2);
    expect(batches.every((batch) => batch.count === 2)).toBe(true);
  });
});

describe('stadium', () => {
  it('never shows two colours on the same plane of its outer walls', () => {
    const scene = new THREE.Scene();
    world.buildStadium(scene, 0, 0);
    scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const flicker = new Set<string>();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let along = -40; along <= 40; along += 1.37) {
        for (let y = 0.83; y < 15; y += 0.71) {
          ray.set(new THREE.Vector3(dz * along - dx * 90, y, dx * along - dz * 90), new THREE.Vector3(dx, 0, dz));
          const [first, second] = ray.intersectObjects(scene.children, true);
          if (second && second.object !== first.object && second.distance - first.distance < 0.004) {
            flicker.add(`${first.point.toArray().map((n) => n.toFixed(1))}`);
          }
        }
      }
    }
    expect([...flicker]).toEqual([]);
  });
});

describe('vehicles', () => {
  it.each(['buildAmbulance', 'buildFireCar', 'buildGarbageTruck', 'buildBus', 'buildMinivan', 'buildPoliceCar'] as const)(
    '%s has its tail lights at the rear only',
    (build) => {
      const group = world[build](new THREE.Scene(), 0, 0);
      const box = new THREE.Box3();
      group.updateMatrixWorld(true);
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if ((object.material as THREE.Material).name === 'tail-light') box.expandByObject(object);
      });
      expect(box.isEmpty()).toBe(false);
      // The lamps of a car reach around the corner a little
      expect(box.max.x).toBeLessThan(-1.7);
    }
  );
});

describe('moving vehicles', () => {
  const DT = 1 / 30;
  const SECONDS = 180;
  /** Beside the junction of 20. Cadde and GMK Bulvarı. */
  const FOCUS = { x: -330, z: 60 };

  beforeEach(() => {
    let seed = 7;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps buses, dolmuş and cars on the right, near the player, and stops them at red', () => {
    const traffic = new TrafficSystem(new THREE.Scene(), FOCUS);
    const nobody = { x: FOCUS.x, z: FOCUS.z + 40 };
    const ranRed = new Set<string>();
    const wrongSide = new Set<string>();
    let stops = 0;
    let touching = 0;
    let checks = 0;
    let furthest = 0;
    let before = traffic.positions;
    for (let time = 0; time < SECONDS; time += DT) {
      traffic.update(DT, time, nobody, nobody);
      const cars = traffic.positions;
      const boxes = traffic.getColliders().map(({ minX, maxX, minZ, maxZ, rotY = 0 }): Plot => ({
        x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, width: maxX - minX, depth: maxZ - minZ, rotY,
      }));
      cars.forEach((car, i) => {
        const { plate, vehicle } = population.traffic[i];
        // The ambulance stays away for a while before it comes back
        if (vehicle !== 'ambulance') furthest = Math.max(furthest, Math.hypot(car.x - nobody.x, car.z - nobody.z));
        for (const box of boxes.slice(i + 1)) if (plotsOverlap(boxes[i], box)) touching++;
        checks++;
        if (car.speed < 0.3) stops++;
        const { path } = roadById(car.road);
        const now = path.project(car.x, car.z);
        const { dx, dz } = path.at(now.s);
        const along = Math.sin(car.yaw) * dx + Math.cos(car.yaw) * dz;
        // In a sharp bend neither side is clearly left or right of the middle
        const [behind, ahead] = [path.at(now.s - 5), path.at(now.s + 5)];
        const bend = behind.dx * ahead.dx + behind.dz * ahead.dz < 0.8;
        // While turning from one road to the next the car may cross the middle
        if (!bend && Math.abs(along) > 0.98 && now.offset * along < -1 && before[i].road === car.road) wrongSide.add(plate);
        if (before[i].road !== car.road || Math.hypot(before[i].x - car.x, before[i].z - car.z) > 3) return;
        const then = path.project(before[i].x, before[i].z).s;
        for (const signal of TRAFFIC_SIGNALS) {
          const axis = signal.a.id === car.road ? 'a' : signal.b.id === car.road ? 'b' : null;
          if (!axis) continue;
          const [road, other, s] = axis === 'a' ? [signal.a, signal.b, signal.sA] : [signal.b, signal.a, signal.sB];
          const dir = Math.sign(along);
          const line = s - dir * (stopDistance(road, other, junctionAngle(signal)) - 1.5);
          const front = dir * (boxes[i].depth / 2);
          const entered = (then + front - line) * dir < 0 && (now.s + front - line) * dir >= 0;
          if (entered && !car.siren && signalColorForAxis(time, axis, signal.offset) === 'red') ranRed.add(`${plate} at ${signal.id}`);
        }
      });
      before = cars;
    }
    expect(furthest).toBeLessThan(450);
    expect([...ranRed]).toEqual([]);
    expect([...wrongSide]).toEqual([]);
    expect(stops).toBeGreaterThan(0);
    // Cars leaving one road for another may brush past each other, but only briefly
    expect(touching / checks).toBeLessThan(0.01);
  });

  it('keeps cyclists on the bike path and stops them behind the player', () => {
    const scene = new THREE.Scene();
    const spot = COAST.beside(COAST.project(100, 150).s, -20);
    const cyclists = new CyclistSystem(scene, spot);
    const riders = scene.children.filter((child) => child.name === 'cyclist');
    expect(riders).toHaveLength(population.cyclists.length);
    const { offset, width } = CORNICHE_STRIPS.bikePath;
    let furthest = 0;
    for (let time = 0; time < SECONDS; time += DT) {
      cyclists.update(DT, null);
      for (const { position } of riders) {
        furthest = Math.max(furthest, Math.abs(COAST.project(position.x, position.z).offset + offset));
      }
    }
    expect(furthest).toBeLessThan(width / 2 + 0.2);
    const [{ position, rotation }] = riders;
    const heading = { x: Math.cos(rotation.y), z: -Math.sin(rotation.y) };
    const player = { x: position.x + heading.x * 12, z: position.z + heading.z * 12 };
    for (let time = 0; time < 10; time += DT) cyclists.update(DT, player);
    expect((player.x - position.x) * heading.x + (player.z - position.z) * heading.z).toBeGreaterThan(1);
  });
});
