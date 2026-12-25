import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { touchesCollider } from '../../src/systems/collision';
import { addInstancedModelPlacements, placementCollider, replaceTransmissiveGlass } from '../../src/world/instancing';

describe('static model instancing', () => {
  it('batches placements per spatial cell and keeps each model grounded', () => {
    const scene = new THREE.Scene();
    const prototype = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    mesh.position.y = 1;
    prototype.add(mesh);

    expect(
      addInstancedModelPlacements(scene, prototype, [
        { x: 2, y: 0.05, z: 3, scale: 2, rotY: 0 },
        { x: 12, y: 0.1, z: 8, scale: 1.5, rotY: Math.PI / 2 },
        { x: 225, y: 0, z: 3, scale: 1, rotY: 0 },
      ])
    ).toBe(true);

    const batches = scene.children.filter(
      (object): object is THREE.InstancedMesh => object instanceof THREE.InstancedMesh
    );
    expect(batches).toHaveLength(2);
    expect(batches.map((batch) => batch.count).sort()).toEqual([1, 2]);

    const expectedGroundHeights = new Map([
      [2, 0.05],
      [12, 0.1],
      [225, 0],
    ]);
    const grounded = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const localBottom = new THREE.Vector3(0, -1, 0);
    for (const batch of batches) {
      for (let index = 0; index < batch.count; index++) {
        batch.getMatrixAt(index, matrix);
        grounded.copy(localBottom).applyMatrix4(matrix);
        expect(grounded.y).toBeCloseTo(expectedGroundHeights.get(matrix.elements[12]) ?? -1);
      }
    }
    expect(batches.every((batch) => batch.castShadow && batch.receiveShadow)).toBe(true);
  });

  it('declines unsupported animated or empty model prototypes without adding partial batches', () => {
    const scene = new THREE.Scene();
    const unsupported = new THREE.Group();
    const geometry = new THREE.BoxGeometry();
    geometry.morphAttributes.position = [geometry.attributes.position.clone()];
    unsupported.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));

    expect(
      addInstancedModelPlacements(scene, unsupported, [
        { x: 0, y: 0, z: 0, scale: 1, rotY: 0 },
      ])
    ).toBe(false);
    expect(scene.children).toHaveLength(0);
    expect(addInstancedModelPlacements(scene, new THREE.Group(), [
      { x: 0, y: 0, z: 0, scale: 1, rotY: 0 },
    ])).toBe(false);
  });
});

describe('model glass', () => {
  it('replaces transmission, which would render the whole scene twice', () => {
    const glass = new THREE.MeshPhysicalMaterial({ transmission: 0.7 });
    const paint = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), [paint, glass]));
    replaceTransmissiveGlass(root);
    expect(glass.transmission).toBe(0);
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBeCloseTo(0.3);
    expect(paint.transparent).toBe(false);
  });
});

describe('model colliders', () => {
  it('cover the scaled and turned model where it stands', () => {
    const bounds = new THREE.Box3(new THREE.Vector3(-1, 0, -2), new THREE.Vector3(1, 1, 4));
    const box = placementCollider(bounds, { x: 10, y: 0, z: 20, scale: 2, rotY: Math.PI / 4 }, 'sedan.glb');
    expect(box.label).toBe('sedan.glb');
    // Nose, tail and sides, 45 degrees turned
    const along = (forward: number, side: number): [number, number] => [
      10 + (forward + side) * Math.SQRT1_2, 20 + (forward - side) * Math.SQRT1_2,
    ];
    for (const [forward, side] of [[7.9, 0], [-3.9, 0], [0, 1.9], [0, -1.9]]) expect(touchesCollider(box, ...along(forward, side))).toBe(true);
    for (const [forward, side] of [[8.1, 0], [-4.1, 0], [0, 2.1], [0, -2.1]]) expect(touchesCollider(box, ...along(forward, side))).toBe(false);
  });
});
