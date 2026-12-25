import * as THREE from 'three';
import type { BoxCollider } from '../types';
import { toWorld } from './plots';

export interface ModelPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  /** Colour of this copy, for the prototype's mesh called `paint`. */
  tint?: THREE.ColorRepresentation;
}

/** Ground area of a placed model, as a collider turned with it. */
export function placementCollider(bounds: THREE.Box3, placement: ModelPlacement, label: string): BoxCollider {
  const { x: halfX, z: halfZ } = bounds.getSize(new THREE.Vector3()).multiplyScalar(placement.scale / 2);
  const middle = bounds.getCenter(new THREE.Vector3()).multiplyScalar(placement.scale);
  const { x, z } = toWorld(placement, middle.x, middle.z);
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ, rotY: placement.rotY, label };
}

interface ModelMesh {
  mesh: THREE.Mesh;
  relativeMatrix: THREE.Matrix4;
}

/**
 * Swap transmissive glass for plain alpha blending. three.js renders every
 * opaque object a second time while any transmissive material is in view, so
 * one small window would double the cost of the whole city.
 */
export function replaceTransmissiveGlass(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials: THREE.Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshPhysicalMaterial) || material.transmission <= 0) continue;
      material.opacity *= 1 - material.transmission;
      material.transparent = true;
      material.transmission = 0;
    }
  });
}

export function addInstancedModelPlacements(
  scene: THREE.Scene,
  prototype: THREE.Object3D,
  placements: readonly ModelPlacement[],
  cellSize = 220
): boolean {
  if (placements.length === 0) return true;
  if (cellSize <= 0) throw new RangeError('Instancing cell size must be positive.');

  prototype.updateMatrixWorld(true);
  const rootInverse = prototype.matrixWorld.clone().invert();
  const meshes: ModelMesh[] = [];
  let unsupportedRenderable = false;
  const localBounds = new THREE.Box3();

  prototype.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      if (
        object instanceof THREE.SkinnedMesh ||
        object instanceof THREE.InstancedMesh ||
        Object.keys(object.geometry.morphAttributes).length > 0
      ) {
        unsupportedRenderable = true;
        return;
      }

      object.geometry.computeBoundingBox();
      if (!object.geometry.boundingBox) return;
      const relativeMatrix = rootInverse.clone().multiply(object.matrixWorld);
      localBounds.union(object.geometry.boundingBox.clone().applyMatrix4(relativeMatrix));
      meshes.push({ mesh: object, relativeMatrix });
    } else if (
      object instanceof THREE.Line ||
      object instanceof THREE.Points ||
      object instanceof THREE.Sprite
    ) {
      unsupportedRenderable = true;
    }
  });

  if (unsupportedRenderable || meshes.length === 0 || localBounds.isEmpty()) return false;

  const cells = new Map<string, ModelPlacement[]>();
  for (const placement of placements) {
    const cellX = Math.floor(placement.x / cellSize);
    const cellZ = Math.floor(placement.z / cellSize);
    const key = `${cellX}:${cellZ}`;
    const cell = cells.get(key) ?? [];
    cell.push(placement);
    cells.set(key, cell);
  }

  for (const [cell, cellPlacements] of cells) {
    for (const [meshIndex, { mesh, relativeMatrix }] of meshes.entries()) {
      const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, cellPlacements.length);
      instances.name = `model-instances-${cell}-${meshIndex}`;
      instances.castShadow = !mesh.userData.noShadow;
      instances.receiveShadow = true;

      cellPlacements.forEach((placement, index) => {
        const position = new THREE.Vector3(
          placement.x,
          placement.y - localBounds.min.y * placement.scale,
          placement.z
        );
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, placement.rotY, 0));
        const scale = new THREE.Vector3().setScalar(placement.scale);
        const placementMatrix = new THREE.Matrix4().compose(position, rotation, scale);
        instances.setMatrixAt(index, placementMatrix.multiply(relativeMatrix));
        if (placement.tint !== undefined && mesh.name === 'paint') instances.setColorAt(index, new THREE.Color(placement.tint));
      });

      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      scene.add(instances);
    }
  }

  return true;
}
