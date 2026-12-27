/** What the furniture dealers, the lamp shops and the wedding halls show: in front of their window, and in the room behind it. Facing +Z. */
import * as THREE from 'three';
import type { ShopInterior } from '../../data/city/types';
import { SHOP_FLOOR } from '../shopInteriors';
import { partBox, partCylinder, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
const plain = (color: number): THREE.MeshStandardMaterial => {
  const material = materials.get(color) ?? new THREE.MeshStandardMaterial({ color });
  materials.set(color, material);
  return material;
};

const FABRICS = [0x3f6f73, 0xb5475f, 0x8a8f94, 0xd2a24c, 0x4b5c8a, 0xcdbfa8];
const WOOD = 0x8a5a34;
const LIGHT = 0xfff1c4;
const SHADES = [LIGHT, 0xf6d9a0, 0xffe3e0, 0xe4f0f4];

/** Sofa or armchair, `width` metres wide, standing at height `y`. */
function addSofa(parent: THREE.Object3D, width: number, color: number, x: number, y: number, z: number): void {
  const fabric = plain(color);
  partBox(parent, width, 0.26, 0.74, fabric, x, y + 0.23, z);
  partBox(parent, width, 0.5, 0.2, fabric, x, y + 0.6, z - 0.29);
  for (const side of [-1, 1]) partBox(parent, 0.17, 0.52, 0.76, fabric, x + side * (width / 2 - 0.05), y + 0.36, z);
  const seats = Math.max(1, Math.round((width - 0.3) / 0.66));
  const room = (width - 0.3) / seats;
  for (let i = 0; i < seats; i++) {
    const at = x + (i - (seats - 1) / 2) * room;
    partBox(parent, room - 0.03, 0.13, 0.54, plain(0xf0e8da), at, y + 0.42, z + 0.07);
    if (seats > 1 && i !== 1) partBox(parent, 0.32, 0.3, 0.12, plain(0xf2c14e), at, y + 0.62, z - 0.11).rotation.x = -0.25;
  }
  for (const side of [-1, 1]) partBox(parent, 0.06, 0.1, 0.6, plain(WOOD), x + side * (width / 2 - 0.12), y + 0.05, z, false);
}

function addTable(parent: THREE.Object3D, width: number, height: number, x: number, y: number, z: number): void {
  partBox(parent, width, 0.05, 0.6, plain(WOOD), x, y + height, z);
  for (const dx of [-1, 1]) for (const dz of [-0.24, 0.24]) partBox(parent, 0.05, height, 0.05, plain(WOOD), x + dx * (width / 2 - 0.06), y + height / 2, z + dz, false);
}

function addChair(parent: THREE.Object3D, color: number, x: number, y: number, z: number): void {
  partBox(parent, 0.42, 0.06, 0.42, plain(color), x, y + 0.45, z);
  partBox(parent, 0.42, 0.5, 0.05, plain(color), x, y + 0.72, z - 0.19);
  for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) partBox(parent, 0.04, 0.44, 0.04, plain(WOOD), x + dx, y + 0.22, z + dz, false);
}

/** Lamp with a cloth shade on a thin foot, for the floor or for a table. */
function addLamp(parent: THREE.Object3D, height: number, shade: number, x: number, y: number, z: number): void {
  const size = 0.1 + height * 0.075;
  partCylinder(parent, size * 0.75, size * 0.8, 0.03, plain(0x3b3f44), x, y + 0.015, z, 12);
  partCylinder(parent, 0.015, 0.015, height - 0.1, plain(0xb08a3e), x, y + height / 2, z, 6);
  partCylinder(parent, size * 0.68, size * 1.12, size * 1.35, plain(shade), x, y + height - size * 0.5, z, 14);
}

/** Bunch of white and pink flowers on a tall stand. */
function addFlowerStand(parent: THREE.Object3D, x: number, y: number, z: number): void {
  partCylinder(parent, 0.1, 0.15, 0.95, plain(0xf4f1ea), x, y + 0.475, z, 10);
  partSphere(parent, 0.27, plain(0x4c7a45), x, y + 1.13, z, 9, 6);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = 0.1 + (i / 11) * 0.18;
    partSphere(parent, 0.085, plain(i % 3 ? 0xffffff : 0xf3a9bf), x + Math.cos(a) * r, y + 1.38 - r * 0.7, z + Math.sin(a) * r, 6, 5);
  }
}

type Display = (parent: THREE.Object3D, z: number, length: number) => void;

/** A corner sofa set, and a table with chairs. */
const showFurniture: Display = (parent, z, length) => {
  const left = -length / 2;
  addSofa(parent, 2, FABRICS[0], left + 1.05, 0, z);
  addSofa(parent, 0.95, FABRICS[3], left + 2.75, 0, z);
  if (length < 7) return;
  addTable(parent, 1.3, 0.74, length / 2 - 1.75, 0, z);
  for (const side of [-1, 1]) addChair(parent, 0xcdbfa8, length / 2 - 1.75 + side * 1, 0, z);
  addLamp(parent, 1.6, LIGHT, length / 2 - 0.15, 0, z - 0.1);
};

