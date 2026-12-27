/** Village restaurant where the guests grill for themselves: a house with a fenced garden, a table and a charcoal grill for everyone. Facing +Z. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { GRILL_BENCH, GRILL_GARDEN, GRILL_HOUSE, GRILL_OFFSET, GRILL_TABLES } from '../grillGarden';
import { addSteam } from '../steam';
import { createSignTexture } from '../textures';
import type { VillageHouse } from '../villages';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance } from './common';
import { buildMountainHouse } from './villageHouse';

const VIEW_DISTANCE = 350;
const paint = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });

function addTable(group: THREE.Group, x: number, z: number, wood: THREE.Material, dark: THREE.Material): void {
  partBox(group, 2.1, 0.07, 0.86, wood, x, 0.77, z);
  partBox(group, 2.12, 0.012, 0.44, paint(0xb3332b), x, 0.812, z, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.1, 0.74, 0.6, dark, x + side * 0.8, 0.37, z);
    partBox(group, 2.1, 0.06, 0.32, wood, x, GRILL_BENCH.height - 0.03, z + side * GRILL_BENCH.z);
    for (const end of [-0.8, 0.8]) partBox(group, 0.08, 0.4, 0.26, dark, x + end, 0.2, z + side * GRILL_BENCH.z, false);
  }
  // Plates, a bowl of salad, bread and ayran
  for (const dx of [-0.65, 0.65]) for (const dz of [-0.26, 0.26]) {
    partCylinder(group, 0.13, 0.1, 0.02, paint(0xf7f5ee), x + dx, 0.83, z + dz, 12);
    partCylinder(group, 0.035, 0.03, 0.12, paint(0xfbfbf6), x + dx + 0.2, 0.87, z + dz, 8);
  }
  partCylinder(group, 0.16, 0.1, 0.08, paint(0xe8e2d2), x, 0.86, z, 12);
  for (let i = 0; i < 6; i++) partSphere(group, 0.05, paint(i % 2 ? 0x5a9a3c : 0xcf3a28), x + Math.cos(i) * 0.08, 0.91, z + Math.sin(i) * 0.08, 6, 4);
  partBox(group, 0.3, 0.07, 0.16, paint(0xc98a45), x - 0.32, 0.85, z, false);
}

/** Trough of glowing charcoal on legs, with skewers, meatballs and peppers on the grid. */
function addGrill(group: THREE.Group, x: number, z: number, iron: THREE.Material): void {
  partBox(group, 0.62, 0.2, 0.95, iron, x, 0.74, z);
  partBox(group, 0.54, 0.02, 0.87, paint(0xe2551c), x, 0.845, z, false);
  for (const dx of [-0.26, 0.26]) for (const dz of [-0.42, 0.42]) partBox(group, 0.05, 0.66, 0.05, iron, x + dx, 0.33, z + dz, false);
  for (let i = 0; i < 5; i++) {
    const at = z - 0.36 + i * 0.13;
    partBox(group, 0.8, 0.015, 0.015, paint(0xb9c0c4), x, 0.89, at, false);
    for (let k = 0; k < 4; k++) partBox(group, 0.09, 0.06, 0.07, paint(k === 2 ? 0x4f8a35 : 0x7a3b1d), x - 0.18 + k * 0.12, 0.9, at, false);
  }
  for (let i = 0; i < 4; i++) partCylinder(group, 0.05, 0.05, 0.035, paint(0x6b3417), x - 0.2 + i * 0.13, 0.89, z + 0.34, 8);
  addSteam(group, x, 0.95, z, 0.4, 0.7);
}

