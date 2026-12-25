import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox, partCylinder } from './common';
import {
  addAxles,
  addHeadLights,
  addLicensePlate,
  addTailLights,
  addVehicleCollider,
  createGlassMaterial,
  createWheelMaterials,
} from './vehicleKit';

export function buildGarbageTruck(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'garbage-truck';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const white = new THREE.MeshStandardMaterial({ color: 0xf0eee6, roughness: 0.55 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1f6c3a, roughness: 0.52, metalness: 0.12 });
  const darkGreen = new THREE.MeshStandardMaterial({ color: 0x144827, roughness: 0.58, metalness: 0.15 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe37822, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a3034, roughness: 0.5, metalness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9ba4a8, roughness: 0.36, metalness: 0.7 });
  const glass = createGlassMaterial(0x1b3340);
  const tire = createWheelMaterials();
  const head = new THREE.MeshStandardMaterial({ color: 0xfff4d4, emissive: 0xffe3a0, emissiveIntensity: 0.9, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc52e2e, emissive: 0xa51f1f, emissiveIntensity: 0.7, roughness: 0.4 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff9b1a, emissiveIntensity: 1.4, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc73a2f, roughness: 0.55 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c23c, roughness: 0.6 });

  const chassisY = 0.86;
  partBox(group, 7.4, 0.28, 1.85, dark, 0, chassisY, 0);
  // Cab
  partBox(group, 1.95, 2.25, 2.42, white, 3.15, 1.92, 0);
  partBox(group, 1.95, 0.42, 2.44, green, 3.15, 1.06, 0);
  partBox(group, 1.65, 0.72, 2.37, glass, 3.34, 2.42, 0, false);
  partBox(group, 0.06, 1.05, 2.0, glass, 4.15, 2.12, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.9, 0.72, 0.05, glass, 3.14, 2.35, side * 1.215, false);
    partBox(group, 0.06, 0.9, 0.2, dark, 3.92, 1.98, side * 1.38, false);
    partBox(group, 0.24, 0.32, 0.12, dark, 4.42, 2.14, side * 1.28);
  }
  partBox(group, 2.05, 0.25, 2.5, green, 3.1, 3.05, 0);
  for (let i = 0; i < 4; i++) partBox(group, 0.06, 0.16, 2.2, darkGreen, 2.5 + i * 0.35, 2.82, 0, false);
  partBox(group, 0.22, 0.62, 1.35, dark, 4.16, 1.12, 0);
  partBox(group, 0.5, 0.3, 2.46, dark, 4.2, 0.6, 0);

  // Compactor body with ribs, top hatch and rear hopper
  partBox(group, 5.05, 2.45, 2.44, white, -0.55, 2.0, 0);
  partBox(group, 5.08, 0.85, 2.46, green, -0.55, 2.85, 0);
  partBox(group, 5.05, 0.42, 2.46, green, -0.55, 0.98, 0);
  const stripe = partBox(group, 5.06, 0.26, 2.47, orange, -0.55, 2.43, 0);
  stripe.castShadow = false;
  for (const rx of [-2.75, -1.75, -0.75, 0.25, 1.25]) {
    for (const side of [-1, 1]) {
      partBox(group, 0.12, 2.08, 0.05, darkGreen, rx, 2.05, side * 1.235, false);
    }
  }
  partBox(group, 3.4, 0.18, 1.6, green, -0.8, 3.35, -0.1);
  partBox(group, 3.0, 0.14, 1.2, darkGreen, -0.8, 3.46, -0.1, false);
  // Hydraulic cylinder and rear lifter
  partBox(group, 1.35, 2.25, 2.38, green, -3.72, 1.95, 0);
  partBox(group, 0.7, 1.55, 2.05, darkGreen, -4.45, 1.42, 0);
  const hopperLip = partBox(group, 1.0, 0.22, 2.45, dark, -4.78, 0.78, 0);
  hopperLip.rotation.z = -0.16;
  for (const side of [-1, 1]) {
    partBox(group, 0.22, 2.25, 0.22, dark, -4.06, 1.95, side * 1.1);
    const arm = partBox(group, 0.35, 1.85, 0.28, orange, -4.45, 1.56, side * 1.24);
    arm.rotation.z = 0.18;
    partBox(group, 0.5, 0.34, 0.34, dark, -4.72, 0.88, side * 1.24);
    partBox(group, 0.32, 0.62, 0.16, yellow, -4.62, 0.66, side * 1.52, false);
    partCylinder(group, 0.075, 0.075, 1.6, steel, -3.55, 1.08, side * 1.28, 8).rotation.z = 0.68;
  }
  // Rear hazard chevrons
  for (let i = 0; i < 6; i++) {
    const chevron = partBox(group, 0.04, 0.42, 0.28, i % 2 === 0 ? yellow : red, -4.815, 1.34, -0.92 + i * 0.37, false);
    chevron.rotation.x = i % 2 === 0 ? 0.35 : -0.35;
  }
  // Ladder, side toolboxes, fuel tank
  for (const side of [-1, 1]) {
    for (let rung = 0; rung < 5; rung++) partBox(group, 0.06, 0.06, 0.55, steel, 1.65, 1.2 + rung * 0.33, side * 1.35, false);
    partBox(group, 0.06, 1.5, 0.06, steel, 1.65, 1.95, side * 1.61, false);
    partBox(group, 0.06, 1.5, 0.06, steel, 1.65, 1.95, side * 1.24, false);
  }
  partBox(group, 1.1, 0.62, 0.46, dark, 0.8, 0.64, 1.26);
  partBox(group, 1.8, 0.55, 0.48, steel, -0.4, 0.6, -1.26);
  partCylinder(group, 0.34, 0.34, 1.3, steel, 1.95, 0.62, -1.15, 12).rotation.x = Math.PI / 2;
  // Mirrors, wipers, roof beacon
  partBox(group, 0.08, 0.52, 0.06, dark, 4.14, 2.22, 1.24, false);
  partBox(group, 0.3, 0.42, 0.06, dark, 4.32, 2.28, 1.36);
  partBox(group, 0.12, 0.14, 0.85, amber, 3.15, 3.33, 0);
  partBox(group, 0.1, 0.08, 0.8, dark, 3.15, 3.24, 0, false);
  partBox(group, 0.08, 0.18, 0.22, amber, 2.15, 3.32, 1.1, false);
  partBox(group, 0.08, 0.18, 0.22, amber, 2.15, 3.32, -1.1, false);

  addAxles(group, 5.0, 1.12, 0.56, 0.34, tire);
  addHeadLights(group, 4.13, 0.88, 1.18, head, 0.34, 0.2);
  addTailLights(group, 4.82, 0.98, 1.1, tail, 0.26, 0.36);
  addLicensePlate(group, 4.28, 0.95, 0, Math.PI / 2, '33 BEL 34');
  addLicensePlate(group, -4.86, 0.72, 0, -Math.PI / 2, '33 BEL 34');

  const signTex = createSignTexture('MERSİN BÜYÜKŞEHİR BELEDİYESİ', 'ÇEVRE TEMİZLİK • ÇÖP TOPLAMA', '#1f6c3a', '#ffffff', '#e37822');
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 0.62), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.44 }));
    sign.position.set(-0.4, 1.65, side * 1.27);
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sign);
  }

  collapseByMaterial(group);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 9.6, 2.9, rotY, 'garbage truck', { plate: '33 MRS 60', vehicle: 'garbageTruck' });
  return group;
}