/** Floor lamps at both ends of a table full of small ones. */
const showLighting: Display = (parent, z, length) => {
  const table = length - 2.4;
  addTable(parent, table, 0.62, 0, 0, z);
  const count = Math.floor(table / 0.62);
  for (let i = 0; i < count; i++) addLamp(parent, 0.5 + (i % 3) * 0.13, SHADES[i % SHADES.length], (i - (count - 1) / 2) * 0.62, 0.645, z);
  for (const side of [-1, 1]) for (const [k, height] of [1.75, 1.45].entries()) addLamp(parent, height, SHADES[k * 2], side * (length / 2 - 0.2 - k * 0.55), 0, z - 0.1 + k * 0.2);
};

/** Red carpet below an arch of balloons, with flowers on both sides. */
const showWedding: Display = (parent, z, length) => {
  partBox(parent, 1.7, 0.03, 2.1, plain(0xb01e2e), 0, 0.03, z + 0.35, false);
  const balloons = 21;
  for (let i = 0; i <= balloons; i++) {
    const a = (i / balloons) * Math.PI;
    partSphere(parent, 0.13, plain([0xffffff, 0xf3a9bf, 0xe7c46a][i % 3]), -Math.cos(a) * 1.15, 0.3 + Math.sin(a) * 1.75, z - 0.1 + (i % 2) * 0.12, 8, 6);
  }
  for (const side of [-1, 1]) {
    addFlowerStand(parent, side * 1.75, 0, z);
    addFlowerStand(parent, side * (length / 2 - 0.4), 0, z);
    // Cord between gilded posts
    for (const x of [2.25, length / 2 - 0.9]) partCylinder(parent, 0.03, 0.05, 0.9, plain(0xd9b45a), side * x, 0.45, z + 0.2, 8);
    partBox(parent, length / 2 - 3.15, 0.045, 0.045, plain(0xb01e2e), side * (length / 4 + 0.675), 0.82, z + 0.2, false);
  }
};

export const HOME_DISPLAYS = { furniture: showFurniture, lighting: showLighting, wedding: showWedding } as const;
export type HomeKind = keyof typeof HOME_DISPLAYS;
export const isHome = (kind: string): kind is HomeKind => kind in HOME_DISPLAYS;

/** One of the things on the floor of the room, about 1.5 m wide; they take turns with `i`. */
export function addHomePiece(parent: THREE.Object3D, kind: HomeKind & ShopInterior, x: number, z: number, i: number): void {
  if (kind === 'furniture') {
    if (i % 2 === 0) addSofa(parent, 1.4, FABRICS[(i + 1) % FABRICS.length], x, SHOP_FLOOR, z);
    else {
      addTable(parent, 0.9, 0.42, x, SHOP_FLOOR, z);
      addLamp(parent, 0.5, LIGHT, x, SHOP_FLOOR + 0.445, z);
    }
  } else if (kind === 'lighting') {
    for (const dx of [-0.45, 0, 0.45]) addLamp(parent, 1.35 + (dx === 0 ? 0.3 : 0), SHADES[(i + (dx > 0 ? 1 : 0)) % SHADES.length], x + dx, SHOP_FLOOR, z);
  } else {
    // Table with a white cloth down to the floor, flowers, and chairs in white covers
    partCylinder(parent, 0.45, 0.52, 0.74, plain(0xfaf7f0), x, SHOP_FLOOR + 0.37, z, 14);
    partCylinder(parent, 0.06, 0.05, 0.22, plain(0xd9b45a), x, SHOP_FLOOR + 0.85, z, 8);
    partSphere(parent, 0.13, plain(0xf3a9bf), x, SHOP_FLOOR + 1.03, z, 8, 6);
    for (const side of [-1, 1]) {
      partBox(parent, 0.36, 0.48, 0.38, plain(0xf4f1ea), x + side * 0.66, SHOP_FLOOR + 0.24, z);
      partBox(parent, 0.07, 1, 0.38, plain(0xf4f1ea), x + side * 0.82, SHOP_FLOOR + 0.5, z);
      partBox(parent, 0.08, 0.1, 0.4, plain(0xd9b45a), x + side * 0.82, SHOP_FLOOR + 0.72, z, false);
    }
  }
}

/** What covers the back wall instead of shelves: wardrobes, or curtains with a gilded edge. The lamp shops have shelves. */
export function addHomeWall(parent: THREE.Object3D, kind: 'furniture' | 'wedding', width: number, back: number): void {
  const count = Math.floor((width - 0.4) / 2.2);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 2.2;
    if (kind === 'furniture') {
      partBox(parent, 1.8, 2.05, 0.5, plain([0x9a6b3e, 0xe9e2d4, 0x5a3b26][i % 3]), x, SHOP_FLOOR + 1.025, back + 0.27);
      for (const side of [-1, 1]) {
        partBox(parent, 0.84, 1.9, 0.02, plain([0xb07d4a, 0xf6f1e6, 0x6d4a31][i % 3]), x + side * 0.44, SHOP_FLOOR + 1.02, back + 0.53, false);
        partBox(parent, 0.03, 0.28, 0.03, plain(0xd9b45a), x + side * 0.07, SHOP_FLOOR + 1.05, back + 0.55, false);
      }
    } else {
      for (let k = 0; k < 6; k++) partCylinder(parent, 0.19, 0.19, 2.35, plain(k % 2 ? 0xf6e3e6 : 0xfdf8f2), x - 0.92 + k * 0.367, SHOP_FLOOR + 1.175, back + 0.08, 8);
      partBox(parent, 2.2, 0.16, 0.34, plain(0xd9b45a), x, SHOP_FLOOR + 2.42, back + 0.18, false);
    }
  }
}
