import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, twoSidedSign } from './common';

export const OUTDOOR_GYM_SIZE = { width: 18, depth: 9 } as const;

/** Açık hava spor alanı: five municipal exercise machines on a rubber pad. */
export function buildOutdoorGym(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  baseY = 0.12
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'outdoor-gym';
  group.position.set(cx, baseY, cz);
  const { width, depth } = OUTDOOR_GYM_SIZE;

  const pad = new THREE.MeshStandardMaterial({ color: 0x3f7d6b });
  const border = new THREE.MeshStandardMaterial({ color: 0xf1c24e });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2566a8 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c14e });
  const grey = new THREE.MeshStandardMaterial({ color: 0x3a4348 });

  partBox(group, width, 0.07, depth, pad, 0, 0.035, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, width, 0.02, 0.18, border, 0, 0.08, side * (depth / 2 - 0.15), false);
    partBox(group, 0.18, 0.02, depth, border, side * (width / 2 - 0.15), 0.08, 0, false);
  }
  const tilted = (length: number, x: number, y: number, z: number, tiltZ: number, mat = yellow, radius = 0.045): void => {
    partCylinder(group, radius, radius, length, mat, x, y, z, 7).rotation.z = tiltZ;
  };
  const across = (length: number, x: number, y: number, z: number, mat = yellow, radius = 0.04): void => {
    partCylinder(group, radius, radius, length, mat, x, y, z, 7).rotation.x = Math.PI / 2;
  };
  const spot = (x: number, z: number, w: number, d: number): void =>
    addBoxCollider(colliders, cx + x, cz + z, w, d, 'outdoor gym');

  // 1. Elliptical walker
  partBox(group, 1.7, 0.1, 0.5, grey, -6.4, 0.14, -1.6);
  partCylinder(group, 0.09, 0.1, 1.5, blue, -6.4, 0.85, -1.6, 8);
  for (const side of [-1, 1]) {
    tilted(1.7, -6.4 + side * 0.18, 1.0, -1.6 + side * 0.32, side * 0.25);
    partBox(group, 0.55, 0.06, 0.18, grey, -6.4 - side * 0.35, 0.42, -1.6 + side * 0.32);
  }
  spot(-6.4, -1.6, 1.8, 0.9);

  // 2. Chest press seats either side of a post
  partCylinder(group, 0.1, 0.12, 2.0, blue, -2.6, 1.05, -1.6, 8);
  for (const side of [-1, 1]) {
    partBox(group, 0.5, 0.08, 0.5, yellow, -2.6 + side * 0.75, 0.55, -1.6);
    partBox(group, 0.08, 0.7, 0.45, yellow, -2.6 + side * 0.32, 0.98, -1.6);
    partCylinder(group, 0.05, 0.05, 0.5, blue, -2.6 + side * 0.75, 0.3, -1.6, 7);
    tilted(1.0, -2.6 + side * 0.7, 1.75, -1.6, side * 1.0);
    across(0.8, -2.6 + side * 1.08, 1.45, -1.6, grey);
  }
  spot(-2.6, -1.6, 2.3, 0.9);

  // 3. Shoulder wheels
  for (const side of [-1, 1]) partCylinder(group, 0.07, 0.08, 1.9, blue, 1.4 + side * 0.75, 1.0, -1.6, 8);
  partBox(group, 1.6, 0.08, 0.1, blue, 1.4, 1.9, -1.6);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 18), yellow);
    wheel.position.set(1.4 + side * 0.36, 1.4, -1.6 + side * 0.14);
    group.add(wheel);
    partBox(group, 0.66, 0.05, 0.05, yellow, 1.4 + side * 0.36, 1.4, -1.6 + side * 0.14, false);
  }
  spot(1.4, -1.6, 1.8, 0.6);

  // 4. Pull-up and parallel bars
  for (const x of [4.8, 6.8]) {
    partCylinder(group, 0.07, 0.08, 2.6, blue, x, 1.35, -1.6, 8);
    spot(x, -1.6, 0.3, 0.3);
  }
  tilted(2.1, 5.8, 2.55, -1.6, Math.PI / 2);
  for (const z of [1.3, 1.9]) {
    tilted(2.0, 5.8, 1.25, z, Math.PI / 2);
    for (const x of [4.95, 6.65]) partCylinder(group, 0.05, 0.05, 1.2, blue, x, 0.65, z, 7);
  }
  spot(5.8, 1.6, 2.1, 0.9);

  // 5. Sit-up bench
  partBox(group, 1.9, 0.08, 0.5, yellow, -4.4, 0.6, 1.8).rotation.z = 0.16;
  for (const x of [-5.1, -3.7]) partBox(group, 0.08, 0.5, 0.4, blue, x, 0.3, 1.8);
  across(0.7, -3.5, 0.95, 1.8, grey);
  spot(-4.4, 1.8, 2, 0.7);

  for (const x of [-1.1, 1.1]) partCylinder(group, 0.05, 0.05, 2.1, blue, x, 1.05, depth / 2 - 0.5, 7);
  spot(0, depth / 2 - 0.5, 2.4, 0.3);
  collapseVertexColored(group, 0.6, 0.1);

  const signTex = createSignTexture('AÇIK HAVA SPOR ALANI', 'YENİŞEHİR BELEDİYESİ', '#2566a8', '#ffffff', '#f2c14e');
  partPanel(group, 2.8, 0.75, twoSidedSign(signTex, 0.5), 0, 1.95, depth / 2 - 0.43);
  scene.add(group);
  return group;
}
