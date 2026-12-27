/** Mersin Deniz Müzesi beside the archaeology museum: a low white building with naval equipment in its yard. The front faces +Z. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel, partSphere } from '../items/common';
import { createSidewalkTexture, createSignTexture } from '../textures';
import { litWindows } from '../night';

const LABEL = 'Mersin Deniz Müzesi';
const PLOT = { width: 30, depth: 21 } as const;
const HOUSE = { width: 25, depth: 9, height: 5, z: -5.6 } as const;

function addAnchor(group: THREE.Group, steel: THREE.Material, base: THREE.Material, x: number, z: number): void {
  partBox(group, 2.8, 0.5, 1.4, base, x, 0.25, z);
  partBox(group, 0.26, 2.9, 0.26, steel, x, 2, z);
  partBox(group, 1.7, 0.2, 0.2, steel, x, 3, z);
  const arms = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 6, 16, Math.PI).rotateZ(Math.PI), steel);
  arms.position.set(x, 1.75, z);
  arms.castShadow = true;
  group.add(arms);
  for (const side of [-1, 1]) partBox(group, 0.5, 0.34, 0.4, steel, x + side * 1.12, 1.85, z).rotation.z = side * 0.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 14), steel);
  ring.position.set(x, 3.7, z);
  group.add(ring);
}

function addTorpedo(group: THREE.Group, body: THREE.Material, nose: THREE.Material, base: THREE.Material, x: number, z: number): void {
  partCylinder(group, 0.32, 0.32, 5, body, x, 1.1, z, 14).rotation.z = Math.PI / 2;
  partSphere(group, 0.32, nose, x - 2.5, 1.1, z);
  partCylinder(group, 0.32, 0.1, 0.9, body, x + 2.95, 1.1, z, 14).rotation.z = Math.PI / 2;
  partBox(group, 0.5, 1, 0.05, nose, x + 3.1, 1.1, z);
  partBox(group, 0.5, 0.05, 1, nose, x + 3.1, 1.1, z);
  for (const dx of [-1.5, 1.5]) partBox(group, 0.4, 0.85, 0.9, base, x + dx, 0.42, z);
}

function addMine(group: THREE.Group, body: THREE.Material, base: THREE.Material, x: number, z: number): void {
  partCylinder(group, 0.4, 0.5, 0.4, base, x, 0.2, z, 12);
  partSphere(group, 0.6, body, x, 0.95, z);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const horn = partCylinder(group, 0.05, 0.05, 0.22, body, x + Math.sin(angle) * 0.55, 1.3, z + Math.cos(angle) * 0.55, 5);
    horn.rotation.set(0.8, angle, 0, 'YXZ');
  }
}

export function buildNavalMuseum({ scene, colliders, buildings }: CityContext): void {
  const group = new THREE.Group();
  group.name = 'naval-museum';
  const paint = (color: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const white = paint(0xf3f4f1);
  const navy = paint(0x173a66, 0.6);
  const glass = litWindows(paint(0x2b4a5e, 0.15, 0.4));
  const steel = paint(0x4b545b, 0.5, 0.5);
  const grey = paint(0x8d9aa3, 0.6, 0.2);
  const red = paint(0xb5342c, 0.6);
  const stone = paint(0xc9c5b9, 0.9);
  const paving = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(6, 4), roughness: 0.88 });

  partBox(group, PLOT.width, 0.04, PLOT.depth, paving, 0, 0.02, 0, false);

  // Exhibition halls: a taller entrance between two wings with porthole windows
  const { width, depth, height, z } = HOUSE;
  const front = z + depth / 2;
  partBox(group, width, height, depth, white, 0, height / 2, z);
  partBox(group, width + 0.1, 0.7, depth + 0.1, navy, 0, 0.35, z, false);
  partBox(group, width + 0.6, 0.3, depth + 0.6, navy, 0, height + 0.12, z);
  partBox(group, 8.4, height + 1.5, 1, white, 0, (height + 1.5) / 2, front);
  partBox(group, 4, 2.9, 0.1, glass, 0, 1.5, front + 0.52, false);
  for (const x of [-2, 0, 2]) partBox(group, 0.1, 2.9, 0.16, steel, x, 1.5, front + 0.53, false);
  partBox(group, 5.4, 0.18, 1.7, navy, 0, 3.15, front + 1.2);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture('MERSİN DENİZ MÜZESİ', 'T.C. DENİZ KUVVETLERİ', '#173a66', '#ffffff', '#e2c268'), roughness: 0.5 });
  partPanel(group, 7.6, 1.9, sign, 0, 4.9, front + 0.52);
  partPanel(group, 7.6, 1.9, sign, 0, 3.2, z - depth / 2 - 0.02, Math.PI);
  for (const side of [-1, 1]) {
    for (const x of [5.6, 7.8, 10]) {
      partCylinder(group, 0.85, 0.85, 0.1, steel, side * x, 2.6, front + 0.03, 24).rotation.x = Math.PI / 2;
      partCylinder(group, 0.68, 0.68, 0.14, glass, side * x, 2.6, front + 0.04, 24).rotation.x = Math.PI / 2;
    }
    for (const x of [6.2, 9.8]) partBox(group, 2, 1.4, 0.08, glass, side * x, 2.5, z - depth / 2 - 0.02, false);
  }
  addBoxCollider(colliders, 0, z, width, depth, LABEL);
  addBoxCollider(colliders, 0, front, 8.4, 1, LABEL);
  buildings.push({ x: 0, z, width, depth, color: '#dfe6ea', label: LABEL });

  // Yard
  const solid = (x: number, at: number, w: number, d: number): void => addBoxCollider(colliders, x, at, w, d, 'müze bahçesi');
  addTorpedo(group, grey, red, stone, -9, 3.2);
  solid(-8.8, 3.2, 6.6, 1);
  addAnchor(group, steel, stone, 6.6, 3.6);
  solid(6.6, 3.6, 2.8, 1.4);
  for (const [x, at] of [[11.4, 2.6], [11.4, 5.4]]) {
    addMine(group, steel, stone, x, at);
    solid(x, at, 1.1, 1.1);
  }
  // Ship's radar on a mast
  partCylinder(group, 0.14, 0.2, 4.4, grey, -11.5, 2.2, 7.4, 8);
  partBox(group, 3, 0.9, 0.16, grey, -11.5, 4.7, 7.5).rotation.x = -0.15;
  solid(-11.5, 7.4, 0.5, 0.5);
  addFlagpole(group, 12.2, 8.6, 8.5, white);
  solid(12.2, 8.6, 0.3, 0.3);

  collapseByMaterial(group);
  scene.add(group);
}
