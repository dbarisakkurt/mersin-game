/** The tastes of Mersin: tantuni, citrus juice, şalgam and cezerye. All stands face +Z. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addSteam } from '../steam';
import { buildVendor } from '../streetFurniture';
import { createAwningTexture, createSignTexture } from '../textures';
import { addMelonGoods, addSikmaGoods, MELON_HEAP } from './villageStandGoods';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance } from './common';

export type FoodStandType = 'tantuni' | 'juice' | 'salgam' | 'cezerye' | 'corn' | 'sikma' | 'melon';

const plain = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
const STEEL = 0xb9c0c4;
const LENGTH = 2.9;

const STANDS: Record<FoodStandType, { title: string; subtitle: string; color: string; accent: string; body: number; vendor: number }> = {
  tantuni: { title: 'TANTUNİ', subtitle: 'MERSİN USULÜ • DÜRÜM • AYRAN', color: '#b3261e', accent: '#f2c14e', body: 0xb3261e, vendor: 0xf1e8d2 },
  juice: { title: 'NARENCİYE SUYU', subtitle: 'PORTAKAL • LİMONATA • GREYFURT', color: '#e0761a', accent: '#fff3cf', body: 0xe8892b, vendor: 0x2f6a43 },
  salgam: { title: 'ŞALGAM', subtitle: 'ACILI • ACISIZ • BUZ GİBİ', color: '#5a1846', accent: '#f0a7c8', body: 0x6b1d52, vendor: 0x5a1846 },
  cezerye: { title: 'CEZERYE', subtitle: 'CEVİZLİ • FISTIKLI • HİNDİSTAN CEVİZLİ', color: '#7a3a12', accent: '#f2c14e', body: 0x8a4a1c, vendor: 0x7a3a12 },
  corn: { title: 'SÜT MISIR • KESTANE', subtitle: 'KÖZDE • HAŞLAMA • SICAK SICAK', color: '#d9a400', accent: '#7a3a12', body: 0xe3b021, vendor: 0x3d7d55 },
  sikma: { title: 'SIKMA • BÖREK', subtitle: 'SICAK SICAK • YANINDA BUZ GİBİ AYRAN', color: '#2f6d4a', accent: '#f7e2b0', body: 0x2f6d4a, vendor: 0xf1e8d2 },
  melon: { title: 'KARPUZ • KAVUN', subtitle: 'KESMECE • BAL GİBİ', color: '#1f6b34', accent: '#ffd9d0', body: 0xc9303a, vendor: 0x2f5d8c },
};

/** Round pan with sizzling meat, chopping board, peppers and lavaş. */
export function addTantuniPan(group: THREE.Object3D, x: number, y: number, z: number): void {
  partCylinder(group, 0.52, 0.46, 0.09, plain(0x54585c), x, y + 0.05, z, 18);
  partCylinder(group, 0.4, 0.4, 0.03, plain(0x7a3b1d), x, y + 0.1, z, 16);
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4;
    const r = 0.06 + (i % 6) * 0.055;
    partBox(group, 0.06, 0.04, 0.05, plain(i % 4 === 0 ? 0xb5341f : i % 3 === 0 ? 0x9c5a2e : 0x6f3518), x + Math.cos(angle) * r, y + 0.13, z + Math.sin(angle) * r, false).rotation.y = angle;
  }
  addSteam(group, x, y + 0.18, z, 0.6, 0.5);
}

/** Oak barrel with a tap, bottles, glasses and the black carrots şalgam is made of; `top` is the height of the counter. */
export function addSalgamGoods(group: THREE.Object3D, top: number): void {
  const barrel = partCylinder(group, 0.3, 0.3, 0.72, plain(0x8a5a30), -0.85, top + 0.32, -0.02, 14);
  barrel.rotation.z = Math.PI / 2;
  for (const x of [-1.12, -0.85, -0.58]) partCylinder(group, 0.312, 0.312, 0.04, plain(0x3a3f43), x, top + 0.32, -0.02, 14).rotation.z = Math.PI / 2;
  partCylinder(group, 0.025, 0.025, 0.14, plain(0xd0a640), -0.85, top + 0.14, 0.32, 6).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const [x, z] = [-0.2 + (i % 5) * 0.17, i < 5 ? -0.12 : 0.08];
    partCylinder(group, 0.06, 0.06, 0.26, plain(0x7c1444), x, top + 0.13, z, 9);
    partCylinder(group, 0.028, 0.045, 0.09, plain(0x7c1444), x, top + 0.3, z, 7);
    partCylinder(group, 0.032, 0.032, 0.03, plain(0xe8e2d4), x, top + 0.36, z, 7);
  }
  for (let i = 0; i < 9; i++) partCylinder(group, 0.035, 0.008, 0.24, plain(0x3d1230), 0.86 + (i % 5) * 0.09, top + 0.04 + Math.floor(i / 5) * 0.05, 0.05, 6).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) partCylinder(group, 0.04, 0.032, 0.14, plain(0x96205a), 0.2 + i * 0.13, top + 0.07, 0.3, 8);
}

