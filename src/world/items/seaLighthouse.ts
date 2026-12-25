import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { hipRoofGeometry } from '../landmarks/parts';
import { createSignTexture, createTerracottaRoofMaterial } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel, partSphere, twoSidedSign } from './common';
import { addLighthouseLamp } from './lighthouse';

const LABEL = 'Mersin Deniz Feneri';
const HOUSE = { width: 23, depth: 12, height: 3.9 } as const;
/** Middle of the tower, which grows out of the back of the roof. */
const TOWER = { x: -1.5, z: -1.6, height: 15.2, radius: 2.75 } as const;
/** An octagon with a flat side to the front. */
const EIGHTH = Math.PI / 8;

/**
 * Mersin Deniz Feneri: a white eight-sided tower with a glazed lantern, on the
 * low keeper's house with its red tiled roof, red plinth and shaded terrace.
 */
export function buildSeaLighthouse(scene: THREE.Scene, title: string, colliders: BoxCollider[], buildings: BuildingFootprint[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mersin-lighthouse';
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f5f0, roughness: 0.75 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa62f2a, roughness: 0.75 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2c3f4a, roughness: 0.18, metalness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd9dcdc, roughness: 0.45, metalness: 0.4 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x16243c, roughness: 0.2, metalness: 0.5 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.92 });
  const green = new THREE.MeshStandardMaterial({ color: 0x2c6b46, roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const tiles = createTerracottaRoofMaterial(1, 1);
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
    return part;
  };

  // --- Keeper's house
  const { width, depth, height } = HOUSE;
  const front = depth / 2;
  partBox(group, width, height, depth, white, 0, height / 2, 0);
  partBox(group, width + 0.12, 0.5, depth + 0.12, red, 0, 0.25, 0, false);
  partBox(group, width + 1.3, 0.14, depth + 1.3, white, 0, height + 0.02, 0);
  mesh(hipRoofGeometry(width + 1.5, depth + 1.5, 3.3), tiles, 0, height + 0.08, 0);
  const windowAt = (x: number, z: number, turned: boolean, w = 1.5): void => {
    const [wide, deep] = turned ? [0.1, w] : [w, 0.1];
    partBox(group, wide + (turned ? 0 : 0.24), 1.54, deep + (turned ? 0.24 : 0), steel, x, 2.25, z, false);
    partBox(group, wide + (turned ? 0.06 : 0), 1.3, deep + (turned ? 0 : 0.06), glass, x, 2.25, z, false);
  };
  for (const x of [-9.3, -6.9]) windowAt(x, front, false);
  for (const x of [-9, -5, 0, 5, 9]) windowAt(x, -front, false);
  for (const side of [-1, 1]) for (const z of [-3, 1.5]) windowAt(side * width / 2, z, true);

  // Terrace on the right under a red awning, with a glazed wall behind it
  partBox(group, 13.4, 0.16, 3.4, paving, 4.4, 0.1, front + 1.7, false);
  for (const x of [0, 2.4, 6.6, 9]) windowAt(x, front, false, 1.7);
  partBox(group, 1.15, 2.4, 0.12, glass, 4.5, 1.3, front + 0.02, false);
  partBox(group, 13.6, 0.14, 3.6, red, 4.4, 3.35, front + 1.75).rotation.x = 0.09;
  for (const x of [-2, 2.3, 6.6, 10.9]) {
    partCylinder(group, 0.06, 0.06, 3.1, steel, x, 1.65, front + 3.2, 6);
    addBoxCollider(colliders, x, front + 3.2, 0.2, 0.2, 'fener terası');
  }
  for (const x of [0.4, 8.4]) {
    partBox(group, 1.7, 0.08, 0.8, white, x, 0.92, front + 1.8);
    partBox(group, 0.12, 0.75, 0.6, steel, x, 0.52, front + 1.8, false);
    for (const dz of [-0.75, 0.75]) partBox(group, 1.5, 0.08, 0.36, wood, x, 0.6, front + 1.8 + dz);
    addBoxCollider(colliders, x, front + 1.8, 1.7, 1.6, 'fener masası');
  }

  // --- Tower
  const { x: tx, z: tz, height: top, radius } = TOWER;
  mesh(new THREE.CylinderGeometry(radius * 0.93, radius, top, 8).rotateY(EIGHTH), white, tx, top / 2, tz);
  const face = (y: number): number => radius * (1 - (0.07 * y) / top) * Math.cos(EIGHTH);
  for (const y of [8.2, 12]) partBox(group, 0.62, 0.95, 0.12, glass, tx, y, tz + face(y), false);
  // Corbelled gallery with a rail and solar panels leaning on it
  mesh(new THREE.CylinderGeometry(3.45, 2.6, 0.7, 8).rotateY(EIGHTH), white, tx, top + 0.1, tz);
  mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.18, 8).rotateY(EIGHTH), white, tx, top + 0.52, tz);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    partCylinder(group, 0.035, 0.035, 1.05, steel, tx + Math.sin(angle) * 3.2, top + 1.1, tz + Math.cos(angle) * 3.2, 5);
  }
  for (const y of [1.1, 1.6]) mesh(new THREE.TorusGeometry(3.2, 0.04, 5, 32).rotateX(Math.PI / 2), steel, tx, top + y, tz);
  for (const angle of [-0.9, 0, 0.9, Math.PI]) {
    mesh(new THREE.BoxGeometry(1.05, 1.35, 0.07).rotateX(-0.32).rotateY(angle), panel, tx + Math.sin(angle) * 3.42, top + 1.15, tz + Math.cos(angle) * 3.42);
  }
  // Lantern: white base, tall panes between white bars, dome, vane and mast
  const lantern = top + 0.6;
  partCylinder(group, 1.75, 1.75, 1.1, white, tx, lantern + 0.55, tz, 16);
  partCylinder(group, 1.5, 1.5, 2, glass, tx, lantern + 2.1, tz, 16);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + EIGHTH;
    partBox(group, 0.13, 2, 0.13, white, tx + Math.sin(angle) * 1.55, lantern + 2.1, tz + Math.cos(angle) * 1.55, false).rotation.y = angle;
  }
  addLighthouseLamp(group, tx, lantern + 2.1, tz, 1.56, 0.62);
  partCylinder(group, 1.95, 1.85, 0.26, white, tx, lantern + 3.2, tz, 16);
  mesh(new THREE.SphereGeometry(1.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), white, tx, lantern + 3.3, tz);
  partSphere(group, 0.42, white, tx, lantern + 4.75, tz);
  partCylinder(group, 0.04, 0.05, 2.1, steel, tx, lantern + 5.9, tz, 6);
  partBox(group, 1.5, 0.05, 0.05, steel, tx, lantern + 6.1, tz, false);
  partBox(group, 0.05, 0.05, 1.1, steel, tx, lantern + 6.1, tz, false);
  partCylinder(group, 0.03, 0.05, 5.4, steel, tx + 1.3, lantern + 6, tz - 0.6, 6);

  // --- Front garden: name board, flags and the green lamp post
  const board = twoSidedSign(createSignTexture(title, 'KIYI EMNİYETİ', '#1b5fa8', '#ffffff', '#ffffff'), 0.45);
  partPanel(group, 4.6, 1.2, board, -9.6, 2, 9.1);
  for (const x of [-11.7, -7.5]) partCylinder(group, 0.06, 0.06, 2.6, steel, x, 1.3, 9.05, 6);
  addBoxCollider(colliders, -9.6, 9.1, 4.6, 0.3, 'fener tabelası');
  for (const x of [-15.6, -13.6]) {
    addFlagpole(group, x, 7, 8, steel);
    addBoxCollider(colliders, x, 7, 0.3, 0.3, 'bayrak direği');
  }
  partCylinder(group, 0.06, 0.09, 4.6, green, 14.6, 2.3, 8.2, 8);
  partSphere(group, 0.22, white, 14.6, 4.7, 8.2);
  addBoxCollider(colliders, 14.6, 8.2, 0.3, 0.3, 'lamba');
  collapseByMaterial(group);
  scene.add(group);

  for (const [species, x, z] of [['palm', -15, -6.5], ['palm', 14.8, -6.5], ['date-palm', 15, 3], ['oleander', -5, 8.4], ['oleander', -13.4, 2.6]] as const) {
    scene.add(buildTree(species, x, 0, z, { colliders }));
  }
  addBoxCollider(colliders, 0, 0, width, depth, LABEL);
  buildings.push({ x: 0, z: 0, width, depth, color: '#b4553c', label: LABEL });
  return group;
}
