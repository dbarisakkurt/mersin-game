import * as THREE from 'three';
import { buildTree } from '../trees';
import type { BuildingFootprint, BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { buildAtaturkBust } from './ataturkBust';
import { addBoxCollider, addTurkishFlag, collapseByMaterial, partBox, partCylinder, partSphere, twoSidedSign } from './common';
import { litWindows } from '../night';

export function buildHighSchool(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[],
  title = 'MERSİN ANADOLU LİSESİ',
  /** There is a wall with a gate, which has the name of the school and needs a free way in. */
  isWalled = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'high-school';
  group.position.set(cx, 0, cz);

  const wall = new THREE.MeshStandardMaterial({ color: 0xe7e6df, roughness: 0.84 });
  const wallBlue = new THREE.MeshStandardMaterial({ color: 0x2f6b8a, roughness: 0.7 });
  const wallGray = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.86 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x35424a, roughness: 0.6, metalness: 0.25 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x224556, roughness: 0.12, metalness: 0.5 }));
  const frame = new THREE.MeshStandardMaterial({ color: 0x4b565c, roughness: 0.44, metalness: 0.45 });
  const door = new THREE.MeshStandardMaterial({ color: 0x2d5f79, roughness: 0.48, metalness: 0.16 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xc9c5b7, roughness: 0.88 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb8b5aa, roughness: 0.92 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4c5357, roughness: 0.95 });
  const court = new THREE.MeshStandardMaterial({ color: 0x2f7d6d, roughness: 0.9 });
  const line = new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.84 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc4382f, roughness: 0.62 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c13a, roughness: 0.64 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x62717a, roughness: 0.4, metalness: 0.68 });
  const grass = new THREE.MeshStandardMaterial({ color: 0x4d874c, roughness: 0.95 });
  const solar = new THREE.MeshStandardMaterial({ color: 0x1b3854, roughness: 0.2, metalness: 0.45 });

  const W = 68;
  const D = 42;
  const H = 15.4;
  const floors = 4;
  const fH = 3.55;
  partBox(group, W + 12, 0.16, D + 12, asphalt, 0, 0.08, -1, false);
  partBox(group, W - 4, 0.2, D - 8, concrete, 0, 0.15, -3.2, false);
  // Main 4-storey teaching block (north)
  const mainD = 12.5;
  const mainZ = -D / 2 + mainD / 2 + 1.5;
  partBox(group, W, H, mainD, wall, 0, H / 2 + 0.16, mainZ);
  partBox(group, W + 1.2, 0.55, mainD + 1.2, trim, 0, H + 0.42, mainZ);
  partBox(group, W - 6, 0.18, mainD - 2.4, roof, 0, H + 0.8, mainZ);
  for (let i = 0; i < 7; i++) {
    partBox(group, 4.5, 0.09, mainD - 2.6, solar, -W / 2 + 7 + i * 9.0, H + 0.95, mainZ, false).rotation.x = -0.1;
  }
  // East lab / library wing and west gym block
  const eastW = 15;
  const eastX = W / 2 - eastW / 2;
  const wingZ = 6.5;
  const wingD = 24;
  partBox(group, eastW, H - 2.5, wingD, wall, eastX, (H - 2.5) / 2 + 0.16, wingZ);
  partBox(group, eastW + 1.1, 0.5, wingD + 1.1, trim, eastX, H - 2.05, wingZ);
  partBox(group, eastW - 3, 0.22, wingD - 3, roof, eastX, H - 1.7, wingZ);
  const gymW = 23;
  const gymD = 25;
  const gymX = -W / 2 + gymW / 2 + 1;
  const gymH = 11.5;
  partBox(group, gymW, gymH, gymD, wallGray, gymX, gymH / 2 + 0.16, wingZ + 1);
  partBox(group, gymW + 1, 0.55, gymD + 1, wallBlue, gymX, gymH + 0.42, wingZ + 1);
  for (const side of [-1, 1]) {
    const panel = partBox(group, gymW - 2, 2.8, 0.14, wallBlue, gymX, gymH - 1.8, wingZ + 1 + side * (gymD / 2 + 0.07), false);
    panel.castShadow = false;
  }
  partBox(group, 11, 3.8, 0.18, wallBlue, gymX, 2.25, wingZ + 1 + gymD / 2 + 0.09, false);
  const gymSignTex = createSignTexture('SPOR SALONU', title, '#2f6b8a', '#ffffff', '#f0c13a');
  const gymSign = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.25), new THREE.MeshStandardMaterial({ map: gymSignTex, roughness: 0.42 }));
  gymSign.position.set(gymX, 4.7, wingZ + 1 + gymD / 2 + 0.2);
  group.add(gymSign);

  // Teaching block windows, balconies and facade banding
  partBox(group, W + 0.12, 0.45, mainD + 0.12, wallBlue, 0, 3.72, mainZ, false);
  for (let floor = 0; floor < floors; floor++) {
    const wy = 2.35 + floor * fH;
    if (floor > 0) partBox(group, W + 0.3, 0.18, 1.1, concrete, 0, wy - 1.35, mainZ + mainD / 2 + 0.55);
    for (let i = 0; i < 13; i++) {
      const wx = -W / 2 + 3.4 + i * 5.05;
      if (Math.abs(wx) < 5.0 && floor === 0) continue;
      if (i === 4 && floor === 1) continue;
      partBox(group, 2.9, 1.92, 0.09, whiteWall(), wx, wy, mainZ + mainD / 2 + 0.04, false);
      partBox(group, 2.6, 1.62, 0.12, glass, wx, wy, mainZ + mainD / 2 + 0.09, false);
      partBox(group, 0.1, 1.68, 0.14, frame, wx, wy, mainZ + mainD / 2 + 0.12, false);
      partBox(group, 2.64, 0.09, 0.14, frame, wx, wy + 0.24, mainZ + mainD / 2 + 0.12, false);
      if (floor > 0 && i % 4 === 1) partBox(group, 2.65, 0.45, 0.12, wallBlue, wx, wy - 0.66, mainZ + mainD / 2 + 0.58, false);
    }
    // Courtyard-facing and south windows of the east wing, one storey lower
    if (floor === floors - 1) continue;
    for (let j = 0; j < 4; j++) {
      const wz = -2.2 + j * 5.4;
      partBox(group, 0.09, 1.8, 2.95, glass, eastX - eastW / 2 - 0.04, wy, wz, false);
      partBox(group, 0.12, 2.05, 3.22, whiteWall(), eastX - eastW / 2 - 0.01, wy, wz, false);
      partBox(group, 0.14, 0.1, 3.0, frame, eastX - eastW / 2 - 0.1, wy, wz, false);
    }
    for (let j = 0; j < 4; j++) {
      partBox(group, 3.0, 1.4, 0.09, glass, eastX + (j - 1.5) * 3.55, wy, wingZ + wingD / 2 + 0.04, false);
      partBox(group, 3.25, 1.65, 0.12, whiteWall(), eastX + (j - 1.5) * 3.55, wy, wingZ + wingD / 2 + 0.01, false);
    }
  }
  // Gym high clerestory windows
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const wr = partBox(group, 0.09, 1.2, 3.2, glass, gymX + side * (gymW / 2 + 0.04), 8.9, wingZ + 1 - 8.4 + j * 4.2, false);
      wr.castShadow = false;
      partBox(group, 0.12, 1.5, 3.5, whiteWall(), gymX + side * (gymW / 2 + 0.01), 8.9, wingZ + 1 - 8.4 + j * 4.2, false);
    }
  }
  // Main entrance: tall glazed atrium, canopy, stairs
  const entZ = mainZ + mainD / 2;
  partBox(group, 9.0, 8.8, 0.25, glass, 0, 4.6, entZ + 0.08, false);
  partBox(group, 10.1, 9.4, 0.35, wallBlue, 0, 4.85, entZ + 0.02);
  for (const px of [-4.4, -2.1, 0, 2.1, 4.4]) partBox(group, 0.16, 9.4, 0.4, whiteWall(), px, 4.85, entZ + 0.22, false);
  for (const py of [1.8, 3.8, 5.8, 7.8]) partBox(group, 10.0, 0.13, 0.42, whiteWall(), 0, py, entZ + 0.23, false);
  partBox(group, 3.6, 2.9, 0.12, door, 0, 1.72, entZ + 0.3, false);
  partBox(group, 13, 0.42, 6.0, trim, 0, 4.55, entZ + 3.1);
  partBox(group, 13.4, 0.2, 0.35, wallBlue, 0, 4.3, entZ + 6.0, false);
  for (const px of [-5.8, 5.8]) partCylinder(group, 0.25, 0.3, 4.3, wallGray, px, 2.3, entZ + 5.4, 10);
  for (let step = 0; step < 4; step++) {
    partBox(group, 10.8 + step * 1.1, 0.18, 1.0, concrete, 0, 0.35 - step * 0.16, entZ + 1.1 + step * 0.95, false);
  }
  const signTex = createSignTexture(title, 'BİLİM • SPOR • KÜLTÜR', '#2f6b8a', '#ffffff', '#f0c13a');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 1.34), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }));
  sign.position.set(0, 10.25, entZ + 0.28);
  group.add(sign);
  partBox(group, 13.2, 1.65, 0.34, wallBlue, 0, 10.25, entZ + 0.05);

  // Outdoor sports court in the open yard between the gym and the east wing
  const courtX = 4.5;
  const courtZ = 11.5;
  partBox(group, 27, 0.12, 15, court, courtX, 0.2, courtZ, false);
  for (const lz of [-7.4, 7.4]) partBox(group, 27, 0.02, 0.14, line, courtX, 0.275, courtZ + lz, false);
  for (const lx of [-13.4, 13.4]) partBox(group, 0.14, 0.02, 14.8, line, courtX + lx, 0.275, courtZ, false);
  partBox(group, 0.14, 0.02, 14.8, line, courtX, 0.275, courtZ, false);
  const cr = new THREE.Mesh(new THREE.RingGeometry(1.95, 2.08, 28), line);
  cr.rotation.x = -Math.PI / 2;
  cr.position.set(courtX, 0.285, courtZ);
  group.add(cr);
  for (const side of [-1, 1]) {
    partBox(group, 4.8, 0.02, 5.0, court, courtX + side * 10.6, 0.272, courtZ, false);
    partBox(group, 0.14, 0.02, 5.0, line, courtX + side * 8.1, 0.285, courtZ, false);
    partCylinder(group, 0.12, 0.16, 3.5, steel, courtX + side * 13.8, 1.94, courtZ, 10);
    partBox(group, 0.3, 0.16, 3.2, steel, courtX + side * 13.3, 3.28, courtZ, false);
    partBox(group, 0.08, 1.05, 1.8, whiteWall(), courtX + side * 12.72, 2.93, courtZ, false);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 8, 16), red);
    hoop.position.set(courtX + side * 12.28, 2.62, courtZ);
    hoop.rotation.x = Math.PI / 2;
    group.add(hoop);
  }
  // Science garden, bike racks, solar display and flagpole
  for (const side of [-1, 1]) {
    partBox(group, 8, 0.19, 7.5, grass, side * 27, 0.18, 18, false);
    for (const tx of [-2, 1.8]) {
      const x = side * 27 + tx;
      group.add(buildTree(tx < 0 ? 'lemon' : 'orange', x, 0.2, 17.5, { colliderAt: { x: cx + x, z: cz + 17.5 } }));
    }
  }
  for (const px of [-9.8, isWalled ? 15 : 9.8, 23, 31]) {
    partCylinder(group, 0.07, 0.11, 14.2, steel, px, 7.2, 24.4, 8);
    partSphere(group, 0.16, yellow, px, 14.38, 24.4, 8, 6);
    if (px < 0) addTurkishFlag(group, px + 0.07, 12.9, 24.4, 1.65);
    else partBox(group, 2.5, 1.55, 0.04, wallBlue, px + 1.25, 12.55, 24.4, false);
  }
  buildAtaturkBust(group, -2.6, 22.2, colliders, { x: cx - 2.6, z: cz + 22.2 });
  if (!isWalled) {
    const totemTex = createSignTexture(title, 'KAMPÜS • GİRİŞ', '#2f6b8a', '#ffffff', '#f0c13a');
    partBox(group, 0.55, 3.2, 0.45, trim, 5.2, 1.7, 23.8);
    const totem = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.45), twoSidedSign(totemTex, 0.42));
    totem.position.set(5.2, 3.15, 23.8);
    group.add(totem);
    partBox(group, 2.5, 1.62, 0.12, wallBlue, 5.2, 3.15, 23.72);
  }

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz - 8, W + 8, 20, title);
  addBoxCollider(colliders, cx + 26, cz + 6, 18, 28, 'high school east wing');
  addBoxCollider(colliders, cx - 22, cz + 7, 25, 27, 'high school gym');
  buildings?.push({ x: cx, z: cz, width: W + 6, depth: D + 8, color: '#e7e6df', label: title });
  return group;
}

let whiteWallMat: THREE.MeshStandardMaterial | undefined;
function whiteWall(): THREE.MeshStandardMaterial {
  if (!whiteWallMat) whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf3f1e9, roughness: 0.78 });
  return whiteWallMat;
}