function fill(type: FoodStandType, group: THREE.Group): void {
  const top = 1.02;
  switch (type) {
    case 'tantuni': {
      addTantuniPan(group, -0.72, top, 0);
      partBox(group, 0.6, 0.06, 0.45, plain(0xc79a62), 0.15, top + 0.03, 0.05, false);
      for (let i = 0; i < 6; i++) partCylinder(group, 0.17, 0.17, 0.014, plain(0xeed9ae), 0.15, top + 0.07 + i * 0.016, 0.05, 14);
      for (let i = 0; i < 9; i++) partSphere(group, 0.055, plain(0xc9281c), 0.68 + (i % 3) * 0.1, top + 0.05, -0.18 + Math.floor(i / 3) * 0.1, 7, 5);
      for (let i = 0; i < 8; i++) partBox(group, 0.03, 0.03, 0.16, plain(0x4f8a35), 1.08 + (i % 4) * 0.045, top + 0.03 + Math.floor(i / 4) * 0.03, 0, false);
      for (let i = 0; i < 4; i++) partCylinder(group, 0.035, 0.03, 0.12, plain(0xf5f5f0), 0.74 + i * 0.12, top + 0.06, 0.24, 8);
      break;
    }
    case 'juice': {
      const crate = (x: number, z: number, color: number): void => {
        partBox(group, 0.62, 0.2, 0.44, plain(0xb98a55), x, top + 0.1, z, false);
        for (let i = 0; i < 17; i++) {
          partSphere(group, 0.072, plain(color), x - 0.21 + (i % 4) * 0.14, top + 0.22 + (i > 11 ? 0.1 : 0), z - 0.13 + (Math.floor(i / 4) % 3) * 0.13, 7, 6);
        }
      };
      crate(-1.02, 0.12, 0xf28518);
      crate(-0.32, 0.12, 0xf6d92e);
      crate(0.38, 0.12, 0xe8653a);
      // Lever press and glasses
      partCylinder(group, 0.12, 0.15, 0.1, plain(STEEL), 0.98, top + 0.05, 0, 12);
      partCylinder(group, 0.025, 0.025, 0.55, plain(STEEL), 0.98, top + 0.32, -0.08, 6);
      partBox(group, 0.03, 0.03, 0.42, plain(0x2a2f33), 0.98, top + 0.58, 0.08, false).rotation.x = 0.5;
      partCylinder(group, 0.09, 0.05, 0.1, plain(STEEL), 0.98, top + 0.36, 0, 10);
      for (let i = 0; i < 4; i++) partCylinder(group, 0.038, 0.03, 0.13, plain(i % 2 ? 0xf7c52e : 0xf59a23), 0.8 + i * 0.12, top + 0.07, 0.28, 8);
      break;
    }
    case 'salgam':
      addSalgamGoods(group, top);
      break;
    case 'corn': {
      // Pot of boiled corn, cobs on the grill and a pan of chestnuts
      partCylinder(group, 0.34, 0.3, 0.34, plain(STEEL), -0.95, top + 0.17, 0, 16);
      for (let i = 0; i < 7; i++) partCylinder(group, 0.045, 0.035, 0.26, plain(i % 2 ? 0xf2c22e : 0xe6b022), -0.95 + Math.cos(i * 0.9) * 0.19, top + 0.4, Math.sin(i * 0.9) * 0.19, 8);
      partBox(group, 0.95, 0.1, 0.56, plain(0x3a3f43), 0.05, top + 0.05, 0, false);
      partBox(group, 0.85, 0.02, 0.46, plain(0xd9531e), 0.05, top + 0.11, 0, false);
      for (let i = 0; i < 7; i++) partCylinder(group, 0.045, 0.035, 0.36, plain(i % 3 ? 0xeab52a : 0xb9781f), -0.3 + i * 0.118, top + 0.17, 0, 8).rotation.x = Math.PI / 2;
      partCylinder(group, 0.36, 0.32, 0.07, plain(0x2f3336), 0.98, top + 0.04, 0, 16);
      for (let i = 0; i < 18; i++) partSphere(group, 0.05, plain(i % 4 ? 0x5a2c14 : 0xd8b27a), 0.98 + Math.cos(i * 2.4) * (0.06 + (i % 5) * 0.055), top + 0.1, Math.sin(i * 2.4) * (0.06 + (i % 5) * 0.055), 7, 5);
      addSteam(group, -0.95, top + 0.5, 0, 0.5, 0.6);
      break;
    }
    case 'sikma':
      addSikmaGoods(group, top);
      break;
    case 'melon':
      addMelonGoods(group, top);
      break;
    case 'cezerye':
      addCezeryeTrays(group, 0, top, 0, 5);
      break;
  }
}

