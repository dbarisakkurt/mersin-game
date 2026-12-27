import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

/** Polis merkezi with parking bays in front. The entrance faces +Z. */
export function buildPoliceStation(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'police-station';
  group.position.set(cx, 0, cz);

  const wall = new THREE.MeshStandardMaterial({ color: 0xeceae2, roughness: 0.82 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x173e75, roughness: 0.5, metalness: 0.1 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x20404f, roughness: 0.12, metalness: 0.5 }));
  const frame = new THREE.MeshStandardMaterial({ color: 0x4b565c, roughness: 0.45, metalness: 0.45 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4c5357, roughness: 0.95 });
  const line = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.8 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0x3d7dff, emissive: 0x2468ff, emissiveIntensity: 1.2, roughness: 0.3 });

  const bodyW = width - 4;
  const bodyD = depth - 11;
  const bodyZ = -depth / 2 + bodyD / 2 + 1;
  const frontZ = bodyZ + bodyD / 2;
  const height = 7.6;
  partBox(group, width, 0.12, depth, asphalt, 0, 0.06, 0, false);
  partBox(group, bodyW, height, bodyD, wall, 0, height / 2, bodyZ);
  partBox(group, bodyW + 0.7, 0.6, bodyD + 0.7, navy, 0, height + 0.3, bodyZ);
  partBox(group, bodyW + 0.12, 0.5, bodyD + 0.12, navy, 0, 3.8, bodyZ, false);

  const columns = Math.floor((bodyW - 2) / 4);
  for (const y of [2.0, 5.7]) {
    for (let i = 0; i < columns; i++) {
      const x = (i - (columns - 1) / 2) * 4;
      for (const side of [-1, 1]) {
        if (side > 0 && y < 3 && Math.abs(x) < 3.5) continue;
        const z = bodyZ + side * (bodyD / 2 + 0.03);
        partBox(group, 2.5, 1.6, 0.1, frame, x, y, z, false);
        partBox(group, 2.3, 1.4, 0.14, glass, x, y, z, false);
      }
    }
  }
  // Entrance: glass doors, canopy and blue lamps
  partBox(group, 4, 2.9, 0.16, glass, 0, 1.55, frontZ + 0.05, false);
  partBox(group, 0.12, 2.9, 0.24, frame, 0, 1.55, frontZ + 0.06, false);
  partBox(group, 7, 0.35, 3, navy, 0, 3.3, frontZ + 1.5);
  for (const x of [-3.1, 3.1]) {
    partCylinder(group, 0.13, 0.15, 3.1, wall, x, 1.65, frontZ + 2.7, 10);
    partBox(group, 0.35, 0.5, 0.35, lamp, x, 2.5, frontZ + 0.2, false);
    addBoxCollider(colliders, cx + x, cz + frontZ + 2.7, 0.4, 0.4, 'police station column');
  }
  const signTex = createSignTexture('POLİS MERKEZİ', 'MERSİN EMNİYET MÜDÜRLÜĞÜ • 155', '#173e75', '#ffffff', '#f2f1eb');
  partPanel(group, 11, 1.7, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }), 0, height + 1.4, frontZ + 0.12);
  partBox(group, 11.4, 2.0, 0.2, navy, 0, height + 1.4, frontZ);

  for (let i = 0; i <= 3; i++) partBox(group, 5.2, 0.02, 0.12, line, width / 2 - 3, 0.13, frontZ + 1 + i * 2.6, false);
  partCylinder(group, 0.04, 0.06, 5, frame, -bodyW / 2 + 2, height + 3, bodyZ, 6);
  addFlagpole(group, -bodyW / 2 + 1, frontZ + 5.5, 9.5, frame);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz + bodyZ, bodyW + 0.7, bodyD + 0.7, 'Polis Merkezi');
  buildings?.push({ x: cx, z: cz + bodyZ, width: bodyW, depth: bodyD, color: '#173e75', label: 'Polis Merkezi' });
  return group;
}
