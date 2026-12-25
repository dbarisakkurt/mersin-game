import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { partBox, partCylinder, addRotatedCollider, collapseVertexColored } from './common';

export type RoadBarrierStyle = 'plastic' | 'steel';

export function buildRoadBarrier(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  style: RoadBarrierStyle = 'plastic'
): THREE.Group {
  const group = new THREE.Group();
  group.name = `road-barrier-${style}`;
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const redMat = new THREE.MeshStandardMaterial({ color: 0xd43b2f, roughness: 0.62 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f1e7, roughness: 0.68 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3338, roughness: 0.55, metalness: 0.4 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d989e, roughness: 0.36, metalness: 0.72 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c43d, roughness: 0.55 });

  if (style === 'plastic') {
    partBox(group, 2.15, 0.86, 0.46, redMat, 0, 0.48, 0);
    partBox(group, 2.16, 0.2, 0.48, whiteMat, 0, 0.62, 0, false);
    partBox(group, 2.17, 0.13, 0.49, whiteMat, -0.55, 0.62, 0, false).rotation.z = 0.34;
    partBox(group, 2.17, 0.13, 0.49, whiteMat, 0.55, 0.62, 0, false).rotation.z = -0.34;
    partBox(group, 2.2, 0.13, 0.54, redMat, 0, 0.94, 0);
    for (const side of [-1, 1]) {
      partBox(group, 0.36, 0.15, 0.82, darkMat, side * 0.72, 0.09, 0);
      partBox(group, 0.24, 0.18, 0.06, yellowMat, side * 0.72, 0.55, 0.26, false);
    }
    for (const sx of [-0.83, 0.83]) {
      partCylinder(group, 0.055, 0.06, 0.15, darkMat, sx, 1.06, 0, 8);
    }
    addRotatedCollider(colliders, x, z, 2.2, 0.6, rotY, 'road barrier');
  } else {
    const width = 2.35;
    const topBar = partCylinder(group, 0.045, 0.045, width, steelMat, 0, 1.12, 0, 8);
    topBar.rotation.z = Math.PI / 2;
    const lowBar = partBox(group, width, 0.055, 0.055, steelMat, 0, 0.26, 0, false);
    lowBar.castShadow = true;
    for (let i = 0; i < 11; i++) {
      const bx = -1.03 + i * 0.206;
      partCylinder(group, 0.022, 0.022, 0.86, steelMat, bx, 0.68, 0, 6);
    }
    for (const side of [-1, 1]) {
      const leg = partBox(group, 0.07, 0.05, 0.9, steelMat, side * (width / 2 - 0.1), 0.06, 0);
      leg.castShadow = true;
      const brace = partCylinder(group, 0.03, 0.03, 1.24, steelMat, side * (width / 2 - 0.1), 0.58, 0, 6);
      brace.castShadow = true;
    }
    partBox(group, width * 0.72, 0.14, 0.022, yellowMat, 0, 0.92, 0.06, false);
    partBox(group, width * 0.72, 0.07, 0.022, darkMat, 0, 0.4, 0.06, false);
    partBox(group, 0.72, 0.34, 0.03, whiteMat, 0, 0.74, 0.065, false);
    addRotatedCollider(colliders, x, z, 2.4, 0.75, rotY, 'crowd barrier');
  }

  collapseVertexColored(group, 0.68, 0.18);
  scene.add(group);
  return group;
}
