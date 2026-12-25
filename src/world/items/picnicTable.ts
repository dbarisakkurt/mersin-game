import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addRotatedCollider, collapseVertexColored, partBox, partCylinder } from './common';

export function buildPicnicTable(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  withUmbrella = true,
  baseY = 0.12
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'picnic-table';
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;

  const wood = new THREE.MeshStandardMaterial({ color: 0x9a663b, roughness: 0.86 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x74492a, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x343c40, roughness: 0.46, metalness: 0.66 });
  const umbrellaA = new THREE.MeshStandardMaterial({ color: 0xe8ded0, roughness: 0.8, side: THREE.DoubleSide });
  const umbrellaB = new THREE.MeshStandardMaterial({ color: 0xb54833, roughness: 0.78, side: THREE.DoubleSide });
  const bin = new THREE.MeshStandardMaterial({ color: 0x2e603c, roughness: 0.62, metalness: 0.32 });

  for (let i = 0; i < 3; i++) {
    partBox(group, 2.2, 0.075, 0.23, i % 2 === 0 ? wood : woodDark, 0, 0.8, -0.27 + i * 0.27);
  }
  for (let i = 0; i < 2; i++) {
    for (const side of [-1, 1]) {
      partBox(group, 2.2, 0.075, 0.24, i === 0 ? wood : woodDark, side * 0.92, 0.48, -0.17 + i * 0.34);
    }
  }
  for (const side of [-1, 1]) {
    const leg = partBox(group, 0.11, 0.86, 0.11, metal, side * 0.82, 0.43, 0.46);
    leg.rotation.x = -0.48;
    const leg2 = leg.clone();
    leg2.position.z = -0.46;
    group.add(leg2);
    partBox(group, 0.09, 0.07, 1.64, metal, side * 0.86, 0.27, 0, false).rotation.x = 0.12;
    partBox(group, 0.09, 0.09, 1.55, metal, side * 0.82, 0.76, 0, false);
  }
  partBox(group, 0.1, 0.1, 1.62, metal, 0, 0.66, 0, false);

  if (withUmbrella) {
    partCylinder(group, 0.21, 0.26, 0.18, metal, 0, 0.1, 0, 10);
    partCylinder(group, 0.045, 0.055, 2.75, metal, 0, 1.45, 0, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const panel = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.56, 8, 1, true, a, Math.PI / 4), i % 2 === 0 ? umbrellaA : umbrellaB);
      panel.position.set(0, 2.63, 0);
      panel.rotation.y = -a + Math.PI / 8;
      panel.castShadow = true;
      group.add(panel);
    }
    partCylinder(group, 0.1, 0.16, 0.16, metal, 0, 2.92, 0, 8);
  }
  partCylinder(group, 0.24, 0.2, 0.72, bin, 1.42, 0.5, 0.62, 10);
  partCylinder(group, 0.27, 0.27, 0.08, metal, 1.42, 0.88, 0.62, 10);

  collapseVertexColored(group, 0.82, 0.07);
  scene.add(group);
  addRotatedCollider(colliders, x, z, withUmbrella ? 2.7 : 2.35, 2.4, rotY, 'picnic table');
  return group;
}