/** Trays of carrot sweets, rolled in coconut and studded with nuts. */
export function addCezeryeTrays(group: THREE.Object3D, x: number, y: number, z: number, trays: number): void {
  for (let tray = 0; tray < trays; tray++) {
    const cx = x + (tray - (trays - 1) / 2) * 0.56;
    partBox(group, 0.5, 0.04, 0.5, plain(0xd9dcdd), cx, y + 0.02, z, false);
    for (let i = 0; i < 12; i++) {
      const high = i > 8 ? 1 : 0;
      const [px, pz] = [cx - 0.15 + (i % 3) * 0.15, z - 0.15 + (Math.floor(i / 3) % 3) * 0.15];
      partBox(group, 0.12, 0.08, 0.12, plain([0xb8501a, 0xefe6d6, 0x9a3d12][tray % 3]), px, y + 0.08 + high * 0.08, pz, false);
      if (tray % 3 !== 1) partBox(group, 0.04, 0.02, 0.04, plain(tray % 3 === 0 ? 0xe0c08c : 0x7f9a3e), px, y + 0.13 + high * 0.08, pz, false);
    }
  }
}

/** The stand and its goods are not drawn from further away than this. */
const GOODS_VIEW_DISTANCE = 300;

/** Counter on wheels with an awning, a sign and somebody behind it. */
export function buildFoodStand(scene: THREE.Object3D, type: FoodStandType, colliders?: BoxCollider[]): THREE.Group {
  const { title, subtitle, color, accent, body, vendor } = STANDS[type];
  const group = new THREE.Group();
  group.name = `food-stand-${type}`;
  const frame = plain(0x3a3f43);

  partBox(group, LENGTH, 0.72, 0.86, plain(body), 0, 0.6, 0);
  partBox(group, LENGTH + 0.12, 0.06, 0.98, plain(STEEL), 0, 0.99, 0);
  partBox(group, LENGTH - 0.3, 0.05, 0.02, plain(0xf1e8d2), 0, 0.42, 0.44, false);
  partBox(group, LENGTH - 0.3, 0.05, 0.02, plain(0xf1e8d2), 0, 0.78, 0.44, false);
  for (const x of [-1, 1]) {
    for (const z of [-0.45, 0.45]) {
      const wheel = partCylinder(group, 0.2, 0.2, 0.07, frame, x, 0.2, z, 12);
      wheel.rotation.x = Math.PI / 2;
    }
  }
  for (const x of [-1.38, 1.38]) for (const z of [-0.4, 0.4]) partCylinder(group, 0.025, 0.025, 1.5, frame, x, 1.72, z, 6);
  fill(type, group);
  collapseVertexColored(group, 0.6, 0.1);
  setViewDistance(group, GOODS_VIEW_DISTANCE);

  const awning = partBox(group, LENGTH + 0.6, 0.06, 1.7, new THREE.MeshStandardMaterial({ map: createAwningTexture(color, '#f4efe6'), roughness: 0.75 }), 0, 2.48, 0.12);
  awning.rotation.x = 0.12;
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, subtitle, color, '#ffffff', accent), roughness: 0.5 });
  partPanel(group, 2.4, 0.42, sign, 0, 0.6, 0.445);
  partPanel(group, 2.6, 0.5, sign, 0, 2.78, 0.62);
  partBox(group, 2.66, 0.56, 0.05, frame, 0, 2.78, 0.58, false);
  scene.add(group);
  buildVendor(scene, 0.1, -0.85, 0, vendor);
  addBoxCollider(colliders, 0, -0.2, LENGTH + 0.1, 1.7, `food stand ${type}`);
  if (type === 'melon') for (const side of [-1, 1]) addBoxCollider(colliders, side * MELON_HEAP.x, 0.1, MELON_HEAP.width, MELON_HEAP.depth, 'heap of melons');
  return group;
}
