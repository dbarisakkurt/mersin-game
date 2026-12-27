import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { buildParkedCar } from './parkedCar';
import { litWindows } from '../night';

const HALL = { width: 72, depth: 38, height: 9, x: -14, z: -14 };
const OFFICE = { width: 22, depth: 13, height: 7.4, x: 41, z: 13 };
const GATE_X = 14;
const GATE_WIDTH = 11;

/** Saw-tooth roof: `teeth` steep windows to the north-east side, each with a long slope behind it. */
function sawRoof(teeth: number, metal: THREE.Material, glass: THREE.Material, parent: THREE.Object3D): void {
  const step = HALL.width / teeth;
  const rise = 3.2;
  for (let i = 0; i < teeth; i++) {
    const outline = new THREE.Shape([[0, 0], [step, 0], [step, rise]].map(([x, y]) => new THREE.Vector2(x, y)));
    const tooth = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: HALL.depth, bevelEnabled: false }), metal);
    tooth.position.set(HALL.x - HALL.width / 2 + i * step, HALL.height, HALL.z - HALL.depth / 2);
    tooth.castShadow = true;
    tooth.receiveShadow = true;
    parent.add(tooth);
    partBox(parent, 0.08, rise - 0.7, HALL.depth - 2, glass, tooth.position.x + step + 0.03, HALL.height + rise / 2, HALL.z, false);
  }
}

/** Articulated lorry backed up to a dock; the cab points to +Z. */
function addLorry(parent: THREE.Object3D, x: number, z: number, cabColor: number, box: THREE.Material, dark: THREE.Material, glass: THREE.Material): void {
  const cab = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.35, metalness: 0.2 });
  partBox(parent, 2.5, 2.7, 12.6, box, x, 2.6, z);
  partBox(parent, 2.4, 0.25, 12.4, dark, x, 1.12, z);
  partBox(parent, 2.45, 2.5, 2.1, cab, x, 2.1, z + 8.4);
  partBox(parent, 2.3, 0.6, 1.5, cab, x, 3.6, z + 8.1);
  partBox(parent, 2.2, 0.95, 0.08, glass, x, 2.6, z + 9.46, false);
  partBox(parent, 2.45, 0.5, 0.2, dark, x, 0.75, z + 9.45);
  partBox(parent, 1.5, 0.5, 0.06, dark, x, 1.5, z + 9.47, false);
  partBox(parent, 1, 0.3, 6, dark, x, 0.85, z + 6);
  for (const side of [-1, 1]) {
    partBox(parent, 0.06, 0.8, 1.1, glass, x + side * 1.23, 2.6, z + 8.6, false);
    for (const wz of [-4.8, -3.6, -2.4, 6, 8.5]) partCylinder(parent, 0.5, 0.5, 0.32, dark, x + side * 1.05, 0.5, z + wz, 16).rotation.z = Math.PI / 2;
  }
}

/** The same lorry parked along X, its cab pointing to +X. */
export function parkLorry(parent: THREE.Object3D, colliders: BoxCollider[], x: number, z: number, cabColor: number, box: THREE.Material, dark: THREE.Material, glass: THREE.Material): void {
  const lorry = new THREE.Group();
  addLorry(lorry, 0, 0, cabColor, box, dark, glass);
  lorry.position.set(x, 0, z);
  lorry.rotation.y = Math.PI / 2;
  parent.add(lorry);
  addBoxCollider(colliders, x + 1.6, z, 16, 2.6, 'kamyon');
}

/**
 * Citrus juice factory of the plain: a long hall with a saw-tooth roof and
 * loading docks, steel tanks and a banded chimney behind it, offices beside the
 * gate, and crates of oranges in the yard. The road is at +Z.
 */
