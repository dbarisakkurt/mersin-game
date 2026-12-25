import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox, partCylinder } from './common';
import { emergencyBlue, emergencyRed } from './emergencyLights';
import {
  addHeadLights,
  addLicensePlate,
  addTailLights,
  addVehicleCollider,
  createGlassMaterial,
  createWheelMaterials,
  addWheel,
} from './vehicleKit';

export function buildFireCar(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fire-truck';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const red = new THREE.MeshStandardMaterial({ color: 0xc62f28, roughness: 0.43, metalness: 0.2 });
  const darkRed = new THREE.MeshStandardMaterial({ color: 0x94211d, roughness: 0.5, metalness: 0.22 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf0eee6, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x242b30, roughness: 0.5, metalness: 0.42 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9da5a9, roughness: 0.32, metalness: 0.76 });
  const brightSteel = new THREE.MeshStandardMaterial({ color: 0xc7ced1, roughness: 0.22, metalness: 0.86 });
  const glass = createGlassMaterial(0x19323f);
  const tire = createWheelMaterials();
  const head = new THREE.MeshStandardMaterial({ color: 0xfff5da, emissive: 0xffe4a8, emissiveIntensity: 0.9, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xd13030, emissive: 0xa82020, emissiveIntensity: 0.8, roughness: 0.4 });
  const redLight = emergencyRed;
  const blueLight = emergencyBlue;
  const amber = new THREE.MeshStandardMaterial({ color: 0xf1a42d, emissive: 0xdd8818, emissiveIntensity: 0.8, roughness: 0.4 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c43d, roughness: 0.55 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0xcfc5a9, roughness: 0.86 });

  const length = 8.35;
  const width = 2.48;
  const halfL = length / 2;
  partBox(group, length, 0.3, width - 0.12, dark, 0, 0.87, 0);
  // Cab front
  partBox(group, 2.05, 2.2, width, red, 3.02, 1.95, 0);
  partBox(group, 2.05, 0.5, width + 0.02, white, 3.02, 1.06, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 1.05, 0.72, 0.06, glass, 3.2, 2.46, side * (width / 2 + 0.01), false);
    partBox(group, 0.37, 0.16, 0.12, white, 2.9, 3.02, side * (width / 2 + 0.03), false);
    partBox(group, 0.22, 0.34, 0.14, dark, 4.05, 2.38, side * 1.36);
    partBox(group, 0.08, 0.54, 0.08, dark, 3.96, 2.26, side * 1.2, false);
    partBox(group, 0.4, 0.12, 0.08, white, 3.2, 1.7, side * (width / 2 + 0.02), false);
  }
  partBox(group, 0.08, 1.05, width - 0.3, glass, 4.05, 2.25, 0, false);
  partBox(group, 0.28, 0.55, width + 0.02, dark, 4.16, 1.02, 0);
  for (let i = 0; i < 5; i++) partBox(group, 0.05, 0.46, 0.36, steel, 4.31, 1.12, -0.88 + i * 0.44, false);
  partBox(group, 0.92, 0.1, 1.45, white, 3.0, 3.09, 0);
  for (const side of [-1, 1]) partBox(group, 0.28, 0.16, 0.58, side < 0 ? redLight : blueLight, 2.85, 3.22, side * 0.39, false);
  partCylinder(group, 0.045, 0.045, 1.45, dark, 2.85, 3.2, 0, 8).rotation.x = Math.PI / 2;
  // Equipment body
  partBox(group, 4.75, 2.42, width, red, -1.26, 2.06, 0);
  partBox(group, 4.78, 0.22, width + 0.03, white, -1.26, 2.34, 0, false);
  for (const side of [-1, 1]) {
    for (const dx of [-2.8, -1.55, -0.3, 0.95]) {
      partBox(group, 1.05, 1.2, 0.06, darkRed, dx, 1.84, side * (width / 2 + 0.03), false);
      partBox(group, 0.95, 1.1, 0.07, steel, dx, 1.84, side * (width / 2 + 0.045), false);
      partBox(group, 0.24, 0.055, 0.08, dark, dx + 0.3, 1.94, side * (width / 2 + 0.09), false);
      partBox(group, 1.0, 0.06, 0.08, dark, dx, 1.32, side * (width / 2 + 0.09), false);
      for (let i = 0; i < 4; i++) partBox(group, 0.86, 0.03, 0.08, steel, dx, 1.44 + i * 0.22, side * (width / 2 + 0.09), false);
    }
    partBox(group, 4.75, 0.2, 0.08, steel, -1.26, 1.05, side * (width / 2 + 0.02), false);
    // Hose reels / trays
    partCylinder(group, 0.38, 0.38, 0.22, hoseMat, 0.4, 1.26, side * (width / 2 + 0.24), 14).rotation.x = Math.PI / 2;
    partCylinder(group, 0.1, 0.1, 0.26, dark, 0.4, 1.26, side * (width / 2 + 0.24), 10).rotation.x = Math.PI / 2;
    partBox(group, 0.34, 0.78, 0.24, dark, -2.15, 1.1, side * (width / 2 + 0.14), false);
    partBox(group, 0.22, 0.3, 0.08, amber, -2.15, 1.32, side * (width / 2 + 0.28), false);
    // Rear step platforms / tool racks
    partBox(group, 0.95, 0.07, 0.42, steel, -2.9, 0.65, side * 1.12, false);
    partBox(group, 0.08, 0.46, 0.08, steel, -3.36, 0.87, side * 1.12);
  }
  // Top water monitor + pump panel + rear
  partBox(group, 3.9, 0.2, 1.55, white, -1.36, 3.35, 0);
  partCylinder(group, 0.19, 0.22, 0.42, dark, -1.4, 3.62, 0, 12);
  const monitor = partCylinder(group, 0.1, 0.13, 1.35, steel, -1.15, 3.92, 0, 12);
  monitor.rotation.z = -1.08;
  partCylinder(group, 0.14, 0.12, 0.32, dark, -0.6, 4.2, 0, 12).rotation.z = -1.08;
  partCylinder(group, 0.14, 0.11, 0.26, dark, -0.43, 4.27, 0, 12).rotation.z = -1.08;
  for (const side of [-1, 1]) {
    partBox(group, 0.9, 0.09, 0.09, steel, -1.4, 3.48, side * 0.74);
    partBox(group, 0.08, 0.35, 0.08, steel, -1.85, 3.32, side * 0.74);
    partBox(group, 0.08, 0.35, 0.08, steel, -0.95, 3.32, side * 0.74);
  }
  // Ladder laid along roof, extending past rear
  for (const side of [-1, 1]) {
    const rail = partBox(group, 7.0, 0.1, 0.08, brightSteel, -1.7, 3.77, side * 0.52);
    rail.rotation.z = -0.055;
    partBox(group, 6.95, 0.055, 0.055, white, -1.7, 3.8, side * 0.52).rotation.z = -0.055;
  }
  for (let i = 0; i < 17; i++) {
    partBox(group, 0.075, 0.06, 1.05, brightSteel, -4.7 + i * 0.4, 3.37 + i * 0.024, 0, false).rotation.z = -0.055;
  }
  // Rear panel, chevrons, tail lights, bumper
  partBox(group, 0.08, 2.3, width - 0.2, red, -3.66, 2.04, 0);
  for (let i = 0; i < 6; i++) {
    partBox(group, 0.045, 0.34, 0.34, i % 2 === 0 ? yellow : red, -3.715, 1.54, -0.94 + i * 0.37, false).rotation.x = i % 2 === 0 ? 0.35 : -0.35;
  }
  partBox(group, 0.18, 0.045, width - 0.4, white, -3.71, 2.68, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.06, 0.24, 0.46, tail, -3.7, 1.16, side * 0.9, false);
    partBox(group, 0.06, 0.14, 0.22, amber, -3.7, 1.46, side * 1.04, false);
  }
  partBox(group, 0.28, 0.28, width + 0.02, dark, -3.77, 0.78, 0);
  partBox(group, 0.08, 0.1, 0.26, dark, -0.96, 3.68, 0, false);
  // Side sign
  const signTex = createSignTexture('MERSİN İTFAİYE', '112 • YANGIN VE KURTARMA', '#c62f28', '#ffffff', '#f2c43d');
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.56), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 }));
    sign.position.set(-1.25, 2.67, side * (width / 2 + 0.065));
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sign);
  }

  const wheels: Array<[number, number]> = [[-2.55, 1.08], [0.35, 1.08], [2.94, 1.08]];
  for (const [wx, wz] of wheels) {
    for (const side of [-1, 1]) addWheel(group, wx, side * wz, 0.54, 0.34, tire);
  }
  addHeadLights(group, halfL + 0.02, 0.86, 1.14, head, 0.34, 0.2);
  addTailLights(group, 3.7, 0.9, 1.16, tail, 0.24, 0.3);
  addLicensePlate(group, halfL + 0.28, 0.88, 0, Math.PI / 2, '33 İTF 112');
  addLicensePlate(group, -3.84, 0.9, 0, -Math.PI / 2, '33 İTF 112');

  collapseByMaterial(group);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 9.1, 2.8, rotY, 'fire truck', { plate: '33 MRS 110', vehicle: 'fireTruck' });
  return group;
}
