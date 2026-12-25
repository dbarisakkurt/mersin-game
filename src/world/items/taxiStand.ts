import * as THREE from 'three';
import type { BuildingFootprint, BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, addRotatedCollider, collapseByMaterial, partBox, partCylinder, twoSidedSign } from './common';
import { buildTaxi } from './parkedCar';
import { createGlassMaterial } from './vehicleKit';

export function buildTaxiStand(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'taxi-stand';
  group.position.set(cx, 0, cz);

  const concrete = new THREE.MeshStandardMaterial({ color: 0xc5c0b2, roughness: 0.9 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4b5155, roughness: 0.95 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c11d, roughness: 0.48, metalness: 0.12 });
  const yellowDark = new THREE.MeshStandardMaterial({ color: 0xc69c12, roughness: 0.56 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.72 });
  const black = new THREE.MeshStandardMaterial({ color: 0x202427, roughness: 0.76 });
  const glass = createGlassMaterial(0x203b4a);
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a676d, roughness: 0.4, metalness: 0.66 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1b4f80, roughness: 0.58 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x2d6d8a, roughness: 0.5, metalness: 0.22 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.86 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf4f7ff, emissive: 0xe1efff, emissiveIntensity: 0.9, roughness: 0.3 });
  const signCyan = new THREE.MeshStandardMaterial({ color: 0xf4e64a, roughness: 0.45 });

  const W = 17;
  const D = 9;
  partBox(group, W + 13, 0.15, D + 11, asphalt, 0, 0.08, 3.5, false);
  partBox(group, W + 9, 0.17, D + 3.5, concrete, 0, 0.1, 0, false);
  // Bay markings and stoppers
  for (let bay = 0; bay < 4; bay++) {
    const bx = -7.3 + bay * 4.9;
    partBox(group, 0.16, 0.025, 8.3, white, bx, 0.18, 7.4, false);
    partBox(group, 0.85, 0.15, 0.32, yellowDark, bx + 2.2, 0.23, 9.3, false);
    partBox(group, 0.85, 0.15, 0.32, yellowDark, bx + 1.35, 0.23, 9.3, false);
  }
  partBox(group, 19.6, 0.025, 0.16, white, 1.5, 0.18, 11.55, false);
  // Stand canopy / office structure
  const standX = -7.8;
  partBox(group, 9.5, 0.28, 5.4, roof, standX, 3.22, 0.2);
  partBox(group, 9.9, 0.22, 0.25, blue, standX, 3.05, 2.88, false);
  partBox(group, 9.5, 0.18, 5.3, trimWhite(white), standX, 3.42, 0.2, false);
  for (const px of [-4.2, 4.2]) {
    for (const pz of [-2.1, 2.1]) {
      partCylinder(group, 0.13, 0.16, 3.1, steel, standX + px, 1.7, 0.2 + pz, 10);
    }
  }
  // Back glass wall + desk booth
  partBox(group, 7.6, 2.5, 0.1, glass, standX, 1.78, -2.35, false);
  for (let i = 0; i < 3; i++) partBox(group, 0.12, 2.55, 0.18, steel, standX - 3.2 + i * 3.2, 1.78, -2.35, false);
  partBox(group, 2.3, 1.15, 1.15, white, standX - 2.8, 0.78, -1.5);
  partBox(group, 2.45, 0.12, 1.35, blue, standX - 2.8, 1.4, -1.5, false);
  partBox(group, 0.85, 0.62, 0.08, black, standX - 2.8, 1.0, -0.88, false);
  partBox(group, 0.65, 0.42, 0.04, signCyan, standX - 2.8, 1.02, -0.83, false);
  // Waiting bench, timetables, bin, call point, tactile strip
  for (const [bx, bz, rot] of [[-1.0, 1.3, 0], [2.8, 1.3, 0], [6.4, 0.9, Math.PI / 2]] as const) {
    partBox(group, 2.6, 0.12, 0.58, wood, bx, 0.55, bz).rotation.y = rot;
    partBox(group, 2.6, 0.62, 0.1, wood, bx, 0.95, bz - 0.28).rotation.y = rot;
    for (const side of [-1, 1]) partBox(group, 0.12, 0.56, 0.48, steel, bx + side * 1.05, 0.34, bz).rotation.y = rot;
  }
  partBox(group, 1.1, 1.75, 0.12, blue, 5.2, 1.5, 2.5);
  for (let i = 0; i < 6; i++) partBox(group, 0.86, 0.055, 0.03, white, 5.2, 2.15 - i * 0.22, 2.58, false);
  partBox(group, 0.7, 1.85, 0.56, steel, 4.0, 0.98, 3.4);
  partBox(group, 0.8, 0.12, 0.68, blue, 4.0, 1.96, 3.4);
  partBox(group, 0.62, 1.25, 0.08, blue, 8.8, 2.25, 1.6);
  partBox(group, 0.92, 0.24, 0.12, black, 8.8, 1.3, 1.65, false);
  partBox(group, 1.0, 0.12, 0.7, yellow, 8.8, 0.42, 2.25, false);
  partBox(group, 4.6, 0.04, 0.55, yellow, 0.2, 0.195, 3.05, false);
  // Stand totem/sign on roof and pole
  const signTex = createSignTexture('TAKSİ DURAĞI', 'MERSİN • 7/24', '#f0c11d', '#1b2329', '#1b4f80');
  const roofSign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.25), twoSidedSign(signTex, 0.4));
  roofSign.position.set(standX, 4.18, 2.92);
  group.add(roofSign);
  partBox(group, 7.9, 1.5, 0.32, blue, standX, 4.18, 2.75);
  for (const px of [-3.2, 0, 3.2]) partBox(group, 0.12, 0.75, 0.12, steel, standX + px, 3.68, 2.75, false);
  partCylinder(group, 0.11, 0.14, 5.4, steel, 10.2, 2.8, 2.98, 10);
  const poleSignTex = createSignTexture('TAKSİ', 'DURAK', '#f0c11d', '#1b2329', '#1b4f80');
  const poleSign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.9), twoSidedSign(poleSignTex, 0.42));
  poleSign.position.set(10.2, 5.2, 3.24);
  group.add(poleSign);
  partBox(group, 2.4, 2.08, 0.12, blue, 10.2, 5.2, 3.16);
  // Small barrel/ticket kiosk + LED roof lights
  partCylinder(group, 0.36, 0.4, 1.0, blue, 8.4, 0.62, -1.7, 12);
  for (const px of [-2.6, 0.1, 2.8]) partBox(group, 1.35, 0.06, 0.28, lamp, standX + px, 3.56, 2.55, false);
  collapseByMaterial(group);
  buildTaxi(group, -4.9, 6.1, 0, undefined, '33 M 07');
  buildTaxi(group, 4.9, 6.3, 0, undefined, '33 T 142');
  scene.add(group);
  addBoxCollider(colliders, cx, cz + 1, W + 7, D + 2.5, 'Taxi Durağı');
  addRotatedCollider(colliders, cx - 4.9, cz + 6.1, 4.5, 1.95, 0, 'taxi 1');
  addRotatedCollider(colliders, cx + 4.9, cz + 6.3, 4.45, 1.95, 0, 'taxi 2');
  buildings?.push({ x: cx, z: cz + 1, width: W + 8, depth: D + 4, color: '#f0c11d', label: 'Taxi Durağı' });
  return group;
}

let taxiWhite: THREE.MeshStandardMaterial | undefined;
function trimWhite(_base: THREE.Material): THREE.MeshStandardMaterial {
  if (!taxiWhite) taxiWhite = new THREE.MeshStandardMaterial({ color: 0xf2efe5, roughness: 0.76 });
  return taxiWhite;
}
