/** Dents in the bodywork, pressed into the geometry where a crash hit it. */
import * as THREE from 'three';

/** A point on the vehicle that was hit, in its own axes, and the direction it is pushed in. */
export interface Dent {
  x: number;
  y: number;
  z: number;
  pushX: number;
  pushZ: number;
  /** Metres. */
  depth: number;
}

/** No part is pushed further than this from where it was, however often it is hit. */
export const MAX_DENT = 0.42;

/** How deep a blow of this speed (m/s) presses the bodywork in. */
export const dentDepth = (impact: number): number => Math.max(0, Math.min(0.34, (impact - 3) * 0.02));

/**
 * Moves the corners of a surface. `original` is what it looked like when new.
 * Equal corners move equally, so that no gaps open between the panels.
 */
export function dentPositions(positions: Float32Array, original: Float32Array, { x, y, z, pushX, pushZ, depth }: Dent): boolean {
  const reach = 0.75 + depth * 2.2;
  let touched = false;
  for (let i = 0; i < positions.length; i += 3) {
    const [dx, dy, dz] = [original[i] - x, original[i + 1] - y, original[i + 2] - z];
    const into = dx * pushX + dz * pushZ;
    const beside = dx * pushZ - dz * pushX;
    const near = 1 - (into * into + (beside * 0.62) ** 2 + (dy * 0.8) ** 2) / (reach * reach);
    if (near <= 0) continue;
    // Sheet metal folds, it does not bend evenly
    const fold = 0.72 + 0.28 * Math.sin(original[i] * 17 + original[i + 1] * 23 + original[i + 2] * 13);
    const push = depth * near * near * fold;
    positions[i] += pushX * push;
    positions[i + 1] -= push * 0.22 * Math.sign(dy + 0.2);
    positions[i + 2] += pushZ * push;
    const moved = Math.hypot(positions[i] - original[i], positions[i + 1] - original[i + 1], positions[i + 2] - original[i + 2]);
    if (moved > MAX_DENT) for (let k = 0; k < 3; k++) positions[i + k] = original[i + k] + ((positions[i + k] - original[i + k]) * MAX_DENT) / moved;
    touched = true;
  }
  return touched;
}

/** Bodywork as it was built; the geometry is shared by all vehicles of a model. */
const intact = new WeakMap<THREE.Mesh, THREE.BufferGeometry>();

const inBody = new THREE.Matrix4();
const back = new THREE.Matrix4();

/** From the axes of a part to those of the vehicle. */
function toBody(mesh: THREE.Object3D, body: THREE.Object3D): THREE.Matrix4 {
  inBody.identity();
  for (let part: THREE.Object3D | null = mesh; part && part !== body; part = part.parent) {
    part.updateMatrix();
    inBody.premultiply(part.matrix);
  }
  return inBody;
}

/** Creased panels catch the light differently; those still in shape keep their smooth look. */
function creaseNormals({ attributes: { position, normal } }: THREE.BufferGeometry, original: ArrayLike<number>): void {
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i + 2 < position.count; i += 3) {
    let moved = 0;
    for (let k = i * 3; k < i * 3 + 9; k++) moved = Math.max(moved, Math.abs(position.array[k] - original[k]));
    if (moved < 0.012) continue;
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    b.cross(c).normalize();
    if (b.lengthSq() > 0.5) for (let k = 0; k < 3; k++) normal.setXYZ(i + k, b.x, b.y, b.z);
  }
  normal.needsUpdate = true;
}

export function dentVehicle(body: THREE.Object3D, dent: Dent): void {
  if (dent.depth <= 0) return;
  body.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.geometry.attributes.normal) return;
    const matrix = toBody(mesh, body);
    const known = intact.get(mesh);
    const geometry: THREE.BufferGeometry = known ? mesh.geometry : mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    // Into the axes of the vehicle and back; the parts themselves may be turned
    const original = (known && !known.index ? known : (known?.toNonIndexed() ?? (mesh.geometry.index ? geometry.clone() : mesh.geometry))).attributes.position.clone().applyMatrix4(matrix);
    const now = geometry.attributes.position.clone().applyMatrix4(matrix);
    if (!dentPositions(now.array as Float32Array, original.array as Float32Array, dent)) return;
    back.copy(matrix).invert();
    geometry.setAttribute('position', now.applyMatrix4(back));
    creaseNormals(geometry, original.applyMatrix4(back).array);
    geometry.computeBoundingSphere();
    if (!known) {
      intact.set(mesh, mesh.geometry);
      mesh.geometry = geometry;
    }
  });
}

/** Like new again. */
export function repairVehicle(body: THREE.Object3D): void {
  body.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const known = intact.get(mesh);
    if (!known) return;
    mesh.geometry.dispose();
    mesh.geometry = known;
    intact.delete(mesh);
  });
}
