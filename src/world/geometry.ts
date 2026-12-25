import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Merge many transformed copies of simple geometry into one mesh (draw-call saver). */
export function mergedMesh(
  geometries: THREE.BufferGeometry[],
  material: THREE.Material
): THREE.Mesh | null {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((g) => g.dispose());
  return merged ? new THREE.Mesh(merged, material) : null;
}

export function translated(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): THREE.BufferGeometry {
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rotX, rotY, rotZ))
    .setPosition(x, y, z);
  geo.applyMatrix4(m);
  return geo;
}
