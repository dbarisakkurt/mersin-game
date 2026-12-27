/** What the street sellers of Çamlıyayla have on their carts: sıkma, börek and ayran, or watermelons and melons. Facing +Z. */
import * as THREE from 'three';
import { addSteam } from '../steam';
import { partBox, partCylinder, partSphere } from './common';

const plain = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });

/** Griddle with flatbread, rolled sıkma, a tray of börek and glasses of ayran; `top` is the height of the counter. */
export function addSikmaGoods(group: THREE.Object3D, top: number): void {
  // Domed iron griddle on a gas ring
  partCylinder(group, 0.36, 0.36, 0.1, plain(0x54585c), -0.95, top + 0.05, 0, 16);
  partSphere(group, 0.42, plain(0x2f3336), -0.95, top + 0.08, 0, 16, 8).scale.y = 0.24;
  partSphere(group, 0.35, plain(0xecd6a4), -0.95, top + 0.105, 0, 14, 8).scale.y = 0.24;
  for (let i = 0; i < 7; i++) partCylinder(group, 0.035, 0.035, 0.008, plain(0xb9803f), -0.95 + Math.cos(i * 2.4) * 0.15, top + 0.18, Math.sin(i * 2.4) * 0.15, 7);
  addSteam(group, -0.95, top + 0.22, 0, 0.5, 0.5);
  // Rolls stacked like firewood, with the filling at their ends
  partBox(group, 0.7, 0.03, 0.56, plain(0xc79a62), -0.12, top + 0.015, 0, false);
  for (const [row, count] of [[0, 5], [1, 4], [2, 3]]) {
    for (let i = 0; i < count; i++) {
      const [x, y] = [-0.12 + (i - (count - 1) / 2) * 0.125, top + 0.09 + row * 0.1];
      partCylinder(group, 0.058, 0.058, 0.42, plain(i % 2 ? 0xe9cf9a : 0xdfbd80), x, y, 0, 8).rotation.x = Math.PI / 2;
      partCylinder(group, 0.036, 0.036, 0.44, plain(i % 2 ? 0x5f8f3e : 0xf6f1e2), x, y, 0, 7).rotation.x = Math.PI / 2;
    }
  }
  // Börek cut in squares
  partBox(group, 0.66, 0.04, 0.6, plain(0xb9c0c4), 0.63, top + 0.02, 0, false);
  for (let i = 0; i < 16; i++) partBox(group, 0.135, 0.08, 0.12, plain(i % 3 ? 0xd4933f : 0xc27d2e), 0.405 + (i % 4) * 0.15, top + 0.08, -0.2 + Math.floor(i / 4) * 0.135, false);
  // Copper jug and frothy ayran
  partCylinder(group, 0.09, 0.14, 0.34, plain(0xb8703a), 1.2, top + 0.17, -0.2, 12);
  partCylinder(group, 0.1, 0.1, 0.03, plain(0xfcfcf8), 1.2, top + 0.35, -0.2, 12);
  for (let i = 0; i < 6; i++) partCylinder(group, 0.045, 0.036, 0.14, plain(0xfbfbf6), 1.07 + (i % 3) * 0.12, top + 0.07, 0.08 + Math.floor(i / 3) * 0.15, 9);
}

/** Watermelon with light and dark stripes from end to end. */
function addWatermelon(group: THREE.Object3D, x: number, y: number, z: number, r: number, turn: number): void {
  const melon = new THREE.Group();
  const wedge = Math.PI / 5;
  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 1, 6, i * wedge, wedge), plain(i % 2 ? 0x79a84a : 0x24562a));
    mesh.castShadow = true;
    melon.add(mesh);
  }
  melon.scale.y = 1.18;
  melon.position.set(x, y, z);
  melon.rotation.set(Math.PI / 2 - 0.3, 0, turn);
  group.add(melon);
}

/** Half a watermelon, its red flesh towards the street. */
function addHalf(group: THREE.Object3D, x: number, y: number, z: number, r: number): void {
  const half = new THREE.Group();
  for (const [radius, color, lift] of [[r, 0x2c6130, 0], [r * 0.95, 0xe9f0cf, 0.006], [r * 0.87, 0xd92f35, 0.012]]) partCylinder(half, radius, radius * 0.82, 0.12, plain(color), 0, lift, 0, 16);
  for (let i = 0; i < 9; i++) partBox(half, 0.014, 0.012, 0.024, plain(0x20140f), Math.cos(i * 2.4) * r * (0.25 + (i % 3) * 0.2), 0.075, Math.sin(i * 2.4) * r * (0.25 + (i % 3) * 0.2), false);
  half.position.set(x, y, z);
  half.rotation.x = 1.05;
  group.add(half);
}

const MELON = [0xe8c33a, 0xdfae2c, 0xd9c558];

/** Melons on the counter, two cut open to show how ripe they are, and heaps on straw on both sides of the cart. */
export function addMelonGoods(group: THREE.Object3D, top: number): void {
  for (let i = 0; i < 3; i++) addWatermelon(group, -1.15 + i * 0.4, top + 0.19, -0.12, 0.18, i * 1.3);
  for (const x of [-0.95, -0.5]) addHalf(group, x, top + 0.16, 0.26, 0.17);
  for (let i = 0; i < 8; i++) partSphere(group, 0.14, plain(MELON[i % 3]), 0.3 + (i % 4) * 0.29, top + 0.14, i < 4 ? -0.16 : 0.16, 10, 7).scale.x = 1.2;
  for (const side of [-1, 1]) {
    const middle = side * MELON_HEAP.x;
    partBox(group, MELON_HEAP.width, 0.08, MELON_HEAP.depth, plain(0xd2b566), middle, 0.04, 0.1, false);
    for (const [level, columns, rows] of [[0, 3, 3], [1, 2, 2], [2, 1, 1]]) {
      for (let i = 0; i < columns * rows; i++) {
        const x = middle + ((i % columns) - (columns - 1) / 2) * 0.44;
        const z = 0.1 + (Math.floor(i / columns) - (rows - 1) / 2) * 0.44;
        const y = 0.28 + level * 0.3;
        if (side < 0) addWatermelon(group, x, y, z, 0.2, i * 1.7 + level);
        else partSphere(group, 0.19, plain(MELON[(i + level) % 3]), x, y - 0.02, z, 10, 7).scale.x = 1.15;
      }
    }
  }
}
/** The heaps beside the cart, in metres from its middle. */
export const MELON_HEAP = { x: 2.3, width: 1.5, depth: 1.5 } as const;
