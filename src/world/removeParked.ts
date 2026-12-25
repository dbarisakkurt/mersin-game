/** Takes a parked vehicle out of the city, whose parked vehicles are drawn together with a lot of other things. */
import * as THREE from 'three';
import type { BoxCollider } from '../types';
import { toLocal } from './plots';

/** Room around the collider for mirrors and bumpers. */
const MARGIN = 0.22;
/** Paint on the ground stays, and so does the crown of a tree above. */
const LOWEST = 0.06;
const HIGHEST = 4.4;

/** Hides everything that stands inside `box` and returns a function that brings it back. */
export function removeParked(scene: THREE.Object3D, box: BoxCollider): () => void {
  const at = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, rotY: box.rotY ?? 0 };
  const [halfX, halfZ] = [(box.maxX - box.minX) / 2 + MARGIN, (box.maxZ - box.minZ) / 2 + MARGIN];
  const reach = Math.hypot(halfX, halfZ);
  const isInside = (x: number, z: number): boolean => {
    if (Math.abs(x - at.x) > reach || Math.abs(z - at.z) > reach) return false;
    const local = toLocal(at, x, z);
    return Math.abs(local.x) < halfX && Math.abs(local.z) < halfZ;
  };
  const restore: Array<() => void> = [];
  const middle = new THREE.Vector3(at.x, 1, at.z);
  const matrix = new THREE.Matrix4();
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);

  for (const object of scene.children) {
    if (object instanceof THREE.InstancedMesh) {
      const { boundingSphere } = object;
      if (boundingSphere && boundingSphere.center.distanceTo(middle) > boundingSphere.radius + reach + 2) continue;
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        const [x, y, z] = matrix.elements.slice(12, 15);
        if (!isInside(x, z) || y > HIGHEST) continue;
        const before = matrix.clone();
        // Keeps its place, so that it is found again
        object.setMatrixAt(i, nothing.setPosition(x, y, z));
        object.instanceMatrix.needsUpdate = true;
        restore.push(() => {
          object.setMatrixAt(i, before);
          object.instanceMatrix.needsUpdate = true;
        });
      }
    } else if (object instanceof THREE.Mesh && object.name === 'merged-static') {
      const geometry: THREE.BufferGeometry = object.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (geometry.boundingSphere!.center.distanceTo(middle) > geometry.boundingSphere!.radius + reach + 2) continue;
      const position = geometry.attributes.position as THREE.BufferAttribute;
      const { array } = position;
      const changed: Array<[first: number, corners: Float32Array]> = [];
      for (let i = 0; i + 8 < array.length; i += 9) {
        if (!isInside(array[i], array[i + 2]) || !isInside(array[i + 3], array[i + 5]) || !isInside(array[i + 6], array[i + 8])) continue;
        const top = Math.max(array[i + 1], array[i + 4], array[i + 7]);
        if (top < LOWEST || top > HIGHEST) continue;
        changed.push([i, Float32Array.from(array.slice(i, i + 9))]);
        // A triangle without area is not drawn
        for (let k = 3; k < 9; k++) array[i + k] = array[i + (k % 3)];
      }
      if (changed.length === 0) continue;
      position.needsUpdate = true;
      restore.push(() => {
        for (const [first, corners] of changed) array.set(corners, first);
        position.needsUpdate = true;
      });
    }
  }
  return () => restore.forEach((undo) => undo());
}
