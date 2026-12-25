import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox, partCylinder, partSphere, twoSidedSign } from './common';

export function buildPier(
  scene: THREE.Scene,
  cx: number,
  startZ: number,
  length = 58,
  width = 4.6,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'corniche-pier';
  group.position.set(cx, 0, startZ);

  const deckMat = new THREE.MeshStandardMaterial({ color: 0x98724b, roughness: 0.88 });
  const deckAlt = new THREE.MeshStandardMaterial({ color: 0x86613d, roughness: 0.9 });
  const pileMat = new THREE.MeshStandardMaterial({ color: 0x5f5142, roughness: 0.94 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x273238, roughness: 0.48, metalness: 0.64 });
  const whitePaint = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x8fc6d8,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffd37a, emissiveIntensity: 0.9, roughness: 0.35 });
  const woodBench = new THREE.MeshStandardMaterial({ color: 0x9d6c3f, roughness: 0.86 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc73e32, roughness: 0.6 });

  const deckY = 0.84;
  for (let i = 0; i < Math.floor(length / 0.62); i++) {
    const plank = partBox(group, width, 0.13, 0.55, i % 3 === 0 ? deckAlt : deckMat, 0, deckY, 0.35 + i * 0.62, false);
    plank.receiveShadow = true;
  }
  for (const side of [-1, 1]) {
    partBox(group, 0.24, 0.32, length, pileMat, side * (width / 2 - 0.14), deckY - 0.13, length / 2);
    partCylinder(group, 0.13, 0.15, 3.8, pileMat, side * (width / 2 - 0.12), deckY - 1.25, 4.5, 8);
    for (let pz = 6; pz < length; pz += 7.2) {
      partCylinder(group, 0.17, 0.2, 5.4, pileMat, side * (width / 2 - 0.08), 0.0, pz, 8);
      partCylinder(group, 0.18, 0.18, 0.08, iron, side * (width / 2 - 0.08), 2.74, pz, 8);
    }
    // Continuous railings with posts
    const railTop = partCylinder(group, 0.045, 0.045, length - 6, iron, side * (width / 2 - 0.16), deckY + 1.05, 3 + (length - 6) / 2, 8);
    railTop.rotation.x = Math.PI / 2;
    const railMid = partCylinder(group, 0.028, 0.028, length - 6, iron, side * (width / 2 - 0.16), deckY + 0.56, 3 + (length - 6) / 2, 6);
    railMid.rotation.x = Math.PI / 2;
    for (let pz = 3; pz < length - 2; pz += 2.9) {
      partCylinder(group, 0.04, 0.045, 1.12, iron, side * (width / 2 - 0.16), deckY + 0.56, pz, 8);
    }
  }
  // Access ramp from promenade
  for (let i = 0; i < 4; i++) {
    const step = partBox(group, width - 0.2, 0.14, 0.56, deckAlt, 0, deckY - 0.16 - i * 0.17, -0.28 - i * 0.5);
    step.receiveShadow = true;
  }

  // Entrance arch with sign
  for (const side of [-1, 1]) {
    partCylinder(group, 0.09, 0.11, 3.0, iron, side * (width / 2 - 0.12), 2.25, 1.6, 10);
    partSphere(group, 0.14, iron, side * (width / 2 - 0.12), 3.82, 1.6, 8, 6);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(width / 2 - 0.12, 0.075, 8, 24, Math.PI), iron);
  arch.rotation.z = 0;
  arch.position.set(0, 3.7, 1.6);
  arch.castShadow = true;
  group.add(arch);
  const signTex = createSignTexture('KÜLTÜR PARK İSKELESİ', 'MERSİN • AKDENİZ', '#1d5262', '#ffffff', '#f2c14e');
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, 0.62), twoSidedSign(signTex, 0.42));
  signBoard.position.set(0, 3.42, 1.596);
  // The iron board behind it has a face on either side
  const landward = signBoard.clone();
  landward.position.z = 1.504;
  group.add(signBoard, landward);
  partBox(group, width - 0.35, 0.7, 0.08, iron, 0, 3.42, 1.55);

  // Promenade-level railings on both sides of the entrance
  partBox(group, 0.08, 1.0, 2.8, iron, -width / 2 - 0.02, 0.66, -1.2);
  partBox(group, 0.08, 1.0, 2.8, iron, width / 2 + 0.02, 0.66, -1.2);

  // End landing platform with pergola and ferry sign
  const endZ = length - 2.4;
  const platformW = width + 4.2;
  partBox(group, platformW, 0.2, 6.4, deckAlt, 0, deckY - 0.02, endZ);
  for (const side of [-1, 1]) {
    for (const pz of [endZ - 2.5, endZ + 2.2]) {
      partCylinder(group, 0.16, 0.19, 5.2, pileMat, side * (platformW / 2 - 0.35), 0.0, pz, 8);
    }
    partBox(group, 0.2, 1.05, 5.7, iron, side * (platformW / 2 - 0.2), deckY + 0.52, endZ);
    partCylinder(group, 0.08, 0.09, 2.8, whitePaint, side * 2.5, deckY + 1.45, endZ - 0.6, 8);
    partCylinder(group, 0.08, 0.09, 2.8, whitePaint, side * 2.5, deckY + 1.45, endZ + 1.9, 8);
  }
  for (const side of [-1, 1]) {
    partBox(group, 3.6, 0.14, 0.18, whitePaint, side * 1.55, deckY + 2.85, endZ - 0.6);
    partBox(group, 3.6, 0.14, 0.18, whitePaint, side * 1.55, deckY + 2.85, endZ + 1.9);
    for (let i = 0; i < 5; i++) {
      partBox(group, 0.1, 0.12, 2.5, i % 2 === 0 ? whitePaint : deckMat, side * 1.55 - 1.4 + i * 0.7, deckY + 2.94, endZ + 0.65, false).rotation.x = 0.05;
    }
  }
  partBox(group, 2.6, 0.16, 2.4, new THREE.MeshStandardMaterial({ color: 0x1d5262, roughness: 0.5 }), 0, deckY + 2.95, endZ + 0.65);
  const ferryTex = createSignTexture('MERSİN KÖRFEZ HATTI', 'KÜLTÜR PARK İSKELESİ', '#1d5262', '#ffffff', '#f2c14e');
  const ferrySign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.62), twoSidedSign(ferryTex, 0.42));
  ferrySign.position.set(0, deckY + 2.66, endZ + 0.65);
  group.add(ferrySign);

  // Ticket kiosk on landing
  partBox(group, 2.1, 2.3, 1.7, whitePaint, -2.65, deckY + 1.15, endZ + 1.2);
  partBox(group, 1.6, 1.0, 0.06, glass, -2.65, deckY + 1.6, endZ + 2.07, false);
  partBox(group, 2.5, 0.14, 2.1, red, -2.65, deckY + 2.38, endZ + 1.2);
  partBox(group, 0.08, 0.9, 1.55, glass, -1.6, deckY + 0.9, endZ + 1.2, false);
  colliders?.push({
    minX: cx - 3.8,
    maxX: cx - 1.5,
    minZ: startZ + endZ + 0.2,
    maxZ: startZ + endZ + 2.2,
    label: 'pier ticket booth',
  });

  // Benches, lamp posts and life rings
  for (const bz of [13, 27, 41]) {
    for (const side of [-1, 1]) {
      partBox(group, 0.55, 0.09, 2.2, woodBench, side * (width / 2 - 0.55), deckY + 0.51, bz);
      partBox(group, 0.12, 0.55, 2.2, woodBench, side * (width / 2 - 0.25), deckY + 0.84, bz);
      partBox(group, 0.08, 0.42, 0.16, iron, side * (width / 2 - 0.55), deckY + 0.25, bz - 0.8, false);
      partBox(group, 0.08, 0.42, 0.16, iron, side * (width / 2 - 0.55), deckY + 0.25, bz + 0.8, false);
    }
  }
  for (const lz of [9, 23, 37, endZ - 1.2]) {
    for (const side of [-1, 1]) {
      partCylinder(group, 0.045, 0.06, 2.9, iron, side * (width / 2 - 0.32), deckY + 1.45, lz, 8);
      partCylinder(group, 0.2, 0.1, 0.18, iron, side * (width / 2 - 0.32), deckY + 2.94, lz, 10);
      partSphere(group, 0.2, lampMat, side * (width / 2 - 0.32), deckY + 2.82, lz, 10, 8);
    }
  }
  for (const rz of [16.5, 34.5]) {
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 18), red);
      ring.position.set(side * (width / 2 - 0.02), deckY + 0.84, rz);
      ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      group.add(ring);
    }
  }

  // Bollards at the entrance: people walk between them, cars do not fit
  for (const x of [-width / 6, width / 6]) {
    partCylinder(group, 0.11, 0.13, 0.95, iron, x, 0.48, -2.3, 10);
    partSphere(group, 0.14, whitePaint, x, 0.98, -2.3, 8, 6);
    colliders?.push({ minX: cx + x - 0.13, maxX: cx + x + 0.13, minZ: startZ - 2.43, maxZ: startZ - 2.17, label: 'pier bollard' });
  }
  const rail = (x: number, z: number, w: number, d: number): void => {
    colliders?.push({ minX: cx + x - w / 2, maxX: cx + x + w / 2, minZ: startZ + z - d / 2, maxZ: startZ + z + d / 2, label: 'pier railing' });
  };
  for (const side of [-1, 1]) {
    rail(side * (width / 2 + 0.02), endZ / 2 - 3, 0.2, endZ - 0.4);
    rail(side * (platformW / 2 - 0.1), endZ, 0.2, 6.4);
    rail(side * (width / 2 + 1), endZ - 3.2, 2.1, 0.2);
  }
  rail(0, length + 0.8, platformW, 0.2);

  collapseByMaterial(group);
  scene.add(group);
  return group;
}
