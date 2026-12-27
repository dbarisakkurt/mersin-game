/** What the markets of Kızkalesi put out on the pavement: fruit, water and ice cream, and everything for a day in the sea. Facing +Z. */
import * as THREE from 'three';
import { collapseVertexColored, partBox, partCylinder, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
function plain(color: number): THREE.MeshStandardMaterial {
  let material = materials.get(color);
  if (!material) materials.set(color, (material = new THREE.MeshStandardMaterial({ color })));
  return material;
}

const BRIGHT = [0xff5a3c, 0x1f9fd0, 0xffcf33, 0xe84393, 0x35b37e];
const FRUIT = [0xd23c2a, 0xe98a1f, 0x4f8b35, 0xe9c93a];

function ring(parent: THREE.Object3D, r: number, tube: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 7, 16), plain(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Inflatable sea bed standing on its end, leaning back against the shop. */
function addSeaBed(parent: THREE.Object3D, x: number, z: number, color: number): void {
  const bed = new THREE.Group();
  for (let i = 0; i < 5; i++) partCylinder(bed, 0.075, 0.075, 1.5, plain(i % 2 ? 0xffffff : color), (i - 2) * 0.135, 0.75, 0, 8);
  const pillow = partCylinder(bed, 0.12, 0.12, 0.68, plain(color), 0, 1.58, 0.02, 8);
  pillow.rotation.z = Math.PI / 2;
  bed.position.set(x, 0.04, z);
  bed.rotation.x = -0.16;
  parent.add(bed);
}

/** Pink swim ring with the neck and head of a flamingo. */
function addFlamingo(parent: THREE.Object3D, x: number, y: number, z: number): void {
  const pink = 0xf47fb0;
  ring(parent, 0.33, 0.13, pink, x, y, z).rotation.x = Math.PI / 2;
  partCylinder(parent, 0.055, 0.075, 0.5, plain(pink), x + 0.34, y + 0.32, z, 8);
  partSphere(parent, 0.1, plain(pink), x + 0.37, y + 0.6, z, 9, 7);
  partCylinder(parent, 0.012, 0.045, 0.14, plain(0x2b2b2b), x + 0.49, y + 0.57, z, 7).rotation.z = -1.9;
}

/** Between the left end of the front and the door; `half` is the distance from the middle of the shop to its front wall. */
export function addBeachMarketGoods(parent: THREE.Object3D, width: number, half: number): void {
  const group = new THREE.Group();
  const left = -width / 2 + 1.3;
  const wood = plain(0x7a5534);

  // The usual: fruit in crates, packs of water and a chest of ice cream
  partBox(group, 2.3, 0.5, 0.6, wood, left + 1.15, 0.25, half + 0.5);
  partBox(group, 2.3, 0.26, 0.5, wood, left + 1.15, 0.13, half + 1.05);
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = [left + 0.32 + (i % 4) * 0.56, i < 4 ? 0.58 : 0.34, half + (i < 4 ? 0.5 : 1.05)];
    for (let k = 0; k < 6; k++) partSphere(group, 0.095, plain(FRUIT[(i + (i > 3 ? 1 : 0)) % 4]), x - 0.16 + (k % 3) * 0.16, y, z - 0.09 + Math.floor(k / 3) * 0.17, 7, 5);
  }
  for (let i = 0; i < 12; i++) {
    const [x, z] = [left + 2.55 + (i % 4) * 0.13, half + 0.95 + Math.floor(i / 4) * 0.13];
    partCylinder(group, 0.055, 0.055, 0.32, plain(0xa9d8ea), x, 0.17, z, 7);
    partCylinder(group, 0.025, 0.025, 0.05, plain(0x1f6fb5), x, 0.355, z, 6);
  }
  partBox(group, 1.2, 0.82, 0.66, plain(0xf7f9fa), left + 3.85, 0.41, half + 0.95);
  partBox(group, 1.22, 0.2, 0.67, plain(0xd8342c), left + 3.85, 0.5, half + 0.955, false);
  partBox(group, 1.1, 0.05, 0.56, plain(0x8fb7c6), left + 3.85, 0.84, half + 0.95, false);

  // For the sea: beds along the window, rings on a post, and balls in a basket
  for (let i = 0; i < 5; i++) addSeaBed(group, left + 2.8 + i * 0.78, half + 0.42, BRIGHT[i]);
  const post = left + 5.1;
  partCylinder(group, 0.03, 0.03, 1.5, plain(0xb9c0c4), post, 0.75, half + 1, 6);
  for (let i = 0; i < 6; i++) ring(group, 0.26, 0.09, BRIGHT[(i + 1) % 5], post, 0.1 + i * 0.18, half + 1).rotation.x = Math.PI / 2;
  addFlamingo(group, post, 1.3, half + 1);
  const basket = left + 6.1;
  partCylinder(group, 0.38, 0.32, 0.6, plain(0x3f7fae), basket, 0.3, half + 0.95, 12);
  for (let i = 0; i < 5; i++) partSphere(group, 0.17, plain(BRIGHT[i]), basket + (i < 4 ? Math.cos(i * 1.57) * 0.2 : 0), i < 4 ? 0.68 : 0.88, half + 0.95 + (i < 4 ? Math.sin(i * 1.57) * 0.2 : 0), 10, 7);

  // Board with flippers, masks and snorkels
  const board = left + 7.35;
  partBox(group, 1.3, 1.5, 0.05, plain(0xf3efe4), board, 1.05, half + 0.32);
  for (let i = 0; i < 4; i++) {
    const x = board - 0.48 + i * 0.32;
    const color = plain(BRIGHT[(i >> 1) + 1]);
    partBox(group, 0.2, 0.36, 0.03, color, x, 0.58, half + 0.37, false);
    partBox(group, 0.11, 0.2, 0.09, color, x, 0.84, half + 0.39, false);
    partBox(group, 0.24, 0.14, 0.07, plain(0x1c2a33), x, 1.3, half + 0.38, false);
    partBox(group, 0.18, 0.09, 0.02, plain(0x9fd4e8), x, 1.3, half + 0.42, false);
    partCylinder(group, 0.017, 0.017, 0.32, plain(BRIGHT[i]), x + 0.1, 1.56, half + 0.37, 6);
  }
  // Closed parasols in a bin, and buckets for the sand
  partCylinder(group, 0.17, 0.15, 0.45, plain(0x44525c), board - 0.2, 0.225, half + 1, 10);
  for (let i = 0; i < 4; i++) partCylinder(group, 0.02, 0.055, 1.25, plain(BRIGHT[i]), board - 0.2 + Math.cos(i * 1.57) * 0.08, 0.85, half + 1 + Math.sin(i * 1.57) * 0.08, 6);
  for (let i = 0; i < 3; i++) partCylinder(group, 0.12, 0.085, 0.2, plain(BRIGHT[(i + 2) % 5]), board + 0.25 + (i % 2) * 0.27, 0.1 + (i === 2 ? 0.2 : 0), half + 1, 9);
  collapseVertexColored(group);
  parent.add(group);
}
