import * as THREE from 'three';
import { buildTree } from '../trees';
import type { BuildingFootprint, BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { buildAtaturkBust } from './ataturkBust';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partSphere } from './common';

export function buildElementarySchool(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'elementary-school';
  group.position.set(cx, 0, cz);

  const cream = new THREE.MeshStandardMaterial({ color: 0xeadfc8, roughness: 0.86 });
  const creamDark = new THREE.MeshStandardMaterial({ color: 0xcfc0a3, roughness: 0.88 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xb35c3d, roughness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f1e6, roughness: 0.76 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x264859, roughness: 0.14, metalness: 0.46 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x4f5a60, roughness: 0.45, metalness: 0.45 });
  const door = new THREE.MeshStandardMaterial({ color: 0x2f627e, roughness: 0.48, metalness: 0.18 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4e5559, roughness: 0.95 });
  const court = new THREE.MeshStandardMaterial({ color: 0xb6573f, roughness: 0.9 });
  const line = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.84 });
  const grass = new THREE.MeshStandardMaterial({ color: 0x4d8a4e, roughness: 0.95 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x667378, roughness: 0.4, metalness: 0.68 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc5322b, roughness: 0.68 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0bf3a, roughness: 0.62 });

  const W = 58;
  const D = 36;
  const H = 11.2;
  const floorH = 3.25;
  partBox(group, W + 12, 0.16, D + 11, asphalt, 0, 0.08, -1.5, false);
  partBox(group, 49, 0.18, 27, creamDark, 0, 0.14, -2.5, false);
  // U-shaped block: main north wing, east and west classroom wings
  const mainZ = -D / 2 + 5.2;
  const wingZ = 0.2;
  const wingW = 11.2;
  partBox(group, W, H, 10.4, cream, 0, H / 2 + 0.16, mainZ);
  partBox(group, W + 1.2, 0.8, 11.2, terracotta, 0, H + 0.52, mainZ);
  for (const side of [-1, 1]) {
    const wx = side * (W / 2 - wingW / 2);
    partBox(group, wingW, H, 25.5, cream, wx, H / 2 + 0.16, wingZ);
    partBox(group, wingW + 1.0, 0.8, 26.2, terracotta, wx, H + 0.52, wingZ);
    // End gable
    const gable = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.0, 4), terracotta);
    gable.position.set(wx, H + 1.5, mainZ);
    gable.rotation.y = Math.PI / 4;
    gable.scale.z = 0.8;
    gable.castShadow = true;
    group.add(gable);
  }
  partBox(group, W - wingW * 2, 3.8, 1.1, creamDark, 0, 2.06, mainZ + 5.0);
  // Windows on south-facing main wing and inner courtyard wings
  for (let floor = 0; floor < 3; floor++) {
    const wy = 2.2 + floor * floorH;
    for (let i = 0; i < 11; i++) {
      const wx = -W / 2 + 4.2 + i * 4.95;
      if (Math.abs(wx) < 4.4 && floor === 0) continue;
      partBox(group, 2.65, 1.7, 0.08, glass, wx, wy, mainZ + 5.24, false);
      partBox(group, 2.95, 1.95, 0.1, white, wx, wy, mainZ + 5.19, false);
      partBox(group, 0.11, 1.75, 0.12, frame, wx, wy, mainZ + 5.27, false);
      partBox(group, 2.7, 0.1, 0.12, frame, wx, wy, mainZ + 5.27, false);
      // Window sill / small flower box
      if (floor > 0 && i % 3 === 0) partBox(group, 2.5, 0.22, 0.35, terracotta, wx, wy - 0.96, mainZ + 5.36, false);
    }
    for (const side of [-1, 1]) {
      const wx = side * (W / 2 - wingW / 2);
      for (let j = 0; j < 5; j++) {
        const wz = -7.4 + j * 4.6;
        const faceX = wx - side * (wingW / 2 + 0.04);
        partBox(group, 0.08, 1.7, 2.5, glass, faceX, wy, wz, false);
        partBox(group, 0.1, 1.95, 2.82, white, wx - side * (wingW / 2 + 0.02), wy, wz, false);
        partBox(group, 0.12, 0.1, 2.56, frame, faceX - side * 0.02, wy, wz, false);
        partBox(group, 0.12, 1.75, 0.1, frame, faceX - side * 0.02, wy, wz, false);
      }
      for (let j = 0; j < 3; j++) {
        const wz = -6.8 + j * 6.0;
        partBox(group, 2.4, 1.52, 0.08, glass, wx + side * 0.96, wy, wingZ + 12.79, false);
        partBox(group, 2.72, 1.8, 0.1, white, wx + side * 0.96, wy, wingZ + 12.74, false);
      }
    }
  }
  // Main entrance canopy / stairs / double door
  partBox(group, 9.4, 0.42, 5.0, white, 0, 4.35, mainZ + 7.3);
  partBox(group, 9.8, 0.18, 0.3, terracotta, 0, 4.14, mainZ + 9.6, false);
  for (const px of [-4.1, 4.1]) partCylinder(group, 0.22, 0.25, 4.05, white, px, 2.2, mainZ + 8.7, 10);
  partBox(group, 3.8, 2.8, 0.12, glass, 0, 1.72, mainZ + 5.31, false);
  partBox(group, 4.2, 3.05, 0.14, white, 0, 1.72, mainZ + 5.25);
  for (const side of [-1, 1]) partBox(group, 0.12, 2.8, 0.16, frame, side * 0.12, 1.72, mainZ + 5.34, false);
  for (let step = 0; step < 3; step++) {
    partBox(group, 8.2 + step * 0.8, 0.17, 0.85, creamDark, 0, 0.34 - step * 0.15, mainZ + 5.8 + step * 0.8, false);
  }
  const signTex = createSignTexture('CUMHURİYET İLKÖĞRETİM OKULU', 'MERSİN • EĞİTİMDE 100 YIL', '#1f5f7a', '#ffffff', '#f0bf3a');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.15), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }));
  sign.position.set(0, 4.95, mainZ + 5.36);
  group.add(sign);
  partBox(group, 9.8, 1.35, 0.2, white, 0, 4.95, mainZ + 5.16);

  // Courtyard: basketball court, running strip, climbing frames, garden
  const courtZ = 5.8;
  partBox(group, 26, 0.12, 15.5, court, 0, 0.2, courtZ, false);
  for (const lz of [-7.6, 7.6]) partBox(group, 26, 0.02, 0.14, line, 0, 0.275, courtZ + lz, false);
  for (const lx of [-13, 13]) partBox(group, 0.14, 0.02, 15.4, line, lx, 0.275, courtZ, false);
  partBox(group, 0.14, 0.02, 15.4, line, 0, 0.275, courtZ, false);
  const centerRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.24, 28), line);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.set(0, 0.285, courtZ);
  group.add(centerRing);
  for (const side of [-1, 1]) {
    partBox(group, 4.8, 0.02, 5.2, court, side * 10.2, 0.272, courtZ, false);
    partBox(group, 0.14, 0.02, 5.2, line, side * 7.8, 0.285, courtZ, false);
    partCylinder(group, 0.12, 0.16, 3.4, steel, side * 13.3, 1.9, courtZ, 10);
    partBox(group, 0.3, 0.16, 3.2, steel, side * 12.8, 3.2, courtZ, false);
    partBox(group, 0.08, 1.05, 1.8, white, side * 12.22, 2.85, courtZ, false);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 8, 16), red);
    hoop.position.set(side * 11.78, 2.55, courtZ);
    hoop.rotation.x = Math.PI / 2;
    group.add(hoop);
  }
  for (const sx of [-20.5, 20.5]) {
    for (let i = 0; i < 5; i++) {
      partCylinder(group, 0.045, 0.045, 1.15, yellow, sx + (i % 2) * 0.45, 0.65 + Math.floor(i / 2) * 0.34, courtZ - 4 + Math.floor(i / 2) * 0.9, 6);
    }
    partBox(group, 1.1, 0.1, 4.2, steel, sx + 0.22, 0.5, courtZ - 3.1, false);
  }
  // Garden strips and trees; the flags fly beside the bust
  for (const side of [-1, 1]) {
    partBox(group, 6.2, 0.2, 16.5, grass, side * 23.2, 0.2, 6.5, false);
    for (const gz of [1.5, 7.5, 13.5]) {
      const x = side * 23.2;
      group.add(buildTree(gz === 7.5 ? 'pine' : 'orange', x, 0.2, gz, { scale: gz === 7.5 ? 0.75 : 1, colliderAt: { x: cx + x, z: cz + gz } }));
    }
    partBox(group, 0.5, 0.14, 16.5, creamDark, side * 19.9, 0.28, 6.5, false);
  }
  buildAtaturkBust(group, 0, 19.4, colliders, { x: cx, z: cz + 19.4 });
  // Perimeter fence (low wall + rails) with open entrance gate
  for (const side of [-1, 1]) {
    partBox(group, 0.35, 0.85, 34, creamDark, side * (W / 2 + 4.5), 0.52, 0);
    partBox(group, 22, 0.8, 0.35, creamDark, side * 20.8, 0.5, D / 2 + 7.0, false);
    for (let pz = -15.5; pz <= 15.5; pz += 3.1) {
      partCylinder(group, 0.045, 0.055, 1.7, steel, side * (W / 2 + 4.5), 1.5, pz, 6);
    }
    partBox(group, 0.07, 0.07, 33.5, steel, side * (W / 2 + 4.5), 2.3, 0, false);
    partBox(group, 0.07, 0.07, 33.5, steel, side * (W / 2 + 4.5), 1.7, 0, false);
  }
  // Gate pillars and bike shelter
  for (const side of [-1, 1]) {
    partBox(group, 1.0, 2.7, 1.0, creamDark, side * 8.6, 1.35, D / 2 + 7.0);
    partSphere(group, 0.42, cream, side * 8.6, 2.92, D / 2 + 7.0, 8, 6);
    partBox(group, 3.6, 0.15, 1.9, terracotta, side * 15.2, 2.55, 15.0);
    for (const bx of [-1.5, 1.5]) partCylinder(group, 0.06, 0.06, 2.45, steel, side * 15.2 + bx, 1.32, 15.7, 6);
    for (let i = 0; i < 4; i++) {
      const rack = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 6, 14, Math.PI), steel);
      rack.position.set(side * 15.2 - 1.2 + i * 0.8, 0.38, 14.9);
      rack.rotation.y = Math.PI / 2;
      group.add(rack);
    }
  }
  // Small school bus / service parking pad on west
  partBox(group, 9, 0.14, 6, asphalt, -W / 2 - 8.5, 0.09, -10, false);
  for (let i = 0; i < 6; i++) partBox(group, 0.1, 0.02, 5.5, line, -W / 2 - 12 + i * 1.45, 0.17, -10, false);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz - 4, W + 10, D + 6, 'Cumhuriyet İlköğretim Okulu');
  addBoxCollider(colliders, cx - 16.5, cz + 5, 14, 26, 'school west wing');
  addBoxCollider(colliders, cx + 16.5, cz + 5, 14, 26, 'school east wing');
  for (const side of [-1, 1]) {
    addBoxCollider(colliders, cx + side * 20.8, cz + D / 2 + 7, 22, 0.5, 'school wall');
    addBoxCollider(colliders, cx + side * 8.6, cz + D / 2 + 7, 1, 1, 'school gate');
    addBoxCollider(colliders, cx + side * (W / 2 + 4.5), cz, 0.5, 34, 'school wall');
  }
  buildings?.push({ x: cx, z: cz, width: W + 6, depth: D + 8, color: '#eadfc8', label: 'Cumhuriyet İlköğretim Okulu' });
  return group;
}
