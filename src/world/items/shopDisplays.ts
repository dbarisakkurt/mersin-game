/** What bakeries, sweet shops and clothes shops lay out in front of their window. Facing +Z. */
import * as THREE from 'three';
import { partBox, partCylinder, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
const plain = (color: number): THREE.MeshStandardMaterial => {
  const material = materials.get(color) ?? new THREE.MeshStandardMaterial({ color });
  materials.set(color, material);
  return material;
};

/** Loaves in crates, a stack of flat pide and rings of simit on a rod. */
export function addBakeryGoods(parent: THREE.Object3D, y: number, z: number, length: number): void {
  const crates = Math.floor(length / 0.95);
  for (let crate = 0; crate < crates; crate++) {
    const x = (crate - (crates - 1) / 2) * 0.95;
    partBox(parent, 0.86, 0.12, 0.6, plain(0xb98a55), x, y + 0.06, z, false);
    if (crate % 3 === 1) {
      for (let i = 0; i < 6; i++) partCylinder(parent, 0.26, 0.26, 0.035, plain(i % 2 ? 0xd9a050 : 0xc98a3c), x + (i % 2) * 0.03, y + 0.15 + i * 0.037, z, 14);
    } else if (crate % 3 === 2) {
      partCylinder(parent, 0.02, 0.02, 0.62, plain(0x6d4527), x, y + 0.42, z, 6);
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 14).rotateX(Math.PI / 2), plain(i % 2 ? 0xb9722c : 0xa8621f));
        ring.position.set(x, y + 0.17 + i * 0.08, z);
        parent.add(ring);
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const loaf = partSphere(parent, 0.1, plain(i % 2 ? 0xc8883e : 0xb87530), x - 0.27 + (i % 4) * 0.18 + (i > 3 ? 0.09 : 0), y + (i > 3 ? 0.29 : 0.18), z, 8, 6);
        loaf.scale.set(0.85, 0.75, 2.4);
      }
    }
  }
}

const SWEETS = [0xe8447a, 0xf2c43d, 0x4fae5b, 0xf28a2e, 0xf6e7ea, 0x8f3fa8, 0xd62f2f, 0x4aa3d8];

/** Glass jars of boiled sweets, and pyramids of Turkish delight between them. */
export function addSweets(parent: THREE.Object3D, y: number, z: number, length: number): void {
  const count = Math.floor(length / 0.42);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.42;
    const color = plain(SWEETS[i % SWEETS.length]);
    if (i % 4 === 3) {
      for (let k = 0; k < 14; k++) {
        const level = k < 9 ? 0 : k < 13 ? 1 : 2;
        const [column, row] = level === 0 ? [k % 3, Math.floor(k / 3)] : level === 1 ? [((k - 9) % 2) + 0.5, Math.floor((k - 9) / 2) + 0.5] : [1, 1];
        partBox(parent, 0.095, 0.085, 0.095, k % 2 ? color : plain(0xf6e7ea), x - 0.11 + column * 0.11, y + 0.05 + level * 0.09, z - 0.11 + row * 0.11, false);
      }
      continue;
    }
    for (const [row, tall] of [[-0.16, 0.42], [0.17, 0.28]]) {
      partCylinder(parent, 0.14, 0.14, tall, color, x, y + tall / 2, z + row, 10);
      partCylinder(parent, 0.11, 0.145, 0.05, plain(0xc9a24a), x, y + tall + 0.025, z + row, 10);
    }
  }
}

const CLOTHES = [0xd9534f, 0x3f6fb0, 0xf2e6c9, 0x2f7a5b, 0xe8a23d, 0x6a4a8c, 0xf4f1ec, 0x2b3440, 0xd97fa8];

/** Rails of shirts and dresses, with a dressed dummy at each end. */
export function addClothesRails(parent: THREE.Object3D, z: number, length: number): void {
  const steel = plain(0xaab1b6);
  const rail = length / 2 - 0.9;
  for (const side of [-1, 1]) {
    const middle = side * (rail / 2 + 0.25);
    partBox(parent, rail, 0.04, 0.04, steel, middle, 1.62, z);
    for (const end of [-1, 1]) {
      partBox(parent, 0.04, 1.62, 0.04, steel, middle + (end * rail) / 2, 0.81, z);
      partBox(parent, 0.05, 0.04, 0.55, steel, middle + (end * rail) / 2, 0.03, z, false);
    }
    const pieces = Math.floor((rail - 0.2) / 0.17);
    for (let i = 0; i < pieces; i++) {
      const color = plain(CLOTHES[(i * 4 + (side > 0 ? 3 : 0)) % CLOTHES.length]);
      const drop = i % 5 === 2 ? 1.05 : 0.72;
      const x = middle + (i - (pieces - 1) / 2) * 0.17;
      partBox(parent, 0.07, drop, 0.42, color, x, 1.56 - drop / 2, z, false);
      partBox(parent, 0.06, 0.2, 0.62, color, x, 1.43, z, false);
    }
    const x = side * (length / 2 + 0.05);
    const outfit = plain(side > 0 ? 0xb3261e : 0x2f5d8c);
    partCylinder(parent, 0.17, 0.2, 0.04, steel, x, 0.02, z, 12);
    partCylinder(parent, 0.025, 0.025, 0.8, steel, x, 0.42, z, 6);
    partCylinder(parent, 0.17, side > 0 ? 0.34 : 0.19, 0.62, outfit, x, 0.86, z, 12);
    partCylinder(parent, 0.2, 0.15, 0.48, outfit, x, 1.36, z, 12);
    partSphere(parent, 0.11, plain(0xe6d3bf), x, 1.78, z, 10, 8);
  }
}
