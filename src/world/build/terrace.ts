/** Tables and chairs that a café or restaurant puts out on the pavement. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, setViewDistance } from '../items/common';

const SPACING = 3.4;
/** Tables and chairs are too small to see from further away. */
const VIEW_DISTANCE = 260;

/** One row `distance` metres in front of the shop window, clear of the door to the flats and of the kerb, so that people can still pass. */
export function buildTerrace(scene: THREE.Object3D, colliders: BoxCollider[], spec: ShopBuildingSpec, faceDist: number, distance = 2.7): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cafe-terrace';
  const paint = (color: THREE.ColorRepresentation): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
  const [wood, metal, cloth, canopy, pale, plant] = [paint(0x9a6a3e), paint(0x2d3035), paint(spec.awningB), paint(spec.awningA), paint(0xf6f3ea), paint(0x3f7a3a)];
  const z = faceDist + distance;
  const tables = Math.floor((spec.width - 3) / SPACING);
  for (let i = 0; i < tables; i++) {
    const x = 0.9 + (i - (tables - 1) / 2) * SPACING;
    partCylinder(group, 0.05, 0.05, 0.74, metal, x, 0.37, z, 6);
    partCylinder(group, 0.3, 0.34, 0.05, metal, x, 0.03, z, 10);
    partBox(group, 0.95, 0.05, 0.95, cloth, x, 0.76, z);
    // Two plates and glasses
    for (const side of [-1, 1]) {
      partCylinder(group, 0.12, 0.1, 0.02, pale, x + side * 0.24, 0.795, z, 10);
      partCylinder(group, 0.035, 0.03, 0.11, canopy, x + side * 0.24, 0.84, z + 0.24, 6);
      // Chairs face the table from both sides
      const seat = x + side * 0.92;
      partBox(group, 0.44, 0.05, 0.44, wood, seat, 0.46, z);
      partBox(group, 0.05, 0.5, 0.44, wood, seat + side * 0.2, 0.74, z);
      for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) partBox(group, 0.04, 0.46, 0.04, metal, seat + dx, 0.23, z + dz, false);
    }
    addBoxCollider(colliders, x, z, 2.3, 0.95, 'kafe masası');
    // A parasol over every second table
    if (i % 2 === 0) {
      partCylinder(group, 0.03, 0.03, 2.6, metal, x, 1.3, z, 6);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.5, 8), canopy);
      top.position.set(x, 2.75, z);
      top.castShadow = true;
      group.add(top);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (spec.width / 2 - 0.5);
    partBox(group, 0.6, 0.55, 1.5, wood, x, 0.28, z);
    partBox(group, 0.5, 0.45, 1.4, plant, x, 0.75, z);
    addBoxCollider(colliders, x, z, 0.6, 1.5, 'saksı');
  }
  collapseVertexColored(group, 0.75, 0.03);
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  return group;
}
