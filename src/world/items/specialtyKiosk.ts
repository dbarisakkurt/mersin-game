/** Small kiosks that sell one thing: şalgam, or the card for the city buses. Both face +Z. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { buildVendor } from '../streetFurniture';
import { createAwningTexture, createSignTexture } from '../textures';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partCylinder, partPanel, setViewDistance } from './common';
import { addSalgamGoods } from './foodStands';

export type SpecialtyKioskType = 'salgamKiosk' | 'cardKiosk';

interface KioskStyle {
  title: string;
  subtitle: string;
  color: string;
  accent: string;
  body: number;
  vendor: number;
}

const STYLES: Record<SpecialtyKioskType, KioskStyle> = {
  salgamKiosk: { title: 'ŞALGAMCI', subtitle: 'ACILI • ACISIZ • BUZ GİBİ ŞALGAM SUYU', color: '#5a1846', accent: '#f0a7c8', body: 0x6b1d52, vendor: 0xf1e8d2 },
  cardKiosk: { title: 'MERSİN KART', subtitle: 'TOPLU TAŞIMA KARTI • SATIŞ • DOLUM', color: '#0f5c8c', accent: '#ffd23f', body: 0x1670a6, vendor: 0x0f5c8c },
};

const WIDTH = 4.2;
const DEPTH = 2.6;
const COUNTER_TOP = 1.02;
const VIEW_DISTANCE = 420;

const plain = (color: number, roughness = 0.6): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/** Glass of şalgam as tall as a person, with a pickled carrot in it, on the roof. */
function addGiantGlass(group: THREE.Group, y: number): void {
  partCylinder(group, 0.44, 0.32, 1.1, plain(0x96205a, 0.25), 0, y + 0.6, -0.3, 18);
  partCylinder(group, 0.48, 0.45, 0.2, plain(0xe9e4ea, 0.2), 0, y + 1.25, -0.3, 18);
  partCylinder(group, 0.34, 0.36, 0.06, plain(0xe9e4ea, 0.2), 0, y + 0.03, -0.3, 18);
  partCylinder(group, 0.11, 0.05, 1.1, plain(0x3d1230), 0.16, y + 1.3, -0.3, 8).rotation.z = -0.28;
}

/** Card reader, stacks of cards and leaflets on the counter. */
function addCardGoods(group: THREE.Group, z: number): void {
  const dark = plain(0x2a3036);
  partBox(group, 0.5, 0.36, 0.06, dark, -1.1, COUNTER_TOP + 0.24, z - 0.1);
  partBox(group, 0.12, 0.08, 0.16, dark, -1.1, COUNTER_TOP + 0.04, z - 0.1, false);
  partBox(group, 0.3, 0.1, 0.36, plain(0xf2c14e), 0.95, COUNTER_TOP + 0.05, z);
  partBox(group, 0.24, 0.03, 0.24, dark, 0.95, COUNTER_TOP + 0.115, z, false);
  for (let stack = 0; stack < 4; stack++) {
    const color = plain([0x1670a6, 0xf2c14e, 0x3e9d5a, 0xd9532b][stack]);
    for (let i = 0; i < 4 + stack; i++) partBox(group, 0.19, 0.012, 0.12, color, -0.5 + stack * 0.3, COUNTER_TOP + 0.01 + i * 0.016, z + 0.12, false);
  }
}

/** Machine beside the kiosk where one tops up a card. */
function addTopUpMachine(group: THREE.Group, x: number, z: number): void {
  const dark = plain(0x2a3036);
  partBox(group, 0.8, 1.75, 0.55, plain(0x1670a6), x, 0.95, z);
  partBox(group, 0.9, 0.08, 0.65, dark, x, 0.04, z);
  partBox(group, 0.5, 0.05, 0.12, dark, x, 0.92, z + 0.32, false);
  partBox(group, 0.2, 0.14, 0.05, plain(0xffd23f), x - 0.18, 0.72, z + 0.3, false);
  partBox(group, 0.2, 0.05, 0.03, dark, x + 0.18, 0.74, z + 0.29, false);
}

