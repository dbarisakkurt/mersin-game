import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { buildVendor } from '../streetFurniture';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, twoSidedSign } from './common';

export const TEA_GARDEN_SIZE = { width: 24, depth: 14 } as const;

/** Çay bahçesi: tea counter, tables with tea glasses and umbrellas. Open towards +Z (the sea). */
export function buildTeaGarden(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  baseY = 0.12
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'tea-garden';
  group.position.set(cx, baseY, cz);
  const { width, depth } = TEA_GARDEN_SIZE;

  const gravel = new THREE.MeshStandardMaterial({ color: 0xcbbf9f });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a663b });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x6d4527 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xc9382f });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf1e8d2 });
  const green = new THREE.MeshStandardMaterial({ color: 0x2f6a43 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8bfc2 });
  const tea = new THREE.MeshStandardMaterial({ color: 0xa5371a });

  partBox(group, width, 0.06, depth, gravel, 0, 0.03, 0, false);
  // Low hedge on three sides
  for (const side of [-1, 1]) partBox(group, 0.7, 0.8, depth - 1, green, side * (width / 2 - 0.4), 0.45, 0);
  for (const side of [-1, 1]) addBoxCollider(colliders, cx + side * (width / 2 - 0.4), cz, 0.7, depth - 1, 'tea garden hedge');

  // Tea counter with awning, samovar and glasses
  const counterZ = -depth / 2 + 2.2;
  partBox(group, 6, 1.05, 1, wood, 0, 0.55, counterZ);
  partBox(group, 6.3, 0.1, 1.3, darkWood, 0, 1.12, counterZ);
  partBox(group, 6.4, 2.7, 0.12, green, 0, 1.4, counterZ - 1.7);
  for (const x of [-3.1, 3.1]) partBox(group, 0.1, 2.9, 0.1, darkWood, x, 1.5, counterZ + 0.9, false);
  for (let i = 0; i < 8; i++) {
    partBox(group, 0.82, 0.06, 3.2, i % 2 === 0 ? green : cream, -2.87 + i * 0.82, 2.95, counterZ - 0.3).rotation.x = 0.1;
  }
  partCylinder(group, 0.2, 0.24, 0.5, metal, -1.8, 1.42, counterZ, 12);
  partCylinder(group, 0.13, 0.16, 0.24, metal, -1.8, 1.8, counterZ, 10);
  for (let i = 0; i < 6; i++) partCylinder(group, 0.045, 0.035, 0.12, tea, 0.2 + i * 0.3, 1.23, counterZ + 0.1, 6);
  addBoxCollider(colliders, cx, cz + counterZ - 0.6, 6.4, 2.6, 'tea garden counter');

  // Six tables, alternating red and cream umbrellas
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 7;
    const z = i < 3 ? 0.4 : 4.7;
    partCylinder(group, 0.62, 0.62, 0.06, i % 2 === 0 ? cloth : cream, x, 0.78, z, 14);
    partCylinder(group, 0.05, 0.05, 2.7, darkWood, x, 1.35, z, 6);
    partCylinder(group, 0.3, 0.36, 0.1, darkWood, x, 0.1, z, 10);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 8), i % 2 === 0 ? cream : cloth);
    canopy.position.set(x, 2.8, z);
    canopy.castShadow = true;
    group.add(canopy);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      partBox(group, 0.42, 0.07, 0.42, wood, x + sx * 1.15, 0.46, z + sz * 1.15).rotation.y = -a;
      partBox(group, 0.07, 0.5, 0.42, wood, x + sx * 1.36, 0.72, z + sz * 1.36).rotation.y = -a;
      partBox(group, 0.34, 0.42, 0.34, darkWood, x + sx * 1.15, 0.23, z + sz * 1.15, false).rotation.y = -a;
      if (c % 2 === 0) {
        partCylinder(group, 0.08, 0.08, 0.015, cream, x + sx * 0.38, 0.82, z + sz * 0.38, 8);
        partCylinder(group, 0.045, 0.035, 0.12, tea, x + sx * 0.38, 0.88, z + sz * 0.38, 6);
      }
    }
    addBoxCollider(colliders, cx + x, cz + z, 1.3, 1.3, 'tea garden table');
  }
  collapseVertexColored(group, 0.82, 0.02);

  const signTex = createSignTexture('ÇAY BAHÇESİ', 'TAVŞAN KANI ÇAY • TAVLA • MANZARA', '#2f6a43', '#ffffff', '#f2c14e');
  partPanel(group, 5.6, 0.95, twoSidedSign(signTex, 0.5), 0, 3.45, counterZ + 1.2);
  scene.add(group);
  buildVendor(scene, cx + 1, cz + counterZ - 0.95, 0, 0xf1e8d2);
  return group;
}
