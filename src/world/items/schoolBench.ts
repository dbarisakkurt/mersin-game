import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import type { Position } from '../layout';
import { addBoxCollider, partBox } from './common';

/** Wooden bench with a backrest on steel legs that stand on the ground at height `y`. The seat faces +Z. */
export function buildSchoolBench(
  parent: THREE.Object3D, { x, z, rotY }: Position, y: number, length: number, wood: THREE.Material, steel: THREE.Material, colliders: BoxCollider[]
): void {
  const bench = new THREE.Group();
  bench.position.set(x, y, z);
  bench.rotation.y = rotY;
  for (const dz of [-0.16, 0, 0.16]) partBox(bench, length, 0.05, 0.13, wood, 0, 0.455, dz);
  for (const h of [0.66, 0.84]) partBox(bench, length, 0.13, 0.04, wood, 0, h, -0.27);
  const legs = Math.max(2, Math.round(length / 1.6) + 1);
  for (let i = 0; i < legs; i++) {
    const at = -length / 2 + 0.25 + (i * (length - 0.5)) / (legs - 1);
    partBox(bench, 0.06, 0.43, 0.06, steel, at, 0.215, 0.18, false);
    partBox(bench, 0.06, 0.92, 0.06, steel, at, 0.46, -0.32, false);
    partBox(bench, 0.05, 0.05, 0.44, steel, at, 0.405, -0.07, false);
  }
  parent.add(bench);
  // Benches stand along or across the building
  const across = Math.abs(Math.sin(rotY)) > 0.5;
  addBoxCollider(colliders, x, z, across ? 0.7 : length, across ? length : 0.7, 'bank');
}