export function buildSpecialtyKiosk(scene: THREE.Object3D, type: SpecialtyKioskType, colliders?: BoxCollider[]): THREE.Group {
  const { title, subtitle, color, accent, body, vendor } = STYLES[type];
  const group = new THREE.Group();
  group.name = `kiosk-${type}`;
  const front = DEPTH / 2;
  const wall = plain(body);
  const light = plain(0xf1e8d2);
  const dark = plain(0x30373c);

  // Hut that is open above the counter
  partBox(group, WIDTH + 0.3, 0.1, DEPTH + 0.3, dark, 0, 0.05, 0, false);
  partBox(group, WIDTH, 2.6, 0.12, light, 0, 1.4, -front + 0.06);
  for (const side of [-1, 1]) partBox(group, 0.12, 2.6, DEPTH - 0.12, wall, side * (WIDTH / 2 - 0.06), 1.4, 0.06);
  partBox(group, WIDTH - 0.24, 0.86, 0.12, wall, 0, 0.53, front - 0.1);
  partBox(group, WIDTH - 0.24, 0.06, 0.9, plain(0xb9c0c4, 0.35), 0, COUNTER_TOP - 0.03, front - 0.1);
  partBox(group, WIDTH + 0.5, 0.16, DEPTH + 0.5, dark, 0, 2.78, 0);
  // Shelf with bottles or leaflets on the back wall
  for (const y of [1.45, 1.95]) {
    partBox(group, WIDTH - 0.6, 0.05, 0.26, dark, 0, y, -front + 0.25, false);
    for (let i = 0; i < 14; i++) {
      const x = -1.56 + i * 0.24;
      if (type === 'salgamKiosk') partCylinder(group, 0.055, 0.055, 0.3, plain(i % 4 === 3 ? 0xc23a2a : 0x7c1444, 0.3), x, y + 0.175, -front + 0.25, 8);
      else partBox(group, 0.17, 0.24, 0.03, plain([0x1670a6, 0xf2c14e, 0xffffff][i % 3]), x, y + 0.145, -front + 0.25, false);
    }
  }
  if (type === 'salgamKiosk') {
    const goods = new THREE.Group();
    goods.position.z = front - 0.1;
    addSalgamGoods(goods, COUNTER_TOP);
    group.add(goods);
    // On a plinth, so that the sign does not hide it
    partBox(group, 1.1, 0.8, 0.9, dark, 0, 3.26, -0.3);
    addGiantGlass(group, 3.66);
  } else {
    addCardGoods(group, front - 0.1);
    addTopUpMachine(group, WIDTH / 2 + 0.75, front - 0.5);
  }
  collapseVertexColored(group, 0.55, 0.08);

  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, subtitle, color, '#ffffff', accent), roughness: 0.45 });
  partPanel(group, WIDTH - 0.4, 0.62, sign, 0, 0.52, front - 0.03);
  partBox(group, WIDTH + 0.1, 0.82, 0.08, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), 0, 3.27, front + 0.12);
  partPanel(group, WIDTH - 0.05, 0.74, sign, 0, 3.27, front + 0.17);
  const awning = partBox(group, WIDTH + 0.2, 0.06, 1.1, new THREE.MeshStandardMaterial({ map: createAwningTexture(color, '#f4efe6'), roughness: 0.75 }), 0, 2.5, front + 0.55);
  awning.rotation.x = 0.2;
  if (type === 'cardKiosk') {
    const screen = createTextTexture([{ text: 'KART DOLUM', size: 58 }, { text: '10 ₺ • 50 ₺ • 100 ₺', size: 40, color: '#ffd23f' }], '#0b2f47', '#ffd23f', 512, 320);
    partPanel(group, 0.62, 0.42, new THREE.MeshStandardMaterial({ map: screen, emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 0.4 }), WIDTH / 2 + 0.75, 1.4, front - 0.215);
    const card = createTextTexture([{ text: 'MERSİN KART', size: 70 }, { text: 'OTOBÜS • TOPLU TAŞIMA', size: 34, color: '#ffd23f' }], '#1670a6', '#ffd23f', 512, 320);
    // The card itself, large, on both side walls
    const poster = new THREE.MeshStandardMaterial({ map: card, roughness: 0.4 });
    for (const side of [-1, 1]) partPanel(group, 1.6, 1, poster, side * (WIDTH / 2 + 0.01), 1.75, 0, (side * Math.PI) / 2);
  }
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  buildVendor(scene, 0.1, 0.1, 0, vendor);
  addBoxCollider(colliders, 0, 0, WIDTH + 0.2, DEPTH + 0.2, `kiosk ${title}`);
  if (type === 'cardKiosk') addBoxCollider(colliders, WIDTH / 2 + 0.75, front - 0.5, 0.9, 0.65, 'top-up machine');
  return group;
}
