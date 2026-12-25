import * as THREE from 'three';
import type { BuildingFootprint, BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partSphere, twoSidedSign } from './common';

export function buildStadium(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mersin-stadium';
  group.position.set(cx, 0, cz);

  const concrete = new THREE.MeshStandardMaterial({ color: 0xcfc8b6, roughness: 0.88 });
  const concreteDark = new THREE.MeshStandardMaterial({ color: 0x999487, roughness: 0.92 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc5322b, roughness: 0.58 });
  const darkRed = new THREE.MeshStandardMaterial({ color: 0x94221e, roughness: 0.62 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f0e7, roughness: 0.7 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3d8c40, roughness: 0.94 });
  const greenAlt = new THREE.MeshStandardMaterial({ color: 0x4a9a4c, roughness: 0.94 });
  const track = new THREE.MeshStandardMaterial({ color: 0xb8573c, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5c686e, roughness: 0.42, metalness: 0.65 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x24414e, roughness: 0.12, metalness: 0.5 });
  const seatBlue = new THREE.MeshStandardMaterial({ color: 0x1f5f93, roughness: 0.7 });
  const seatWhite = new THREE.MeshStandardMaterial({ color: 0xe8e5dc, roughness: 0.72 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xeef7ff, emissive: 0xd6eaff, emissiveIntensity: 1.1, roughness: 0.32 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.68, metalness: 0.12 });
  const flagRed = new THREE.MeshStandardMaterial({ color: 0xd22f2f, roughness: 0.72, side: THREE.DoubleSide });
  const flagWhite = new THREE.MeshStandardMaterial({ color: 0xf3f0e7, roughness: 0.72, side: THREE.DoubleSide });

  const W = 88;
  const D = 62;
  const baseH = 0.35;
  partBox(group, W + 10, baseH, D + 8, concrete, 0, baseH / 2, 0, false);
  // Running track + football pitch
  const trackGeo = new THREE.RingGeometry(24, 33, 48);
  const trackMesh = new THREE.Mesh(trackGeo, track);
  trackMesh.rotation.x = -Math.PI / 2;
  trackMesh.position.y = baseH + 0.02;
  trackMesh.receiveShadow = true;
  group.add(trackMesh);
  const trackOuter = new THREE.Mesh(new THREE.RingGeometry(33, 34.2, 48), white);
  trackOuter.rotation.x = -Math.PI / 2;
  trackOuter.position.y = baseH + 0.022;
  group.add(trackOuter);
  partBox(group, 56, 0.12, 35, green, 0, baseH + 0.045, 0, false);
  for (let i = 0; i < 6; i++) {
    partBox(group, 56 / 6, 0.015, 35, i % 2 === 0 ? greenAlt : green, -28 + (i + 0.5) * (56 / 6), baseH + 0.115, 0, false);
  }
  // Pitch markings
  for (const lz of [-17.5, 17.5]) partBox(group, 56, 0.02, 0.16, white, 0, baseH + 0.135, lz, false);
  for (const lx of [-28, 28]) partBox(group, 0.16, 0.02, 35, white, lx, baseH + 0.135, 0, false);
  partBox(group, 0.16, 0.02, 35, white, 0, baseH + 0.135, 0, false);
  const centreCircle = new THREE.Mesh(new THREE.RingGeometry(5.4, 5.55, 36), white);
  centreCircle.rotation.x = -Math.PI / 2;
  centreCircle.position.y = baseH + 0.14;
  group.add(centreCircle);
  for (const side of [-1, 1]) {
    partBox(group, 13.5, 0.02, 0.15, white, side * 21.2, baseH + 0.135, -11.5, false);
    partBox(group, 13.5, 0.02, 0.15, white, side * 21.2, baseH + 0.135, 11.5, false);
    partBox(group, 0.15, 0.02, 23.15, white, side * 14.45, baseH + 0.135, 0, false);
    partBox(group, 5.5, 0.02, 0.15, white, side * 25.2, baseH + 0.135, -5.5, false);
    partBox(group, 5.5, 0.02, 0.15, white, side * 25.2, baseH + 0.135, 5.5, false);
    partBox(group, 0.15, 0.02, 11.15, white, side * 22.45, baseH + 0.135, 0, false);
    // Goal frames, standing on the goal line
    for (const gz of [-4.8, 4.8]) {
      partCylinder(group, 0.1, 0.1, 3.2, white, side * 28.1, 1.6, gz, 8);
    }
    partCylinder(group, 0.1, 0.1, 9.6, white, side * 28.1, 3.2, 0, 8).rotation.x = Math.PI / 2;
    partBox(group, 0.06, 3.1, 9.4, new THREE.MeshStandardMaterial({ color: 0xdfe7e8, roughness: 0.9, transparent: true, opacity: 0.28 }), side * 29.5, 1.6, 0, false);
  }

  // Stands: four stepped tiers with seats, facade and cantilever roof
  const standDepth = 12.5;
  /** The stands end inside the outer wall, so their colours never share its surface. */
  const wallInset = 1.4;
  const buildStand = (side: 1 | -1, alongX: boolean): void => {
    const span = alongX ? W - 12 : D - 7;
    const dist = alongX ? D / 2 - standDepth / 2 : W / 2 - standDepth / 2;
    const x = alongX ? 0 : side * dist;
    const z = alongX ? side * dist : 0;
    for (let tier = 0; tier < 6; tier++) {
      const tierY = baseH + 0.82 + tier * 1.16;
      const tierInset = tier * 1.15;
      const tierDepth = standDepth - tierInset - wallInset;
      const tierShift = (tierInset - wallInset) / 2;
      const material = tier % 3 === 0 ? red : tier % 3 === 1 ? white : seatBlue;
      if (alongX) {
        partBox(group, span, 1.15, tierDepth, material, x, tierY, z + side * tierShift);
        partBox(group, span, 0.08, 0.68, seatWhite, x, tierY + 0.59, z - side * (standDepth / 2 - tierInset - 0.55));
      } else {
        partBox(group, tierDepth, 1.15, span, material, x + side * tierShift, tierY, z);
        partBox(group, 0.68, 0.08, span, seatWhite, x - side * (standDepth / 2 - tierInset - 0.55), tierY + 0.59, z);
      }
    }
    const backH = 14.2;
    if (alongX) {
      partBox(group, W - 3, backH, 1.5, concrete, x, backH / 2 + baseH, side * (D / 2 - 0.75));
      partBox(group, W - 3, 1.3, 1.8, red, x, backH + 0.4, side * (D / 2 - 0.75));
      // Roof canopy
      const roofSlab = partBox(group, span + 7, 0.42, standDepth + 3.5, roof, x, 15.9, side * (D / 2 - standDepth / 2 - 0.2));
      roofSlab.rotation.x = -side * 0.12;
      partBox(group, span + 7, 0.28, 0.4, red, x, 15.65, side * (D / 2 - standDepth - 1.2), false);
      for (let px = -span / 2; px <= span / 2; px += 11) {
        partCylinder(group, 0.2, 0.24, 14.7, steel, px, 8.2, side * (D / 2 - 0.85), 10);
        partBox(group, 0.26, 0.26, standDepth + 1.2, steel, px, 15.5, side * (D / 2 - standDepth / 2 - 0.2), false).rotation.x = -side * 0.12;
      }
      // Exterior glazing / gates
      for (let gx = -span / 2 + 8; gx < span / 2; gx += 15) {
        partBox(group, 4.6, 3.4, 0.08, glass, gx, 2.0, side * (D / 2 + 0.04), false);
        partBox(group, 5.2, 0.25, 0.16, white, gx, 3.8, side * (D / 2 + 0.12), false);
      }
    } else {
      partBox(group, 1.5, backH, D, concrete, side * (W / 2 - 0.75), backH / 2 + baseH, z);
      partBox(group, 1.8, 1.3, D + 0.3, red, side * (W / 2 - 0.75), backH + 0.4, z);
      const roofSlab = partBox(group, standDepth + 3.5, 0.42, span + 7, roof, side * (W / 2 - standDepth / 2 - 0.2), 15.9, z);
      roofSlab.rotation.z = side * 0.12;
      partBox(group, 0.4, 0.28, span + 7, red, side * (W / 2 - standDepth - 1.2), 15.65, z, false);
      for (let pz = -span / 2; pz <= span / 2; pz += 11) {
        partCylinder(group, 0.2, 0.24, 14.7, steel, side * (W / 2 - 0.85), 8.2, pz, 10);
        partBox(group, standDepth + 1.2, 0.26, 0.26, steel, side * (W / 2 - standDepth / 2 - 0.2), 15.5, pz, false).rotation.z = side * 0.12;
      }
      for (let gz = -span / 2 + 8; gz < span / 2; gz += 12) {
        partBox(group, 0.08, 3.4, 4.2, glass, side * (W / 2 + 0.04), 2.0, gz, false);
        partBox(group, 0.16, 0.25, 4.8, white, side * (W / 2 + 0.12), 3.8, gz, false);
      }
    }
  };
  buildStand(1, true);
  buildStand(-1, true);
  buildStand(1, false);
  buildStand(-1, false);

  // Outer walls: upright fins in the club colours, well clear of the concrete
  const navy = new THREE.MeshStandardMaterial({ color: 0x1b3a6b, roughness: 0.6 });
  const finY = baseH + 9.3;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      const x = -W / 2 + 2.3 + i * 3.09;
      if (side > 0 && Math.abs(x) < 13) continue; // entrance sign
      partBox(group, 1.1, 8.2, 0.4, i % 2 ? red : navy, x, finY, side * (D / 2 + 0.2));
    }
    for (let i = 0; i < 20; i++) {
      partBox(group, 0.4, 8.2, 1.1, i % 2 ? red : navy, side * (W / 2 + 0.2), finY, -D / 2 + 1.7 + i * 3.09);
    }
    partBox(group, W + 0.8, 0.35, 0.6, white, 0, finY - 4.3, side * (D / 2 + 0.3), false);
    partBox(group, 0.6, 0.35, D + 0.8, white, side * (W / 2 + 0.3), finY - 4.3, 0, false);
  }

  // Corner floodlight towers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partCylinder(group, 0.36, 0.55, 26, steel, sx * (W / 2 + 1.5), 13, sz * (D / 2 + 0.5), 12);
      partCylinder(group, 0.65, 0.8, 0.8, concreteDark, sx * (W / 2 + 1.5), 0.4, sz * (D / 2 + 0.5), 12);
      partBox(group, 6.4, 3.9, 0.6, steel, sx * (W / 2 + 1.5), 26.5, sz * (D / 2 + 0.5));
      for (let col = 0; col < 5; col++) {
        for (let row = 0; row < 3; row++) {
          partBox(group, 0.82, 0.7, 0.22, lamp, sx * (W / 2 + 1.5) - 2.4 + col * 1.2, 25.5 + row * 1.0, sz * (D / 2 + 0.5) + sz * 0.42, false);
        }
      }
    }
  }
  // Main entrance canopy & sign on south side
  partBox(group, 25, 0.45, 7, roof, 0, 7.8, D / 2 + 3.2);
  for (const px of [-10, -3.3, 3.3, 10]) {
    partCylinder(group, 0.24, 0.28, 7.5, white, px, 3.75, D / 2 + 5.5, 10);
  }
  const signTex = createSignTexture('MERSİN TEVFİK SIRRI GÜR STADI', 'KENT ARENASI • 33 MERSİN', '#c5322b', '#ffffff', '#f2c14e');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(21, 2.5), twoSidedSign(signTex, 0.4));
  sign.position.set(0, 11.7, D / 2 + 0.92);
  group.add(sign);
  partBox(group, 22, 2.9, 0.36, white, 0, 11.7, D / 2 + 0.65);
  // Flagpoles at entrance
  for (const fx of [-15.5, -13.5, 13.5, 15.5]) {
    partCylinder(group, 0.07, 0.09, 12.5, white, fx, 6.25, D / 2 + 7.4, 8);
    partBox(group, 2.2, 1.35, 0.03, fx < 0 ? flagRed : flagWhite, fx + (fx < 0 ? 1.15 : -1.15), 11.3, D / 2 + 7.4, false).rotation.y = Math.PI / 2;
  }
  // Scoreboard on north stand
  partBox(group, 14, 4.6, 0.5, concreteDark, 0, 21.5, -D / 2 + 0.5);
  const boardTex = createSignTexture('MERSİN 2 - 1 AKDENİZ', 'TEVFİK SIRRI GÜR STADI • 90:00', '#17232b', '#ffd25a', '#c5322b');
  const board = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 3.4), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.35, emissive: 0x241a00, emissiveIntensity: 0.35 }));
  board.position.set(0, 21.5, -D / 2 + 0.78);
  group.add(board);
  for (const sx of [-4.2, 4.2]) partCylinder(group, 0.18, 0.22, 5.2, steel, sx, 17.5, -D / 2 + 0.6, 8);
  // Exterior plaza paving + bollards
  partBox(group, W + 18, 0.16, 7, concreteDark, 0, 0.08, D / 2 + 8, false);
  for (let bx = -W / 2 - 6; bx <= W / 2 + 6; bx += 9) {
    partCylinder(group, 0.2, 0.25, 0.9, steel, bx, 0.45, D / 2 + 11.8, 8);
  }

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz, W + 8, D + 6, 'Mersin Tevfik Sırrı Gür Stadı');
  buildings?.push({ x: cx, z: cz, width: W, depth: D, color: '#c5322b', label: 'Mersin Tevfik Sırrı Gür Stadı' });
  return group;
}
