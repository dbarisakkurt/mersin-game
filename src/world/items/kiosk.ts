import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addRotatedCollider, collapseByMaterial, partBox, partCylinder, partSphere } from './common';

export function buildKiosk(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  title = 'MERSİN BÜFE',
  subtitle = 'TÜTÜN • İÇECEK • ATIŞTIRMALIK'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'street-kiosk';
  group.position.set(x, 0.12, z);
  group.rotation.y = rotY;

  const wall = new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1e5b78, roughness: 0.52, metalness: 0.18 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc4382e, roughness: 0.58 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.86 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x283136, roughness: 0.48, metalness: 0.42 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa8b0b3, roughness: 0.34, metalness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ec6d2, roughness: 0.08, metalness: 0.22, transparent: true, opacity: 0.36, depthWrite: false });
  const roof = new THREE.MeshStandardMaterial({ color: 0x7a5c46, roughness: 0.78 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe9bf36, roughness: 0.58 });
  const green = new THREE.MeshStandardMaterial({ color: 0x2e7a4c, roughness: 0.55 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2e6da8, roughness: 0.55 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xd9792d, roughness: 0.6 });
  const light = new THREE.MeshStandardMaterial({ color: 0xfff2c9, emissive: 0xffdb8a, emissiveIntensity: 1.0, roughness: 0.4 });
  const fridge = new THREE.MeshStandardMaterial({ color: 0x3b6e8e, roughness: 0.16, metalness: 0.28 });

  const w = 3.75;
  const d = 2.35;
  const h = 2.75;
  partBox(group, w + 0.5, 0.13, d + 0.5, dark, 0, 0.065, 0.05, false);
  partBox(group, w, h, d, wall, 0, h / 2 + 0.13, 0, false);
  partBox(group, w + 0.28, 0.22, d + 0.28, trim, 0, h + 0.07, 0);
  // Sloped tiled roof with overhang
  const roofSlope = partBox(group, w + 0.8, 0.14, d + 1.1, roof, 0, h + 0.42, 0.15);
  roofSlope.rotation.x = 0.13;
  for (let i = 0; i < 8; i++) {
    partBox(group, 0.08, 0.05, d + 1.08, trim, -w / 2 + i * (w / 7), h + 0.5, 0.15, false).rotation.x = 0.13;
  }
  // Front glazing / sliding hatch and counter
  partBox(group, w - 0.78, 1.3, 0.06, glass, 0, 1.82, d / 2 + 0.035, false);
  partBox(group, w - 0.55, 0.13, 0.62, wood, 0, 1.12, d / 2 + 0.32);
  partBox(group, w - 0.75, 0.07, 0.08, steel, 0, 1.22, d / 2 + 0.58, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.12, 1.3, 0.1, trim, side * (w / 2 - 0.36), 1.82, d / 2 + 0.06);
    partBox(group, 0.12, 0.95, 0.12, trim, side * (w / 2 - 0.36), 0.66, d / 2 + 0.06);
  }
  partBox(group, 0.09, 1.26, 0.08, trim, 0, 1.82, d / 2 + 0.07);
  // Sign band and striped awning
  const signTex = createSignTexture(title, subtitle, '#1e5b78', '#ffffff', '#f2c14e');
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.25, 0.78), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }));
  signBoard.position.set(0, 2.64, d / 2 + 0.16);
  group.add(signBoard);
  for (let i = 0; i < 12; i++) {
    partBox(group, (w + 2) / 12, 0.07, 0.86, i % 2 === 0 ? red : wall, -w / 2 - 0.85 + (i + 0.5) * ((w + 2) / 12), 2.24, d / 2 + 0.52, false).rotation.x = 0.3;
  }
  for (const side of [-1, 1]) {
    const pole = partCylinder(group, 0.035, 0.04, 2.0, steel, side * (w / 2 + 0.55), 1.05, d / 2 + 0.95, 8);
    pole.castShadow = true;
  }
  // Under-canopy light strips and hanging bulbs
  partBox(group, w - 0.8, 0.06, 0.1, light, 0, 2.08, d / 2 + 0.25, false);
  for (let i = 0; i < 4; i++) {
    const bx = -1.25 + i * 0.83;
    partCylinder(group, 0.012, 0.012, 0.18, dark, bx, 2.06, d / 2 + 0.52, 5);
    partSphere(group, 0.075, light, bx, 1.94, d / 2 + 0.52, 8, 6);
  }

  // Countertop snacks, coffee machine, register and display case
  partBox(group, 1.3, 0.58, 0.48, glass, -0.95, 1.48, d / 2 + 0.28, false);
  partBox(group, 0.34, 0.52, 0.38, dark, 0.35, 1.45, d / 2 + 0.28);
  partBox(group, 0.26, 0.34, 0.05, glass, 0.35, 1.62, d / 2 + 0.5, false);
  partBox(group, 0.4, 0.44, 0.34, steel, 1.05, 1.4, d / 2 + 0.28);
  for (let i = 0; i < 3; i++) partBox(group, 0.52, 0.06, 0.33, i % 2 === 0 ? red : yellow, -1.45 + i * 0.62, 1.53 + (i % 2) * 0.08, d / 2 + 0.3, false);
  for (const side of [-1, 1]) {
    partCylinder(group, 0.08, 0.07, 0.3, side > 0 ? red : green, 1.55, 1.35, d / 2 + 0.22, 8);
  }
  // Simit stack / snack rack on the right
  const rack = partBox(group, 0.5, 1.3, 0.45, wood, 1.45, 0.78, d / 2 + 0.28);
  rack.castShadow = true;
  for (let i = 0; i < 4; i++) {
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 6, 14), new THREE.MeshStandardMaterial({ color: 0xb77732, roughness: 0.85 }));
    simit.position.set(1.45, 0.88 + i * 0.26, d / 2 + 0.54);
    simit.rotation.y = Math.PI / 2;
    group.add(simit);
  }
  // Glass-door drinks fridge at left end
  partBox(group, 0.72, 2.02, 0.72, fridge, -2.0, 1.2, 0.25);
  partBox(group, 0.6, 0.72, 0.04, glass, -2.0, 1.72, 0.63, false);
  partBox(group, 0.6, 0.72, 0.04, glass, -2.0, 0.84, 0.63, false);
  partBox(group, 0.06, 1.85, 0.06, steel, -2.0, 1.25, 0.66, false);
  for (const row of [0.9, 1.25, 1.72, 2.05]) {
    for (let c = 0; c < 4; c++) {
      partCylinder(group, 0.05, 0.05, 0.22, [red, green, yellow, blue][(c + Math.round(row * 3)) % 4], -2.24 + c * 0.16, row, 0.64, 6);
    }
  }
  // Magazine rack and side snack shelves
  partBox(group, 0.42, 1.55, 1.1, wood, -w / 2 - 0.2, 0.98, -0.2);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      const mag = partBox(group, 0.36, 0.05, 0.25, [blue, red, yellow, green][(r + c) % 4], -w / 2 - 0.2, 0.42 + r * 0.36, -0.58 + c * 0.36, false);
      mag.rotation.z = 0.22;
    }
  }
  partBox(group, 0.04, 1.55, 1.1, glass, -w / 2 - 0.43, 1.02, -0.2, false);
  // Rear storage door and utility boxes
  partBox(group, 0.92, 2.0, 0.06, trim, 0.95, 1.12, -d / 2 - 0.035);
  partBox(group, 0.8, 1.88, 0.05, wall, 0.95, 1.12, -d / 2 - 0.07);
  partCylinder(group, 0.035, 0.035, 0.28, steel, 0.6, 1.1, -d / 2 - 0.11, 8);
  partBox(group, 0.75, 0.62, 0.5, steel, -1.3, 0.45, -d / 2 - 0.28);
  partBox(group, 0.4, 0.28, 0.16, dark, 1.75, 2.18, d / 2 + 0.08, false);
  // Litter bin and A-frame menu
  partCylinder(group, 0.26, 0.22, 0.74, green, 2.35, 0.5, 1.1, 10);
  partCylinder(group, 0.29, 0.29, 0.08, dark, 2.35, 0.9, 1.1, 10);
  const menu = partBox(group, 0.85, 1.12, 0.06, dark, -2.55, 0.68, 1.25);
  menu.rotation.x = -0.1;
  partBox(group, 0.72, 0.94, 0.03, wall, -2.55, 0.69, 1.29, false).rotation.x = -0.1;
  for (let i = 0; i < 4; i++) {
    partBox(group, 0.58, 0.05, 0.02, i === 0 ? red : trim, -2.55, 1.02 - i * 0.2, 1.32, false).rotation.x = -0.1;
  }

  collapseByMaterial(group);
  scene.add(group);
  addRotatedCollider(colliders, x, z, 5.6, 3.3, rotY, 'kiosk');
  return group;
}
