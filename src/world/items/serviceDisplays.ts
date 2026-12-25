/** What a gym and an estate agent put in front of their window. Facing +Z. */
import * as THREE from 'three';
import { createTextTexture, partBox, partCylinder, partPanel, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
const plain = (color: number): THREE.MeshStandardMaterial => {
  const material = materials.get(color) ?? new THREE.MeshStandardMaterial({ color });
  materials.set(color, material);
  return material;
};

/** Bar lying along X with a weight at both ends. */
function addBar(parent: THREE.Object3D, x: number, y: number, z: number, length: number, radius: number, color: number): void {
  partCylinder(parent, 0.02, 0.02, length, plain(0xc3c9cd), x, y, z, 6).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) partCylinder(parent, radius, radius, length * 0.18, plain(color), x + side * length * 0.38, y, z, 14).rotation.z = Math.PI / 2;
}

/** Dumbbell rack, a loaded bench press, kettlebells and a punching bag. */
export function addGymGear(parent: THREE.Object3D, z: number, length: number): void {
  const frame = plain(0x23272b);
  const left = -length / 2 + 1.1;
  for (const [y, depth] of [[0.42, 0.12], [0.86, -0.08]]) {
    partBox(parent, 2, 0.05, 0.36, frame, left, y, z + depth);
    for (let i = 0; i < 4; i++) addBar(parent, left - 0.74 + i * 0.49, y + 0.13, z + depth, 0.4, 0.1, [0xd3221c, 0xf2c14e, 0x2e6da8, 0x3a3f43][i]);
  }
  for (const side of [-1, 1]) partBox(parent, 0.06, 0.9, 0.5, frame, left + side * 1.03, 0.45, z);
  // Bench press
  partBox(parent, 0.4, 0.1, 1.1, plain(0xd3221c), 0.5, 0.45, z + 0.1);
  partBox(parent, 0.3, 0.4, 0.8, frame, 0.5, 0.2, z + 0.1, false);
  for (const side of [-1, 1]) partBox(parent, 0.07, 1.1, 0.07, frame, 0.5 + side * 0.5, 0.55, z - 0.28);
  addBar(parent, 0.5, 1.13, z - 0.28, 1.9, 0.24, 0x2b2f33);
  for (let i = 0; i < 3; i++) {
    partSphere(parent, 0.13, plain([0xf2c14e, 0x2e6da8, 0x3e9d5a][i]), 1.85 + i * 0.34, 0.13, z + 0.1, 10, 8);
    partBox(parent, 0.16, 0.05, 0.05, frame, 1.85 + i * 0.34, 0.3, z + 0.1, false);
  }
  // Punching bag on its own stand
  const right = length / 2 - 0.4;
  partBox(parent, 0.9, 0.06, 0.8, frame, right, 0.03, z);
  partBox(parent, 0.08, 2.1, 0.08, frame, right, 1.05, z - 0.34);
  partBox(parent, 0.08, 0.08, 0.5, frame, right, 2.1, z - 0.12);
  partCylinder(parent, 0.18, 0.18, 1.1, plain(0xb3261e), right, 1.35, z + 0.05, 14);
}

const LISTINGS = [
  ['SATILIK', '3+1 • DENİZ MANZARALI', '#c62828'], ['KİRALIK', '2+1 • 16. CADDE', '#1d5fa8'], ['SATILIK', '4+1 DUBLEKS • POZCU', '#c62828'],
  ['KİRALIK', 'DÜKKAN • GMK BULVARI', '#1d5fa8'], ['SATILIK', 'YAZLIK • MEZİTLİ', '#c62828'], ['SATILIK', 'ARSA • ERDEMLİ', '#c62828'],
] as const;

/** Boards with flats for sale and to let. */
export function addListings(parent: THREE.Object3D, z: number, length: number): void {
  const frame = plain(0x23272b);
  const step = length / LISTINGS.length;
  LISTINGS.forEach(([kind, text, color], i) => {
    const x = (i - (LISTINGS.length - 1) / 2) * step;
    partBox(parent, step - 0.12, 1.02, 0.06, frame, x, 1.3, z);
    for (const side of [-1, 1]) partBox(parent, 0.05, 0.8, 0.05, frame, x + side * (step / 2 - 0.16), 0.4, z, false);
    const map = createTextTexture([{ text: kind, size: 88 }, { text, size: 38, color: '#fff3c4' }], color, '#ffffff', 512, 384);
    partPanel(parent, step - 0.22, 0.92, new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), x, 1.3, z + 0.035);
  });
}
