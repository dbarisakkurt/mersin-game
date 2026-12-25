/** Smooth shapes for statues. */
import * as THREE from 'three';

export type Ring = readonly [x: number, y: number, z: number, halfWidth: number, halfDepth: number];

/** Skin over oval rings, each square to the line through its neighbours; closed at both ends. */
export function loft(rings: readonly Ring[], around = 18): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const centre = ([x, y, z]: Ring): THREE.Vector3 => new THREE.Vector3(x, y, z);
  rings.forEach((ring, i) => {
    const before = centre(rings[Math.max(0, i - 1)]);
    const along = centre(rings[Math.min(rings.length - 1, i + 1)]).sub(before).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * ring[3], 0, Math.sin(a) * ring[4]).applyQuaternion(turn).add(centre(ring));
      positions.push(p.x, p.y, p.z);
      uvs.push(k / around, i / (rings.length - 1));
      if (i > 0 && k > 0) {
        const at = i * (around + 1) + k;
        index.push(at - around - 2, at - 1, at - around - 1, at - around - 1, at - 1, at);
      }
    }
  });
  for (const [ring, flip] of [[0, false], [rings.length - 1, true]] as const) {
    const tip = positions.length / 3;
    positions.push(rings[ring][0], rings[ring][1], rings[ring][2]);
    uvs.push(0.5, 0.5);
    for (let k = 0; k < around; k++) {
      const at = ring * (around + 1) + k;
      index.push(tip, ...(flip ? [at + 1, at] : [at, at + 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz).translate(x, y, z);
export const block = (w: number, h: number, d: number, x: number, y: number, z: number, turnX = 0, turnZ = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).rotateX(turnX).rotateZ(turnZ).translate(x, y, z);
