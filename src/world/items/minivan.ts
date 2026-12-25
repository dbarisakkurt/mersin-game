import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox } from './common';
import {
  addAxles,
  addHeadLights,
  addLicensePlate,
  addTailLights,
  addVehicleCollider,
  createGlassMaterial,
  createWheelMaterials,
} from './vehicleKit';

export function buildMinivan(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  plate = '33 MRS 42'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mersin-minivan';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const white = new THREE.MeshStandardMaterial({ color: 0xf1efe6, roughness: 0.38, metalness: 0.18 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x207c8f, roughness: 0.42, metalness: 0.18 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c23a, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x252b30, roughness: 0.48, metalness: 0.42 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9ba3a7, roughness: 0.32, metalness: 0.74 });
  const glass = createGlassMaterial(0x19333f);
  const tire = createWheelMaterials();
  const head = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe3a0, emissiveIntensity: 0.8, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc93030, emissive: 0xa62020, emissiveIntensity: 0.7, roughness: 0.4 });
  const roofSign = new THREE.MeshStandardMaterial({ color: 0xf2c43d, emissive: 0x7a5a10, emissiveIntensity: 0.35, roughness: 0.5 });

  const length = 4.85;
  const width = 1.92;
  const halfL = length / 2;
  partBox(group, length, 0.52, width, white, 0, 0.78, 0);
  partBox(group, length - 0.18, 0.18, width + 0.03, teal, 0, 0.56, 0, false);
  partBox(group, length - 0.2, 0.16, width + 0.035, yellow, 0, 0.86, 0, false);
  // Van upper body with short sloped bonnet
  partBox(group, 3.9, 1.18, width - 0.08, white, -0.28, 1.56, 0);
  partBox(group, 0.95, 0.56, width - 0.12, white, 1.88, 1.24, 0);
  const bonnet = partBox(group, 0.72, 0.13, width - 0.12, white, 2.2, 1.5, 0, false);
  bonnet.rotation.z = -0.13;
  const sideWindows: Array<[number, number]> = [[1.35, 0.78], [0.42, 0.78], [-0.42, 0.78], [-1.28, 0.78], [-2.0, 0.68]];
  for (const side of [-1, 1]) {
    for (const [wx, ww] of sideWindows) {
      const win = partBox(group, ww, 0.58, 0.05, glass, wx, 1.72, side * (width / 2 - 0.025), false);
      win.castShadow = false;
      if (wx < 0.9) partBox(group, ww + 0.06, 0.06, 0.06, dark, wx, 1.42, side * (width / 2 - 0.01), false);
    }
    partBox(group, 0.09, 0.62, 0.085, white, -0.02, 1.72, side * (width / 2 - 0.01), false);
    partBox(group, 0.09, 0.62, 0.085, white, -1.68, 1.72, side * (width / 2 - 0.01), false);
  }
  partBox(group, 0.08, 0.6, width - 0.22, glass, 1.66, 1.8, 0, false);
  partBox(group, 0.07, 0.55, width - 0.3, glass, -2.24, 1.72, 0, false);
  // Sliding door rail and handle
  for (const side of [-1, 1]) {
    partBox(group, 1.55, 0.045, 0.05, dark, -0.85, 1.38, side * (width / 2 + 0.01), false);
    partBox(group, 0.22, 0.06, 0.05, dark, -0.52, 1.3, side * (width / 2 + 0.025), false);
  }
  // Roof rack, AC, roof sign
  for (const side of [-1, 1]) {
    partBox(group, 2.7, 0.055, 0.055, steel, -0.35, 2.25, side * 0.72, false);
  }
  for (const rx of [-1.55, -0.35, 0.85]) partBox(group, 0.06, 0.08, 1.5, steel, rx, 2.25, 0, false);
  partBox(group, 1.2, 0.18, 1.25, white, -0.9, 2.22, 0, false);
  partBox(group, 0.72, 0.24, 0.24, roofSign, 0.3, 2.26, 0);
  partBox(group, 0.09, 0.1, 0.65, dark, 0.3, 2.1, 0, false);
  // Bumpers, lights, mirrors, grille
  partBox(group, 0.22, 0.28, width + 0.05, dark, halfL + 0.04, 0.58, 0);
  partBox(group, 0.22, 0.25, width + 0.05, dark, -halfL - 0.04, 0.58, 0);
  partBox(group, 0.06, 0.28, 0.76, dark, halfL + 0.115, 0.92, 0, false);
  for (let i = 0; i < 4; i++) partBox(group, 0.05, 0.035, 0.65, steel, halfL + 0.155, 0.82 + i * 0.07, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.16, 0.17, 0.34, head, halfL - 0.025, 1.04, side * 0.66, false);
    partBox(group, 0.05, 0.42, 0.18, tail, -halfL - 0.025, 1.1, side * 0.82, false);
    partBox(group, 0.26, 0.22, 0.09, dark, 1.55, 1.64, side * 1.05);
    partBox(group, 0.08, 0.16, 0.08, dark, 1.66, 1.6, side * 0.96, false);
  }
  for (const wx of [-1.55, -0.78, -0.01, 0.76]) partBox(group, 0.05, 0.58, 1.7, tire.tire, wx, 1.72, 0, false);
  partBox(group, 0.55, 0.14, 1.75, dark, -2.02, 1.28, 0, false);
  for (let i = 0; i < 4; i++) partBox(group, 0.4, 0.07, 0.36, tire.tire, -1.86 - (i % 2) * 0.5, 0.71, -0.55 + Math.floor(i / 2) * 1.1, false);

  addAxles(group, 2.92, 0.86, 0.36, 0.24, tire);
  addHeadLights(group, halfL + 0.01, 0.66, 1.04, head, 0.32, 0.16);
  addTailLights(group, halfL + 0.02, 0.82, 1.1, tail, 0.18, 0.4);
  addLicensePlate(group, halfL + 0.16, 0.62, 0, Math.PI / 2, plate);
  addLicensePlate(group, -halfL - 0.16, 0.68, 0, -Math.PI / 2, plate);

  const signTex = createSignTexture('MERSİN DOLMUŞ', 'KENT İÇİ • 24 SAAT', '#207c8f', '#ffffff', '#f0c23a');
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.34), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 }));
    sign.position.set(-0.28, 1.26, side * (width / 2 + 0.055));
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sign);
  }

  collapseByMaterial(group);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 5.3, 2.15, rotY, 'minivan', { plate, vehicle: 'minivan' });
  return group;
}
