import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addRotatedCollider, collapseByMaterial, partBox, partCylinder, partSphere, slugify } from './common';

export interface AtmBrand {
  name: string;
  color: string;
  accent?: string;
}

export const ATM_BRANDS: Record<string, AtmBrand> = {
  tarim: { name: 'TARIM BANKASI', color: '#b3282d', accent: '#ffffff' },
  emek: { name: 'EMEK BANKASI', color: '#1b4f91', accent: '#f2c14e' },
  garanti: { name: 'GARANTİ BBVA', color: '#0f8a63', accent: '#ffffff' },
  tasbank: { name: 'TAŞBANK', color: '#c62828', accent: '#ffffff' },
  halk: { name: 'HALK BANKASI', color: '#1d5fa8', accent: '#f4d03f' },
};

export function buildAtm(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  brandKey: keyof typeof ATM_BRANDS | AtmBrand = 'tarim',
  colliders?: BoxCollider[]
): THREE.Group {
  const brand = typeof brandKey === 'string'
    ? ATM_BRANDS[brandKey] ?? ATM_BRANDS.tarim
    : brandKey;
  const group = new THREE.Group();
  group.name = `atm-${slugify(brand.name)}`;
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const body = new THREE.MeshStandardMaterial({ color: 0x2d343b, roughness: 0.46, metalness: 0.48 });
  const bodyLight = new THREE.MeshStandardMaterial({ color: 0x4d5860, roughness: 0.42, metalness: 0.52 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xaab2b6, roughness: 0.32, metalness: 0.76 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x13191e, roughness: 0.32, metalness: 0.35 });
  const brandMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(brand.color), roughness: 0.5, metalness: 0.15 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x1f6f95,
    emissive: 0x1b5d7e,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.2,
  });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xc8e8ff, emissiveIntensity: 0.95, roughness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x91b9c7, roughness: 0.07, metalness: 0.22, transparent: true, opacity: 0.32, depthWrite: false });
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xc6cbce, roughness: 0.5, metalness: 0.35 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe2b53a, roughness: 0.65 });

  partBox(group, 1.48, 0.18, 1.15, dark, 0, 0.09, 0);
  partBox(group, 1.38, 2.36, 0.98, body, 0, 1.36, -0.03);
  partBox(group, 1.46, 0.22, 1.06, bodyLight, 0, 2.55, -0.03);
  partBox(group, 1.46, 0.9, 1.06, brandMat, 0, 2.05, -0.03);
  partBox(group, 1.52, 0.1, 1.12, bodyLight, 0, 2.68, -0.03);
  partBox(group, 1.2, 0.08, 0.62, lightMat, 0, 2.62, 0.22, false);
  // Vault door on side and security camera
  partBox(group, 0.05, 0.82, 0.66, steel, 0.72, 1.05, -0.12, false);
  const handle = partCylinder(group, 0.04, 0.04, 0.42, dark, 0.76, 1.05, 0.08, 8);
  handle.rotation.x = Math.PI / 2;
  partSphere(group, 0.11, dark, -0.48, 2.58, 0.49, 8, 6);
  partCylinder(group, 0.05, 0.06, 0.26, bodyLight, -0.48, 2.58, 0.38, 8).rotation.x = Math.PI / 2;

  // Recessed user interface
  partBox(group, 1.12, 1.42, 0.06, dark, 0, 1.36, 0.47, false);
  partBox(group, 0.62, 0.4, 0.03, screenMat, -0.12, 1.68, 0.51, false);
  partBox(group, 0.64, 0.05, 0.04, steel, -0.12, 1.93, 0.515, false);
  partBox(group, 0.64, 0.05, 0.04, steel, -0.12, 1.44, 0.515, false);
  // Keypad
  partBox(group, 0.34, 0.48, 0.035, bodyLight, 0.36, 1.62, 0.51, false);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      partBox(group, 0.07, 0.07, 0.025, keyMat, 0.25 + col * 0.11, 1.78 - row * 0.105, 0.535, false);
    }
  }
  // Card slot, cash dispenser, receipt slot and contactless reader
  partBox(group, 0.36, 0.055, 0.05, steel, -0.1, 1.22, 0.52, false);
  partBox(group, 0.4, 0.025, 0.055, dark, -0.1, 1.22, 0.532, false);
  partBox(group, 0.46, 0.2, 0.05, steel, -0.1, 0.95, 0.52, false);
  partBox(group, 0.36, 0.055, 0.055, dark, -0.1, 0.98, 0.534, false);
  partBox(group, 0.28, 0.045, 0.04, steel, 0.36, 1.27, 0.52, false);
  partBox(group, 0.12, 0.14, 0.045, dark, 0.36, 1.05, 0.52, false);
  partSphere(group, 0.04, new THREE.MeshStandardMaterial({ color: 0x3fce6a, emissive: 0x2aa54b, emissiveIntensity: 1.2, roughness: 0.35 }), 0.36, 1.05, 0.55, 6, 5);

  // Glass privacy side wings and anti-skimmer shield
  for (const side of [-1, 1]) {
    partBox(group, 0.05, 1.45, 0.9, glass, side * 0.75, 1.55, 0.18, false);
    partBox(group, 0.07, 0.07, 1.0, steel, side * 0.75, 2.3, 0.18, false);
  }
  partBox(group, 0.96, 0.06, 0.34, steel, 0, 2.02, 0.64, false);
  partBox(group, 0.52, 0.25, 0.04, dark, 0, 2.02, 0.83, false);

  // Header branding
  const headerTex = createSignTexture(brand.name, '7/24 ATM • NAKİT • FATURA', brand.color, brand.accent ?? '#ffffff', brand.accent ?? '#ffffff');
  const header = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.66), new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.4 }));
  header.position.set(0, 2.05, 0.51);
  group.add(header);
  const sideBrand = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.9), new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.45 }));
  sideBrand.position.set(0.742, 2.05, 0.16);
  sideBrand.rotation.y = Math.PI / 2;
  group.add(sideBrand);

  // Queue bollards and yellow safety strip
  partBox(group, 2.1, 0.035, 0.34, yellow, 0, 0.19, 0.72, false);
  for (const side of [-1, 1]) {
    partCylinder(group, 0.055, 0.065, 1.0, steel, side * 1.0, 0.66, 0.86, 8);
    partCylinder(group, 0.065, 0.065, 0.09, brandMat, side * 1.0, 1.0, 0.86, 8);
  }

  collapseByMaterial(group);
  scene.add(group);
  addRotatedCollider(colliders, x, z, 2.1, 1.35, rotY, 'bank ATM');
  return group;
}
