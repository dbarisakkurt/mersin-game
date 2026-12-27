import * as THREE from 'three';
import type { BuildingFootprint, BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partSphere, twoSidedSign } from './common';
import { litWindows } from '../night';

export function buildHotel(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mersin-hotel';
  group.position.set(cx, 0, cz);

  const stone = new THREE.MeshStandardMaterial({ color: 0xe5dfd1, roughness: 0.84 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0xbfb6a3, roughness: 0.88 });
  const facade = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.74 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x1d6b7d, roughness: 0.48, metalness: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8a24b, roughness: 0.34, metalness: 0.7 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x1e4354, roughness: 0.1, metalness: 0.58 }));
  const glassLight = new THREE.MeshStandardMaterial({ color: 0x69a8bd, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.44, depthWrite: false });
  const balconyGlass = new THREE.MeshStandardMaterial({ color: 0x7fb4c1, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.36, depthWrite: false });
  const frame = new THREE.MeshStandardMaterial({ color: 0x3a464c, roughness: 0.44, metalness: 0.48 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x6c787e, roughness: 0.7, metalness: 0.25 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x91623a, roughness: 0.85 });
  const door = new THREE.MeshStandardMaterial({ color: 0x8f6a37, roughness: 0.3, metalness: 0.52 });
  const water = new THREE.MeshStandardMaterial({ color: 0x56b8d4, roughness: 0.08, metalness: 0.16, transparent: true, opacity: 0.74, depthWrite: false });
  const paving = new THREE.MeshStandardMaterial({ color: 0xc9c4b7, roughness: 0.9 });
  const solar = new THREE.MeshStandardMaterial({ color: 0x1b3854, roughness: 0.2, metalness: 0.45 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3d7642, roughness: 0.9 });
  const trunk = new THREE.MeshStandardMaterial({ color: 0x765637, roughness: 0.95 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc3322c, roughness: 0.68 });

  const W = 46;
  const D = 30;
  const floors = 11;
  const groundH = 4.6;
  const floorH = 3.15;
  const H = groundH + floors * floorH + 1.2;
  const towerH = H;
  const frontZ = D / 2;

  // Podium base + plaza + pool terrace
  partBox(group, W + 12, 0.18, D + 13, paving, 0, 0.09, 1.2, false);
  partBox(group, W + 2, 5.2, D + 1.2, stone, 0, 2.72, 0);
  partBox(group, W + 2.8, 0.55, D + 1.8, stoneDark, 0, 5.48, 0);
  partBox(group, W, 1.0, 0.35, accent, 0, 4.72, frontZ + 0.6, false);
  // Tower upper floors
  partBox(group, W - 4, towerH - 5.2, D - 4, facade, 0, 5.2 + (towerH - 5.2) / 2, -0.3);
  partBox(group, W - 3.3, 0.6, D - 3.3, stoneDark, 0, towerH + 0.25, -0.3);
  partBox(group, W - 7, 0.3, D - 7, roof, 0, towerH + 0.68, -0.3);
  // Vertical accent fins
  for (const fx of [-W / 2 + 2.6, -W / 6, W / 6, W / 2 - 2.6]) {
    partBox(group, 0.72, towerH - 5.4, 1.0, accent, fx, 5.3 + (towerH - 5.2) / 2, frontZ - 1.83, false);
  }
  // Ground floor: lobby glazing, entrance, restaurant terrace
  for (let i = 0; i < 9; i++) {
    const wx = -W / 2 + 4.2 + i * 4.85;
    if (Math.abs(wx) < 4.8) continue;
    partBox(group, 3.5, 3.0, 0.08, glass, wx, 2.65, frontZ + 0.62, false);
    partBox(group, 3.8, 3.3, 0.1, frame, wx, 2.65, frontZ + 0.57, false);
    partBox(group, 0.12, 3.0, 0.12, frame, wx, 2.65, frontZ + 0.67, false);
  }
  partBox(group, 8.2, 3.6, 0.18, glassLight, 0, 2.5, frontZ + 0.72, false);
  partBox(group, 9.0, 4.0, 0.24, gold, 0, 2.6, frontZ + 0.66);
  for (const side of [-1, 1]) {
    partBox(group, 2.15, 3.5, 0.12, door, side * 1.08, 2.1, frontZ + 0.82, false);
    partCylinder(group, 0.035, 0.035, 0.9, gold, side * 0.95, 2.2, frontZ + 0.91, 8);
  }
  partBox(group, 16, 0.42, 7.2, accent, 0, 5.8, frontZ + 3.6);
  partBox(group, 16.5, 0.2, 0.4, gold, 0, 5.54, frontZ + 7.2, false);
  for (const px of [-7.2, 7.2]) partCylinder(group, 0.26, 0.3, 5.45, stone, px, 2.82, frontZ + 6.5, 10);
  for (let step = 0; step < 3; step++) {
    partBox(group, 12 + step * 1.2, 0.16, 0.95, stoneDark, 0, 0.38 - step * 0.14, frontZ + 1.2 + step * 0.9, false);
  }
  const signTex = createSignTexture('MERSİN PALACE HOTEL', '5 YILDIZLI • DENİZ MANZARASI', '#1d6b7d', '#ffffff', '#c8a24b');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1.35), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38, emissive: 0x0b1c20, emissiveIntensity: 0.2 }));
  sign.position.set(0, 6.14, frontZ + 3.78);
  group.add(sign);
  partBox(group, 15, 1.62, 0.14, accent, 0, 6.1, frontZ + 3.62);

  // Guestroom windows and glass balconies
  for (let floor = 0; floor < floors; floor++) {
    const wy = groundH + 1.8 + floor * floorH;
    const isSuite = floor === floors - 1;
    for (let i = 0; i < 9; i++) {
      const wx = -W / 2 + 4.6 + i * 4.65;
      if (isSuite && i % 2 === 0) continue;
      partBox(group, 2.7, 1.86, 0.08, glass, wx, wy, frontZ - 2.22, false);
      partBox(group, 2.98, 2.12, 0.1, white, wx, wy, frontZ - 2.27, false);
      partBox(group, 0.1, 1.9, 0.12, frame, wx, wy, frontZ - 2.18, false);
      if (floor % 2 === 0 || i % 3 === 0) {
        partBox(group, 3.4, 0.16, 1.72, stoneDark, wx, wy - 1.08, frontZ - 1.46);
        partBox(group, 3.4, 1.0, 0.07, balconyGlass, wx, wy - 0.55, frontZ - 0.64, false);
        partBox(group, 3.45, 0.08, 0.1, gold, wx, wy - 0.04, frontZ - 0.64, false);
      }
    }
    // sides windows
    for (let j = 0; j < 5; j++) {
      const wz = -8.8 + j * 4.2;
      for (const side of [-1, 1]) {
        partBox(group, 0.08, 1.72, 2.35, glass, side * (W / 2 - 1.93), wy, wz, false);
        partBox(group, 0.1, 1.98, 2.62, white, side * (W / 2 - 1.98), wy, wz, false);
      }
    }
  }
  // Suite terrace on top floor
  partBox(group, 12.3, 0.18, 4.0, stoneDark, 9.0, groundH + 1.8 + (floors - 1) * floorH - 1.1, frontZ - 0.2);
  partBox(group, 12.3, 1.05, 0.08, balconyGlass, 9.0, groundH + 1.8 + (floors - 1) * floorH - 0.52, frontZ + 1.75, false);
  for (const bx of [3.2, 7.0, 10.8, 14.8]) partBox(group, 0.14, 1.08, 0.12, gold, bx, groundH + 1.8 + (floors - 1) * floorH - 0.52, frontZ + 1.75, false);
  // Rooftop signage, solar, helipad-ish crown, antennas
  partBox(group, 25, 0.26, 4.5, accent, 0, towerH + 4.0, frontZ - 4.5);
  for (const px of [-11, -5.5, 0, 5.5, 11]) partBox(group, 0.2, 3.4, 0.2, frame, px, towerH + 2.25, frontZ - 4.5, false);
  const roofSignTex = createSignTexture('MERSİN PALACE', 'HOTEL & SPA', '#1d6b7d', '#ffffff', '#c8a24b');
  const roofSignFront = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.15), twoSidedSign(roofSignTex, 0.38));
  roofSignFront.position.set(0, towerH + 4.2, frontZ - 4.2);
  group.add(roofSignFront);
  const roofSignSide = roofSignFront.clone();
  roofSignSide.position.set(0, towerH + 4.2, frontZ - 4.8);
  roofSignSide.rotation.y = Math.PI;
  group.add(roofSignSide);
  for (let i = 0; i < 5; i++) {
    partBox(group, 5.2, 0.1, 3.2, solar, -15 + i * 7.5, towerH + 1.0, -6.5, false).rotation.x = -0.14;
  }
  for (const [px, pz] of [[-14, -8], [-16, 4], [13, -7], [16, 3]] as const) {
    partCylinder(group, 0.4, 0.46, 1.9, white, px, towerH + 1.65, pz, 12);
    partCylinder(group, 0.12, 0.18, 6.5, frame, px + 4, towerH + 4.0, pz, 8);
  }
  partBox(group, 4.0, 2.2, 3.4, stoneDark, -12, towerH + 1.95, 1.5);
  partBox(group, 3.4, 0.18, 2.8, roof, -12, towerH + 3.1, 1.5, false);

  // Pool terrace on west side
  partBox(group, 18, 0.16, 11, paving, -31, 0.16, 3.5, false);
  partBox(group, 14, 0.2, 6.6, water, -31, 0.3, 3.5, false);
  for (const side of [-1, 1]) {
    partBox(group, 14.6, 0.24, 0.35, white, -31, 0.39, 3.5 + side * 3.45, false);
    partBox(group, 0.35, 0.24, 6.6, white, -31 + side * 7.05, 0.39, 3.5, false);
  }
  for (let i = 0; i < 4; i++) {
    const lx = -37 + i * 4.1;
    partBox(group, 0.52, 0.16, 1.95, wood, lx, 0.52, 8.7);
    partBox(group, 0.52, 0.16, 1.95, wood, lx, 0.52, -1.6);
  }
  for (const [ux, uz] of [[-38, 10.2], [-25, 10.2]] as const) {
    partCylinder(group, 0.045, 0.045, 2.5, frame, ux, 1.45, uz, 8);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0xd8c197, roughness: 0.82, side: THREE.DoubleSide }));
    shade.position.set(ux, 2.75, uz);
    shade.castShadow = true;
    group.add(shade);
  }
  for (const [px, pz] of [[-39, -2.5], [-23, -2.5], [-39, 9.8]] as const) {
    partCylinder(group, 0.2, 0.28, 3.2, trunk, px, 1.75, pz, 8);
    for (let f = 0; f < 5; f++) {
      const frond = partBox(group, 0.4, 0.08, 2.6, green, px, 4.2, pz, false);
      frond.rotation.y = (f / 5) * Math.PI * 2;
      frond.rotation.x = 0.45;
    }
  }
  // Garden planters and flags in front
  for (const side of [-1, 1]) {
    partBox(group, 13, 0.45, 3.4, stoneDark, side * 15, 0.35, frontZ + 4.8);
    partBox(group, 12.2, 0.25, 2.8, green, side * 15, 0.7, frontZ + 4.8, false);
  }
  for (const fx of [-24, -22, 22, 24]) {
    partCylinder(group, 0.065, 0.09, 12.2, white, fx, 6.25, frontZ + 8.4, 8);
    partSphere(group, 0.14, gold, fx, 12.42, frontZ + 8.4, 8, 6);
    partBox(group, 2.4, 1.5, 0.035, fx < 0 ? red : accent, fx + 1.22, 11.1, frontZ + 8.4, false);
  }
  for (const px of [-31, 31]) {
    partBox(group, 2.3, 1.1, 1.1, stoneDark, px, 0.55, frontZ + 8.2);
    partSphere(group, 0.85, green, px, 1.45, frontZ + 8.2, 10, 8);
  }

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz, W + 4, D + 10, 'Mersin Palace Hotel');
  buildings?.push({ x: cx, z: cz, width: W + 6, depth: D + 10, color: '#f2eee4', label: 'Mersin Palace Hotel' });
  return group;
}