export function buildFactory(scene: THREE.Object3D, width: number, depth: number, title: string, colliders: BoxCollider[], buildings: BuildingFootprint[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'factory';
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: 0.96 });
  const wall = new THREE.MeshStandardMaterial({ color: 0xe3e1d8, roughness: 0.72 });
  const seam = new THREE.MeshStandardMaterial({ color: 0xc9c7bd, roughness: 0.8 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe07a1f, roughness: 0.6 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x9aa3a6, roughness: 0.55, metalness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc4cacd, roughness: 0.32, metalness: 0.65 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24292c, roughness: 0.75 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x35525f, roughness: 0.15, metalness: 0.5 }));
  const shutter = new THREE.MeshStandardMaterial({ color: 0x7b878c, roughness: 0.6, metalness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xa47a4b, roughness: 0.9 });
  const fruit = new THREE.MeshStandardMaterial({ color: 0xf08c1a, roughness: 0.8, flatShading: true });
  const front = depth / 2;

  partBox(group, width, 0.04, depth, asphalt, 0, 0.02, 0, false);
  // Way in from the road, across the verge and the pavement
  partBox(group, GATE_WIDTH, 0.05, 11, asphalt, GATE_X, 0.03, front + 5.5, false);

  // Production hall
  const hallFront = HALL.z + HALL.depth / 2;
  partBox(group, HALL.width, HALL.height, HALL.depth, wall, HALL.x, HALL.height / 2, HALL.z);
  partBox(group, HALL.width + 0.2, 1, HALL.depth + 0.2, orange, HALL.x, HALL.height - 0.5, HALL.z);
  partBox(group, HALL.width + 0.15, 0.9, HALL.depth + 0.15, seam, HALL.x, 0.45, HALL.z);
  for (let x = -HALL.width / 2 + 3; x < HALL.width / 2; x += 6) partBox(group, 0.14, HALL.height - 1, 0.1, seam, HALL.x + x, HALL.height / 2, hallFront + 0.03, false);
  sawRoof(6, roof, glass, group);
  addBoxCollider(colliders, HALL.x, HALL.z, HALL.width, HALL.depth, title);
  buildings.push({ x: HALL.x, z: HALL.z, width: HALL.width, depth: HALL.depth, color: '#c9c7bd', label: title });
  const board = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: title, size: 92, color: '#ffffff' }], '#c9611a', '#f7d9a8', 1536, 160), roughness: 0.5,
  });
  partPanel(group, 34, 3.4, board, HALL.x - 12, 6.2, hallFront + 0.14);

  // Loading docks under a canopy, two of them in use
  for (let dock = 0; dock < 5; dock++) {
    const x = HALL.x - 28 + dock * 9;
    partBox(group, 3.4, 3.4, 0.12, shutter, x, 2.7, hallFront + 0.1, false);
    partBox(group, 3.9, 0.3, 0.3, dark, x, 4.5, hallFront + 0.15, false);
    partBox(group, 3.4, 1, 0.5, dark, x, 0.5, hallFront + 0.25);
  }
  for (const [dock, color] of [[1, 0x2a5a9a], [3, 0xb8322a]]) {
    const x = HALL.x - 28 + dock * 9;
    addLorry(group, x, hallFront + 7, color, white, dark, glass);
    addBoxCollider(colliders, x, hallFront + 8.5, 2.6, 16.4, 'kamyon');
  }

  // Offices with bands of windows
  partBox(group, OFFICE.width, OFFICE.height, OFFICE.depth, white, OFFICE.x, OFFICE.height / 2, OFFICE.z);
  for (const y of [2, 5.4]) partBox(group, OFFICE.width + 0.1, 1.5, OFFICE.depth + 0.1, glass, OFFICE.x, y, OFFICE.z, false);
  for (let x = -OFFICE.width / 2 + 2.2; x < OFFICE.width / 2; x += 2.2) {
    for (const side of [-1, 1]) partBox(group, 0.14, OFFICE.height - 0.6, 0.12, white, OFFICE.x + x, OFFICE.height / 2, OFFICE.z + side * (OFFICE.depth / 2 + 0.08), false);
  }
  partBox(group, OFFICE.width + 0.8, 0.4, OFFICE.depth + 0.8, orange, OFFICE.x, OFFICE.height + 0.15, OFFICE.z);
  partBox(group, 5, 0.2, 2.6, orange, OFFICE.x - 5, 3.1, OFFICE.z + OFFICE.depth / 2 + 1.3);
  partBox(group, 2.6, 2.6, 0.2, dark, OFFICE.x - 5, 1.3, OFFICE.z + OFFICE.depth / 2 + 0.1, false);
  addBoxCollider(colliders, OFFICE.x, OFFICE.z, OFFICE.width, OFFICE.depth, title);
  buildings.push({ x: OFFICE.x, z: OFFICE.z, width: OFFICE.width, depth: OFFICE.depth, color: '#f3f1ea' });

  // Juice tanks with a pipe bridge to the hall
  for (let i = 0; i < 6; i++) {
    const [x, z] = [32 + (i % 3) * 9, -32 + Math.floor(i / 3) * 10];
    partCylinder(group, 3.4, 3.4, 10, steel, x, 5.6, z, 24);
    partCylinder(group, 0.5, 3.4, 1.2, steel, x, 11.2, z, 24);
    partCylinder(group, 3.44, 3.44, 0.35, orange, x, 8.6, z, 24);
    for (const a of [0.8, 2.4, 4, 5.5]) partBox(group, 0.25, 0.8, 0.25, dark, x + Math.cos(a) * 3, 0.4, z + Math.sin(a) * 3, false);
    addBoxCollider(colliders, x, z, 6.2, 6.2, 'tank');
  }
  for (const y of [6.6, 7.1]) {
    partCylinder(group, 0.16, 0.16, 32, steel, 37, y, -27, 8).rotation.z = Math.PI / 2;
    partCylinder(group, 0.12, 0.12, 14, steel, 45.5, y, -27, 8).rotation.x = Math.PI / 2;
  }
  // Boiler house and chimney with warning bands
  partBox(group, 9, 5, 8, seam, 32, 2.5, -8);
  partBox(group, 9.4, 0.3, 8.4, roof, 32, 5.1, -8);
  addBoxCollider(colliders, 32, -8, 9, 8, 'kazan dairesi');
  for (let band = 0; band < 8; band++) {
    const [low, high] = [1.25 - band * 0.06, 1.19 - band * 0.06];
    partCylinder(group, high, low, 3.6, band < 5 ? white : band % 2 ? red : white, 40, 1.8 + band * 3.6, -8, 18);
  }
  partCylinder(group, 0.86, 0.86, 0.4, dark, 40, 29, -8, 18);
  addBoxCollider(colliders, 40, -8, 2.6, 2.6, 'baca');

  // Crates of oranges waiting in the yard
  for (let i = 0; i < 14; i++) {
    const [x, z] = [-44 + (i % 7) * 1.7, 27 + Math.floor(i / 7) * 1.9];
    const levels = 1 + ((i * 5) % 3);
    for (let level = 0; level < levels; level++) partBox(group, 1.3, 0.72, 1.3, wood, x, 0.42 + level * 0.78, z);
    const heap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), fruit);
    heap.position.set(x, 0.78 + (levels - 1) * 0.78, z);
    group.add(heap);
  }
  addBoxCollider(colliders, -38.9, 28, 12, 3.6, 'portakal kasaları');

  // Fence on all sides, gatehouse and barrier
  const half = width / 2 - 0.5;
  const rail = (x: number, z: number, length: number, alongX: boolean): void => {
    partBox(group, alongX ? length : 0.3, 0.5, alongX ? 0.3 : length, seam, x, 0.25, z);
    for (const y of [1.1, 1.6, 2.1]) partBox(group, alongX ? length : 0.05, 0.05, alongX ? 0.05 : length, shutter, x, y, z, false);
    const posts = Math.round(length / 4);
    for (let i = 0; i <= posts; i++) {
      const at = -length / 2 + (i * length) / posts;
      partBox(group, 0.09, 1.8, 0.09, shutter, x + (alongX ? at : 0), 1.3, z + (alongX ? 0 : at), false);
    }
    addBoxCollider(colliders, x, z, alongX ? length : 0.4, alongX ? 0.4 : length, 'fabrika çiti');
  };
  rail(0, -front + 0.5, half * 2, true);
  for (const side of [-1, 1]) {
    rail(side * half, 0, depth - 1, false);
    const inner = GATE_X + (side * GATE_WIDTH) / 2;
    rail((inner + side * half) / 2, front - 0.5, Math.abs(side * half - inner), true);
  }
  partBox(group, 3, 2.8, 3, white, GATE_X + GATE_WIDTH / 2 + 2.2, 1.4, front - 3);
  partBox(group, 3.04, 1, 3.04, glass, GATE_X + GATE_WIDTH / 2 + 2.2, 1.7, front - 3, false);
  partBox(group, 3.8, 0.25, 3.8, orange, GATE_X + GATE_WIDTH / 2 + 2.2, 2.9, front - 3);
  addBoxCollider(colliders, GATE_X + GATE_WIDTH / 2 + 2.2, front - 3, 3, 3, 'güvenlik kulübesi');
  partBox(group, 0.4, 1.1, 0.4, orange, GATE_X + GATE_WIDTH / 2 - 0.2, 0.55, front - 2.5);
  // The barrier stands open
  for (let part = 0; part < 6; part++) partBox(group, 0.12, 0.8, 0.08, part % 2 ? red : white, GATE_X + GATE_WIDTH / 2 - 0.2, 1.5 + part * 0.8, front - 2.5, false);
  const pole = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.35, metalness: 0.8 });
  addFlagpole(group, 26, front - 5, 11, pole);

  collapseByMaterial(group);
  for (const [i, body, paint] of [[0, 'sedan', '#ecebe7'], [1, 'classic', '#5f7f95'], [2, 'van', '#efeeea'], [4, 'hatchback', '#8d1f1c'], [5, 'suv', '#8f969b']] as const) {
    buildParkedCar(group, 33 + i * 3.4, 27, Math.PI / 2, colliders, { body, paint, plate: `33 FBR ${20 + i}` });
  }
  for (const x of [-52, -40, -28, -16, -4]) group.add(buildTree('cypress', x, 0, front - 3, { colliders }));
  scene.add(group);
  return group;
}