function addFence(group: THREE.Group, wood: THREE.Material, city: CityContext): void {
  const { minX, maxX, minZ, maxZ, gate } = GRILL_GARDEN;
  const middle = (minX + maxX) / 2;
  const rail = (fromX: number, fromZ: number, toX: number, toZ: number): void => {
    const [w, d] = [Math.abs(toX - fromX), Math.abs(toZ - fromZ)];
    const [x, z] = [(fromX + toX) / 2, (fromZ + toZ) / 2];
    for (const y of [0.4, 0.8]) partBox(group, w || 0.06, 0.09, d || 0.06, wood, x, y, z, false);
    const posts = Math.max(1, Math.round(Math.max(w, d) / 1.7));
    for (let i = 0; i <= posts; i++) partBox(group, 0.11, 1, 0.11, wood, fromX + ((toX - fromX) * i) / posts, 0.5, fromZ + ((toZ - fromZ) * i) / posts);
    addBoxCollider(city.colliders, x, z, w || 0.2, d || 0.2, 'garden fence');
  };
  rail(minX, maxZ, middle - gate / 2, maxZ);
  rail(middle + gate / 2, maxZ, maxX, maxZ);
  rail(maxX, minZ, maxX, maxZ);
  rail(minX, minZ, maxX, minZ);
}

export function buildGrillRestaurant(city: CityContext, { look, named, seed }: Pick<VillageHouse, 'look' | 'named' | 'seed'>): void {
  const { scene, colliders, buildings } = city;
  const house = new THREE.Group();
  house.position.set(GRILL_HOUSE.x, 0, GRILL_HOUSE.z);
  buildMountainHouse(house, { look, named, seed });
  scene.add(house);
  addBoxCollider(colliders, GRILL_HOUSE.x, GRILL_HOUSE.z, GRILL_HOUSE.width, GRILL_HOUSE.depth, named?.name ?? 'restaurant');
  buildings.push({ ...GRILL_HOUSE, color: look.wall, label: named?.name });

  const group = new THREE.Group();
  group.name = 'grill-garden';
  const wood = paint(0x9a6a3c);
  const dark = paint(0x5e3f26);
  const iron = paint(0x2f3336);
  const { minX, maxX, minZ, maxZ, gate } = GRILL_GARDEN;
  const middle = (minX + maxX) / 2;
  partBox(group, maxX - minX, 0.3, maxZ - minZ, paint(0xb7a68a), middle, -0.1, (minZ + maxZ) / 2, false);
  for (const { x, z } of GRILL_TABLES) {
    addTable(group, x, z, wood, dark);
    addGrill(group, x + GRILL_OFFSET, z, iron);
    addBoxCollider(colliders, x, z, 2.1, 1.9, 'grill table');
    addBoxCollider(colliders, x + GRILL_OFFSET, z, 0.7, 1, 'grill');
  }
  addFence(group, dark, city);

  // The meat is chosen at the counter in the back
  const back = minZ + 0.8;
  partBox(group, 3.4, 0.9, 0.8, paint(0xf1efe8), middle, 0.45, back);
  partBox(group, 3.3, 0.04, 0.7, paint(0xd5dcdf), middle, 0.92, back, false);
  for (let i = 0; i < 18; i++) partBox(group, 0.26, 0.07, 0.17, paint([0xb5302c, 0x8f2622, 0xd98a78][i % 3]), middle - 1.4 + (i % 9) * 0.35, 0.97, back + (i < 9 ? -0.16 : 0.14), false);
  addBoxCollider(colliders, middle, back, 3.4, 0.8, 'meat counter');

  // Sign across the gate
  for (const side of [-1, 1]) {
    partBox(group, 0.2, 3.7, 0.2, dark, middle + side * (gate / 2 + 0.1), 1.85, maxZ);
    addBoxCollider(colliders, middle + side * (gate / 2 + 0.1), maxZ, 0.24, 0.24, 'garden gate');
  }
  partBox(group, 5.4, 1.42, 0.26, dark, middle, 3.15, maxZ);
  collapseVertexColored(group);
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  if (!named) return;
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(named.name, named.sub, look.accent, '#ffffff', '#f7e2b0'), roughness: 0.5 });
  partPanel(scene, 5.2, 1.3, sign, middle, 3.15, maxZ + 0.15);
}
