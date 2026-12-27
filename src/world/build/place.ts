import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint, ParkArea } from '../../types';
import type { Position } from '../layout';
import { toWorld } from '../plots';

/** What the builders of the city add to, besides the scene. */
export interface CityContext {
  scene: THREE.Scene;
  colliders: BoxCollider[];
  buildings: BuildingFootprint[];
  parks: ParkArea[];
  fountains: THREE.Object3D[];
}

/**
 * Run a builder that only knows straight, south-facing plots around (0, 0),
 * then move and turn everything it made: meshes, colliders and map outlines.
 */
export function placeTurned(city: CityContext, at: Position, build: (local: CityContext) => void, y = 0): THREE.Group {
  const local: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: city.fountains };
  build(local);
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  group.rotation.y = at.rotY;
  // Three.js reports an error when nothing is added
  if (local.scene.children.length > 0) group.add(...local.scene.children);
  city.scene.add(group);

  const turned = <T extends { x: number; z: number; rotY?: number }>(area: T): T => ({
    ...area,
    ...toWorld(at, area.x, area.z),
    rotY: (area.rotY ?? 0) + at.rotY,
  });
  for (const box of local.colliders) {
    const halfX = (box.maxX - box.minX) / 2;
    const halfZ = (box.maxZ - box.minZ) / 2;
    const { x, z } = toWorld(at, box.minX + halfX, box.minZ + halfZ);
    city.colliders.push({
      ...box, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ, rotY: (box.rotY ?? 0) + at.rotY,
    });
  }
  city.buildings.push(...local.buildings.map(turned));
  city.parks.push(...local.parks.map(turned));
  return group;
}

/**
 * Stand-in for something repeated many times: built once, then every `stamp`
 * shares its geometry and `instanceTrees` draws them together.
 */
export function createStamp(build: (scene: THREE.Scene, colliders: BoxCollider[]) => void): (city: CityContext, at: Position, y?: number) => void {
  let made: { group: THREE.Group; colliders: BoxCollider[] } | null = null;
  return (city, at, y = 0) => {
    if (!made) {
      const scene = new THREE.Scene();
      const colliders: BoxCollider[] = [];
      build(scene, colliders);
      const group = new THREE.Group();
      group.add(...scene.children);
      group.traverse((object) => {
        object.userData.instanced = object instanceof THREE.Mesh;
      });
      made = { group, colliders };
    }
    const { group, colliders } = made;
    placeTurned(city, at, (local) => {
      local.scene.add(group.clone());
      local.colliders.push(...colliders);
    }, y);
  };
}
