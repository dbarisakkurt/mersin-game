/** Exchange and customer office of Türk Telekom on the corner of GMK Bulvarı and 16. Cadde. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { createStamp } from '../build/place';
import { buildAirConditioner } from './airConditioner';
import { addBoxCollider, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const FLOOR = 3.5;
const BAY = 3.1;

/** Which windows have the outdoor unit of an air conditioner below them: most offices do. */
const hasUnit = (floor: number, bay: number, side: number): boolean => (floor * 7 + bay * 5 + side * 3) % 4 !== 1;

export function buildTurkTelekom(city: CityContext, width: number, depth: number, floors = 7): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'turk-telekom';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [wall, trim, base] = [paint(0xe7e3d8), paint(0xc9c5b9), paint(0x8d8a83)];
  const [navy, cyan, steel] = [paint(0x0b2f6b, 0.5), paint(0x19b3d6, 0.5), paint(0x9aa3a8, 0.4, 0.6)];
  const glass = litWindows(paint(0x2c4a5c, 0.15, 0.4));
  const height = floors * FLOOR + 0.6;
  const front = depth / 2;

  partBox(group, width, height, depth, wall, 0, height / 2, 0);
  partBox(group, width + 0.12, 1, depth + 0.12, base, 0, 0.5, 0, false);
  partBox(group, width + 0.5, 0.35, depth + 0.5, trim, 0, height + 0.1, 0);
  for (let floor = 1; floor < floors; floor++) partBox(group, width + 0.16, 0.28, depth + 0.16, trim, 0, floor * FLOOR + 0.35, 0, false);

  const unit = createStamp((local) => { buildAirConditioner(local, 0, 0, 0); });
  const units = { ...city, colliders: [] };
  // Rows of windows on every side; the units hang on the wall below them
  const sides = [
    { turn: 0, length: width, out: front }, { turn: Math.PI / 2, length: depth, out: width / 2 },
    { turn: Math.PI, length: width, out: front }, { turn: -Math.PI / 2, length: depth, out: width / 2 },
  ];
  sides.forEach(({ turn, length, out }, side) => {
    const face = new THREE.Group();
    face.rotation.y = turn;
    group.add(face);
    const bays = Math.floor((length - 1.6) / BAY);
    for (let bay = 0; bay < bays; bay++) {
      const x = (bay - (bays - 1) / 2) * BAY;
      partBox(face, 0.34, height - 1.2, 0.22, trim, x - BAY / 2, height / 2 + 0.4, out + 0.05, false);
      for (let floor = 0; floor < floors; floor++) {
        if (floor === 0 && side === 0) continue;
        const y = floor * FLOOR + 2.35;
        partBox(face, 2, 1.55, 0.1, glass, x, y, out + 0.03, false);
        partBox(face, 0.07, 1.55, 0.14, wall, x, y, out + 0.04, false);
        partBox(face, 2.2, 0.1, 0.26, trim, x, y - 0.82, out + 0.08, false);
        if (floor === 0 || !hasUnit(floor, bay, side)) continue;
        const along = x + (bay % 2 ? 0.45 : -0.45);
        const away = out + 0.62;
        unit(units, { x: Math.cos(turn) * along + Math.sin(turn) * away, z: -Math.sin(turn) * along + Math.cos(turn) * away, rotY: turn }, y - 1.32);
      }
    }
    partBox(face, 0.34, height - 1.2, 0.22, trim, (bays / 2) * BAY, height / 2 + 0.4, out + 0.05, false);
  });

  // Customer office on the ground floor, below a wide sign
  partBox(group, width - 3, 2.6, 0.12, glass, 0, 1.75, front + 0.06, false);
  for (let x = -width / 2 + 3; x < width / 2 - 1.5; x += 2.4) partBox(group, 0.08, 2.6, 0.16, steel, x, 1.75, front + 0.08, false);
  partBox(group, 2.8, 2.7, 0.2, paint(0x1a2a33, 0.2, 0.3), 0, 1.6, front + 0.1, false);
  for (let step = 0; step < 2; step++) partBox(group, 4.6 + step * 0.8, 0.12, 0.5, trim, 0, 0.18 - step * 0.12, front + 0.35 + step * 0.45, false);
  partBox(group, width - 2, 1.3, 0.35, navy, 0, 3.6, front + 0.25);
  partBox(group, width - 2, 0.16, 0.4, cyan, 0, 2.9, front + 0.27, false);
  const sign = (w: number, h: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'Türk Telekom', size: 104 }], '#0b2f6b', undefined, Math.round((160 * w) / h), 160), roughness: 0.4,
  });
  partPanel(group, 10, 1.15, sign(10, 1.15), 0, 3.6, front + 0.44);
  // The name again high up, towards 16. Cadde and on the roof towards the boulevard
  partPanel(group, 9, 1.5, sign(9, 1.5), -width / 2 - 0.2, height - 1.1, 0, -Math.PI / 2);
  partBox(group, 12, 1.9, 0.25, navy, 0, height + 1.6, front - 1);
  for (const x of [-4.5, 0, 4.5]) partBox(group, 0.12, 1.4, 0.12, steel, x, height + 0.6, front - 1.2, false);
  partPanel(group, 11.6, 1.7, sign(11.6, 1.7), 0, height + 1.6, front - 0.86);

  // Lattice mast with dishes and antennas on the roof
  const mast = { x: width / 2 - 5, z: -front + 5, height: 15 };
  const red = paint(0xc43a2e, 0.6);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const leg = partCylinder(group, 0.05, 0.08, mast.height, red, mast.x + dx * 0.45, height + mast.height / 2, mast.z + dz * 0.45, 6);
    leg.rotation.set(-dz * 0.022, 0, dx * 0.022);
  }
  for (let i = 0; i < 10; i++) {
    const y = height + 0.8 + i * 1.5;
    const size = 1.3 - i * 0.065;
    partBox(group, size, 0.05, 0.05, i % 2 ? red : wall, mast.x, y, mast.z - size / 2, false);
    partBox(group, size, 0.05, 0.05, i % 2 ? red : wall, mast.x, y, mast.z + size / 2, false);
    partBox(group, 0.05, 0.05, size, i % 2 ? red : wall, mast.x - size / 2, y, mast.z, false);
    partBox(group, 0.05, 0.05, size, i % 2 ? red : wall, mast.x + size / 2, y, mast.z, false);
  }
  for (const [y, turn, r] of [[6, 0.4, 0.75], [8.5, 2.4, 0.6], [10.5, 4.2, 0.75]] as const) {
    const dish = partCylinder(group, r, r * 0.7, 0.3, wall, mast.x + Math.sin(turn) * 0.8, height + y, mast.z + Math.cos(turn) * 0.8, 16);
    dish.rotation.set(Math.PI / 2, 0, -turn, 'YXZ');
    dish.rotation.y = turn;
  }
  for (const dx of [-0.6, 0, 0.6]) partBox(group, 0.22, 1.7, 0.12, wall, mast.x + dx, height + mast.height - 0.6, mast.z + 0.6, false);
  partBox(group, 5, 2.2, 4, trim, -width / 2 + 5, height + 1.2, -front + 4);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, 0, 0, width, depth, 'Türk Telekom');
  buildings.push({ x: 0, z: 0, width, depth, color: '#d6dde4', label: 'Türk Telekom' });
  return group;
}
