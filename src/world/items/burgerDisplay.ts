/** Griddle, finished burgers and fries on the counter of a hamburgerci. Facing +Z. */
import * as THREE from 'three';
import { addSteam } from '../steam';
import { partBox, partCylinder, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
const plain = (color: number): THREE.MeshStandardMaterial => {
  const material = materials.get(color) ?? new THREE.MeshStandardMaterial({ color });
  materials.set(color, material);
  return material;
};
const BUN = 0xc9843a;

function addBurger(parent: THREE.Object3D, x: number, y: number, z: number): void {
  partCylinder(parent, 0.14, 0.13, 0.05, plain(BUN), x, y + 0.025, z, 12);
  partCylinder(parent, 0.165, 0.165, 0.02, plain(0x5fa83a), x, y + 0.06, z, 9);
  partCylinder(parent, 0.15, 0.15, 0.05, plain(0x5b2d17), x, y + 0.095, z, 12);
  partBox(parent, 0.25, 0.014, 0.25, plain(0xf5b92e), x, y + 0.127, z, false).rotation.y = 0.6;
  partCylinder(parent, 0.145, 0.145, 0.02, plain(0xd33b2a), x, y + 0.144, z, 12);
  partSphere(parent, 0.15, plain(BUN), x, y + 0.155, z, 12, 8).scale.y = 0.65;
}

function addFries(parent: THREE.Object3D, x: number, y: number, z: number): void {
  partBox(parent, 0.17, 0.16, 0.1, plain(0xd3221c), x, y + 0.08, z);
  for (let i = 0; i < 8; i++) {
    partBox(parent, 0.022, 0.2, 0.022, plain(i % 2 ? 0xf4c84a : 0xe9b433), x - 0.06 + (i % 4) * 0.04, y + 0.2 + (i % 3) * 0.02, z - 0.02 + Math.floor(i / 4) * 0.04, false).rotation.z = ((i % 4) - 1.5) * 0.1;
  }
}

export function addBurgerGoods(parent: THREE.Object3D, y: number, z: number, length: number): void {
  // Griddle with patties on the left half
  const griddle = -length / 4;
  partBox(parent, 1.7, 0.12, 0.62, plain(0x3a3f43), griddle, y + 0.06, z);
  for (let i = 0; i < 10; i++) {
    const [px, pz] = [griddle - 0.62 + (i % 5) * 0.31, z - 0.14 + Math.floor(i / 5) * 0.28];
    partCylinder(parent, 0.11, 0.11, 0.035, plain(i % 3 ? 0x5b2d17 : 0x8a3d2a), px, y + 0.14, pz, 12);
    if (i % 4 === 1) partBox(parent, 0.17, 0.012, 0.17, plain(0xf5b92e), px, y + 0.166, pz, false);
  }
  addSteam(parent, griddle, y + 0.2, z, 0.7, 0.5);
  // Burgers with fries on trays on the right half
  const trays = Math.max(2, Math.floor((length / 2 - 0.2) / 0.8));
  for (let i = 0; i < trays; i++) {
    const x = 0.45 + i * 0.8;
    partBox(parent, 0.7, 0.03, 0.5, plain(i % 2 ? 0x8a5a30 : 0xb3261e), x, y + 0.015, z, false);
    addBurger(parent, x - 0.15, y + 0.03, z);
    addFries(parent, x + 0.18, y + 0.03, z);
  }
}
