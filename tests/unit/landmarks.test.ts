/** Landmark builders that take their own rotation. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { touchesCollider } from '../../src/systems/collision';
import type { BoxCollider, BuildingFootprint } from '../../src/types';

type Landmarks = typeof import('../../src/world/landmarks');
let world: Landmarks;

beforeAll(async () => {
  // The builders draw textures on a canvas; any call or property is fine here.
  const context: unknown = new Proxy(() => undefined, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
    apply: () => context,
    set: () => true,
  });
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => context }),
  });
  world = await import('../../src/world/landmarks');
});
afterAll(() => vi.unstubAllGlobals());

const X = 100;
const Z = -50;
const MAX_MESHES = 20;
const MAX_TRIANGLES = 45_000;

const landmarks = [
  ['buildUluCami', 'ulu-cami', 56, 46],
  ['buildEskiBelediye', 'eski-belediye', 68, 30],
  ['buildAtaturkEvi', 'ataturk-evi', 34, 34],
  ['buildSoliPompeiopolis', 'soli-pompeiopolis', 34, 112],
  ['buildYumuktepe', 'yumuktepe', 92, 90],
  ['buildUniversityGate', 'university-gate', 82, 74],
] as const;

describe.each(landmarks)('%s', (build, name, width, depth) => {
  const create = (rotY = 0) => {
    const scene = new THREE.Scene();
    const colliders: BoxCollider[] = [];
    const buildings: BuildingFootprint[] = [];
    const group = world[build]({ scene, x: X, z: Z, rotY, colliders, buildings });
    return { scene, colliders, buildings, group };
  };

  it('stays within its render budget', () => {
    const { scene, group } = create();
    expect(group.name).toBe(name);
    expect(scene.children).toContain(group);
    let meshes = 0;
    let triangles = 0;
    group.traverse((object) => {
      // Trees are drawn together with all the others
      if (!(object instanceof THREE.Mesh) || object.userData.instanced) return;
      meshes++;
      const geometry = object.geometry as THREE.BufferGeometry;
      triangles += (geometry.index ?? geometry.getAttribute('position')).count / 3;
    });
    expect(meshes).toBeLessThanOrEqual(MAX_MESHES);
    expect(triangles).toBeLessThanOrEqual(MAX_TRIANGLES);
  });

  it('is solid, on the map where it has a building, and inside its plot', () => {
    const { group, colliders, buildings } = create();
    expect(colliders.length).toBeGreaterThan(0);
    if (name !== 'soli-pompeiopolis') expect(buildings.length).toBeGreaterThan(0);
    const box = new THREE.Box3().setFromObject(group);
    for (const { minX, maxX, minZ, maxZ } of [
      { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z },
      ...colliders,
    ]) {
      expect(maxX).toBeGreaterThan(minX);
      expect(maxZ).toBeGreaterThan(minZ);
      expect(Math.max(X - minX, maxX - X)).toBeLessThanOrEqual(width / 2 + 1);
      expect(Math.max(Z - minZ, maxZ - Z)).toBeLessThanOrEqual(depth / 2 + 6);
    }
  });

  it('turns its colliders together with the model', () => {
    const straight = create().colliders;
    const turned = create(Math.PI / 2).colliders;
    turned.forEach((box, i) => {
      const from = straight[i];
      // A quarter turn maps local +X to world -Z and local +Z to world +X.
      expect(box.minX - X).toBeCloseTo(from.minZ - Z);
      expect(box.maxX - X).toBeCloseTo(from.maxZ - Z);
      expect(box.minZ - Z).toBeCloseTo(-(from.maxX - X));
      expect(box.maxZ - Z).toBeCloseTo(-(from.minX - X));
    });
  });
});

describe('buildUniversityGate', () => {
  it('leaves the street and the passages for walkers open, and stops cars at the piers', () => {
    const colliders: BoxCollider[] = [];
    world.buildUniversityGate({ scene: new THREE.Scene(), x: 0, z: 0, colliders, buildings: [] });
    const blocked = (x: number): boolean => colliders.some((box) => touchesCollider(box, x, 0, 0.3));
    for (const x of [-7.5, 0, 7.5, -19.4, 19.4]) expect(blocked(x), `x = ${x}`).toBe(false);
    for (const x of [-12, 12, -23, 23, -30, 30]) expect(blocked(x), `x = ${x}`).toBe(true);
  });
});

describe('buildForumMersin', () => {
  it('is solid wherever something stands in the way of a car', () => {
    const colliders: BoxCollider[] = [];
    world.buildForumMersin(new THREE.Scene(), 0, 0, { colliders, buildings: [] });
    const spots: ReadonlyArray<readonly [string, number, number]> = [
      ['arcade pier', -42.2, -9.1], ['sign post', -6.25, 28], ['sign post', 47.5, 10.25], ['canopy post', 8, 30.6], ['stone ball', -30, 28.9],
      ['palm planter', -44, 0], ['palm planter', 37, 0], ['cafe table', 14, -6], ['flower box', -24.4, -8.1], ['fountain', -22, 0], ['fountain seats', -28.3, 0],
    ];
    for (const [name, x, z] of spots) {
      expect(colliders.some((box) => touchesCollider(box, x, z)), `${name} at ${x}, ${z}`).toBe(true);
    }
  });
});
