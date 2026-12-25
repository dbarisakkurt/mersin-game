import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder } from './common';

/** Small farm tractor with a sun roof and a plough behind. The bonnet points along +X. */
export function buildTractor(scene: THREE.Object3D, paint: string, colliders?: BoxCollider[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'tractor';
  const body = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.42, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24282b, roughness: 0.8 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.95 });
  const pale = new THREE.MeshStandardMaterial({ color: 0xe6e0d0, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8f92, roughness: 0.45, metalness: 0.7 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf6f1dc, roughness: 0.2 });

  // Bonnet with grille and lamps, gearbox, seat and mudguards
  partBox(group, 1.75, 0.62, 0.66, body, 0.95, 1.2, 0);
  partBox(group, 1.6, 0.06, 0.5, pale, 0.95, 1.54, 0, false);
  partBox(group, 0.05, 0.5, 0.56, dark, 1.84, 1.2, 0, false);
  partBox(group, 2.6, 0.4, 0.42, dark, 0.4, 0.75, 0);
  partBox(group, 0.5, 0.12, 0.5, dark, -0.62, 1.2, 0);
  partBox(group, 0.1, 0.5, 0.5, dark, -0.88, 1.45, 0);
  for (const side of [-1, 1]) {
    partBox(group, 0.05, 0.13, 0.16, lamp, 1.87, 1.36, side * 0.2, false);
    partBox(group, 1.3, 0.08, 0.42, body, -0.6, 1.55, side * 0.72);
    partBox(group, 0.08, 0.5, 0.42, body, 0.03, 1.32, side * 0.72);
    // Big wheels behind, small ones in front
    for (const [x, radius, width] of [[-0.6, 0.75, 0.42], [1.35, 0.42, 0.26]]) {
      partCylinder(group, radius, radius, width, rubber, x, radius, side * 0.78, 20).rotation.x = Math.PI / 2;
      partCylinder(group, radius * 0.55, radius * 0.55, width + 0.03, pale, x, radius, side * 0.78, 12).rotation.x = Math.PI / 2;
      for (let lug = 0; lug < 12 && radius > 0.5; lug++) {
        const a = (lug / 12) * Math.PI * 2;
        partBox(group, 0.09, 0.07, width, rubber, x + Math.cos(a) * radius, radius + Math.sin(a) * radius, side * 0.78, false).rotation.z = a + Math.PI / 2;
      }
    }
    for (const x of [-1.05, 0.12]) partBox(group, 0.06, 1.25, 0.06, dark, x, 2.05, side * 0.5);
  }
  partBox(group, 1.6, 0.08, 1.35, body, -0.45, 2.7, 0);
  partCylinder(group, 0.035, 0.045, 0.9, dark, 1.2, 1.95, 0.22, 8);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 14), dark);
  wheel.position.set(-0.08, 1.72, 0);
  wheel.rotation.set(0, Math.PI / 2, 0);
  group.add(wheel);
  // Plough: a frame with four shares
  partBox(group, 1.5, 0.1, 0.12, steel, -1.95, 0.72, 0).rotation.y = 0.35;
  partBox(group, 0.6, 0.1, 0.7, steel, -1.4, 0.7, 0);
  for (let share = 0; share < 4; share++) {
    partBox(group, 0.3, 0.5, 0.06, steel, -1.45 - share * 0.36, 0.42, -0.25 + share * 0.17).rotation.y = 0.6;
  }
  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, -0.4, 0, 4.6, 2, 'traktör');
  return group;
}
