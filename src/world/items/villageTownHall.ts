/** The small town hall of Çamlıyayla, facing +Z: two floors below a tiled roof, and a bust of Atatürk in the front yard. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addMesh, archPanelGeometry, ashlarGeometry, hipRoofGeometry } from '../landmarks/parts';
import { buildTree } from '../props';
import { createLimestoneMaterial, createSignTexture, createTerracottaRoofMaterial } from '../textures';
import { buildAtaturkBust } from './ataturkBust';
import { addBoxCollider, addFlagpole, collapseVertexColored, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const WIDTH = 15;
const DEPTH = 9;
const FLOOR = 3.3;
const PLINTH = 0.6;
const PORCH = 2.4;

export function buildVillageTownHall(city: CityContext, width: number, depth: number, title: string): void {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'village-town-hall';
  scene.add(group);
  const paint = (color: number, roughness = 0.85): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });
  const stone = createLimestoneMaterial('#cbb48c', 1, 1);
  const wall = paint(0xf3e6cb);
  const white = paint(0xf8f5ec);
  const wood = paint(0x6b4326);
  const glass = litWindows(paint(0x2f4854, 0.2));
  const steel = paint(0xdfe3e6, 0.35);
  const tiles = createTerracottaRoofMaterial(1, 1);
  tiles.side = THREE.DoubleSide;

  // To the right of the yard with the bust
  const cx = width / 2 - WIDTH / 2 - 0.8;
  const cz = -depth / 2 + DEPTH / 2 + 1;
  const front = cz + DEPTH / 2;
  const top = PLINTH + FLOOR * 2;
  addMesh(group, ashlarGeometry(WIDTH + 0.4, PLINTH, DEPTH + 0.4), stone, cx, PLINTH / 2, cz);
  addMesh(group, ashlarGeometry(WIDTH, FLOOR, DEPTH), stone, cx, PLINTH + FLOOR / 2, cz);
  partBox(group, WIDTH, FLOOR, DEPTH, wall, cx, PLINTH + FLOOR * 1.5, cz);
  partBox(group, WIDTH + 0.3, 0.22, DEPTH + 0.3, white, cx, PLINTH + FLOOR, cz);
  partBox(group, WIDTH + 1.3, 0.24, DEPTH + 1.3, white, cx, top + 0.1, cz);
  addMesh(group, hipRoofGeometry(WIDTH + 1.4, DEPTH + 1.4, 2.4), tiles, cx, top + 0.22, cz);

  /** Arched window with a white frame, on the wall that `rotY` looks out of. */
  const window = (x: number, y: number, z: number, rotY = 0): void => {
    const [dx, dz] = [Math.sin(rotY), Math.cos(rotY)];
    addMesh(group, archPanelGeometry(1.5, 2.1), white, x + dx * 0.03, y - 0.1, z + dz * 0.03).rotation.y = rotY;
    addMesh(group, archPanelGeometry(1.2, 1.85), glass, x + dx * 0.05, y, z + dz * 0.05).rotation.y = rotY;
  };
  for (const y of [PLINTH + 0.8, PLINTH + FLOOR + 0.75]) {
    for (const x of [-5.6, -3.2, 3.2, 5.6]) window(cx + x, y, front);
    for (const x of [-5, 0, 5]) window(cx + x, y, cz - DEPTH / 2, Math.PI);
    for (const z of [-2.2, 2.2]) for (const side of [-1, 1]) window(cx + (side * WIDTH) / 2, y, cz + z, (side * Math.PI) / 2);
  }

  // Porch on four columns with a balcony on top; the name of the town hangs on its railing
  const porchZ = front + PORCH / 2;
  partBox(group, 5, PLINTH, PORCH, white, cx, PLINTH / 2, porchZ);
  for (let i = 0; i < 3; i++) partBox(group, 5, PLINTH - 0.15 * (i + 1), 0.34, stone, cx, (PLINTH - 0.15 * (i + 1)) / 2, front + PORCH + 0.17 + i * 0.34);
  for (const x of [-2.2, -1, 1, 2.2]) partCylinder(group, 0.14, 0.17, FLOOR - 0.1, white, cx + x, PLINTH + FLOOR / 2, front + PORCH - 0.3, 12);
  partBox(group, 5.2, 0.22, PORCH + 0.1, white, cx, PLINTH + FLOOR, porchZ);
  addMesh(group, archPanelGeometry(1.9, 2.8), wood, cx, PLINTH, front + 0.05);
  addMesh(group, archPanelGeometry(1.3, 2.4), wood, cx, PLINTH + FLOOR + 0.1, front + 0.05);
  const deck = PLINTH + FLOOR + 0.1;
  for (const side of [-1, 1]) partBox(group, 0.1, 0.95, PORCH, white, cx + side * 2.5, deck + 0.48, porchZ);
  partBox(group, 7.4, 1.05, 0.14, white, cx, deck + 0.52, front + PORCH);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'T.C.', '#8f1d22', '#ffffff', '#f2d98a'), roughness: 0.5 });
  partPanel(group, 7.2, 0.95, sign, cx, deck + 0.52, front + PORCH + 0.08);
  addBoxCollider(colliders, cx, cz, WIDTH, DEPTH, title);
  addBoxCollider(colliders, cx, porchZ, 5, PORCH, 'town hall porch');
  buildings.push({ x: cx, z: cz, width: WIDTH, depth: DEPTH, color: '#f3e6cb', label: title });

  // Front yard
  const bustX = -width / 2 + 4.6;
  buildAtaturkBust(scene, bustX, 3, colliders);
  scene.add(buildTree('pine', -width / 2 + 2.4, 0.1, -depth / 2 + 3, { colliders, scale: 0.9 }));
  scene.add(buildTree('oleander', width / 2 - 1.8, 0.1, depth / 2 - 2.6, { colliders }));
  for (const x of [cx - 5.4, cx + 4.6]) {
    partBox(group, 2, 0.08, 0.55, wood, x, 0.55, front + 2);
    partBox(group, 2, 0.5, 0.07, wood, x, 0.86, front + 1.74);
    for (const side of [-0.8, 0.8]) partBox(group, 0.1, 0.55, 0.5, steel, x + side, 0.28, front + 2);
    addBoxCollider(colliders, x, front + 2, 2, 0.6, 'bench');
  }
  addFlagpole(group, cx + 3.6, depth / 2 - 1.5, 8, steel);
  addBoxCollider(colliders, cx + 3.6, depth / 2 - 1.5, 0.3, 0.3, 'flagpole');
  collapseVertexColored(group);
}
